import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/sequelize';
import { randomUUID } from 'crypto';
import { mkdir, unlink, writeFile } from 'fs/promises';
import { dirname, resolve, sep } from 'path';
import { Sequelize } from 'sequelize-typescript';
import { ActivityService } from '../activity/activity.service';
import { PlansService } from '../plans/plans.service';
import { FieldErrors, isUuid, UploadRef } from '../shared/content/checker';
import { withUserLock } from '../shared/database/user-lock';
import { AppError } from '../shared/errors/app-error';
import { User } from '../users/user.entity';
import { detectFileType, kindAccepts, MAX_UPLOAD_BYTES } from './file-type';
import { Upload } from './upload.entity';
import type { UploadKind } from './upload.types';

/** Total per account, so one account cannot fill the server's disk. */
export const MAX_USER_STORAGE_BYTES = 200 * 1024 * 1024;

export interface IncomingFile {
  buffer: Buffer;
}

@Injectable()
export class UploadsService {
  readonly root: string;

  constructor(
    @InjectModel(Upload) private readonly uploads: typeof Upload,
    private readonly activity: ActivityService,
    private readonly sequelize: Sequelize,
    private readonly plans: PlansService,
    config: ConfigService,
  ) {
    this.root = resolve(config.get<string>('UPLOADS_DIR') || './uploads');
  }

  async store(user: User, kind: UploadKind, file: IncomingFile | undefined): Promise<Upload> {
    this.plans.assertCanUpload(user, kind);
    if (!file?.buffer?.length) throw new AppError('VALIDATION_FAILED', 400, 'Choose a file to upload', { file: 'required' });
    const type = detectFileType(file.buffer);
    if (!type || !kindAccepts(kind, type)) {
      throw new AppError('UNSUPPORTED_FILE', 400, 'This file type is not allowed', { file: 'unsupported_type' });
    }
    const size = file.buffer.length;
    if (size > MAX_UPLOAD_BYTES[kind]) throw new AppError('PAYLOAD_TOO_LARGE', 413, 'This file is too large', { file: 'too_large' });

    const id = randomUUID();
    const path = `${user.id}/${id}.${type.ext}`;
    const absolute = resolve(this.root, path);
    let written = false;
    let upload: Upload;
    try {
      upload = await withUserLock(this.sequelize, user.id, async (transaction) => {
        const used = Number(await this.uploads.sum('sizeBytes', { where: { userId: user.id }, transaction })) || 0;
        if (used + size > MAX_USER_STORAGE_BYTES) {
          throw new AppError('STORAGE_FULL', 403, 'Your uploads are full. Delete some files first', { file: 'storage_full' });
        }
        await mkdir(dirname(absolute), { recursive: true });
        await writeFile(absolute, file.buffer, { flag: 'wx' });
        written = true;
        return this.uploads.create({ id, userId: user.id, kind, path, mime: type.mime, sizeBytes: size } as any, { transaction });
      });
    } catch (err) {
      if (written) await unlink(absolute).catch(() => undefined);
      throw err;
    }
    await this.activity.record({ userId: user.id, action: 'upload.create', targetType: 'upload', targetId: id, meta: { kind, mime: type.mime, size } });
    return upload;
  }

  /** Deletes the row and the file, unless a page, code or saved style still uses it: a printed code must not lead to a missing file. */
  async remove(user: User, id: string): Promise<void> {
    const upload = isUuid(id) ? await this.uploads.findOne({ where: { id: id.toLowerCase(), userId: user.id } }) : null;
    if (!upload) throw new AppError('NOT_FOUND', 404, 'File not found');
    if (await this.isInUse(user.id, upload.id)) {
      throw new AppError('UPLOAD_IN_USE', 409, 'A page, code or saved style still uses this file. Remove it there first', { file: 'in_use' });
    }
    const absolute = this.absolutePath(upload);
    await upload.destroy();
    await unlink(absolute).catch(() => undefined);
  }

  /** Pages hold upload ids as whole JSON strings; styles hold the logo as its public URL. */
  private async isInUse(userId: string, uploadId: string): Promise<boolean> {
    const [rows] = await this.sequelize.query(
      `SELECT 1 FROM pages p JOIN qr_codes c ON c.id = p.qr_code_id
        WHERE c.user_id = :userId AND p.data::text LIKE :pageRef
       UNION ALL SELECT 1 FROM qr_codes WHERE user_id = :userId AND style::text LIKE :styleRef
       UNION ALL SELECT 1 FROM saved_styles WHERE user_id = :userId AND style::text LIKE :styleRef
       LIMIT 1`,
      { replacements: { userId, pageRef: `%"${uploadId}"%`, styleRef: `%/s-assets/u/${uploadId}"%` } },
    );
    return rows.length > 0;
  }

  list(userId: string, kind?: UploadKind): Promise<Upload[]> {
    return this.uploads.findAll({ where: kind ? { userId, kind } : { userId }, order: [['createdAt', 'DESC']], limit: 200 });
  }

  async findById(id: string): Promise<Upload | null> {
    return isUuid(id) ? this.uploads.findByPk(id.toLowerCase()) : null;
  }

  absolutePath(upload: Upload): string {
    const absolute = resolve(this.root, upload.path);
    if (!absolute.startsWith(this.root + sep)) throw new Error(`Upload ${upload.id} points outside UPLOADS_DIR`);
    return absolute;
  }

  /** Every referenced upload must exist, belong to the user and suit its slot (pdf vs image). */
  async checkRefs(userId: string, refs: UploadRef[]): Promise<FieldErrors> {
    if (!refs.length) return {};
    const ids = [...new Set(refs.map((r) => r.id))];
    const rows = await this.uploads.findAll({ where: { id: ids, userId } });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const errors: FieldErrors = {};
    for (const ref of refs) {
      const row = byId.get(ref.id);
      const fits = row && (ref.expect === 'pdf' ? row.mime === 'application/pdf' : row.mime.startsWith('image/'));
      if (!fits && !(ref.path in errors)) errors[ref.path] = 'unknown_upload';
    }
    return errors;
  }
}
