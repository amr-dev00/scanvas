import { randomUUID } from 'crypto';
import { existsSync } from 'fs';
import { resolve } from 'path';
import { ActivityEvent } from '../src/activity/activity-event.entity';
import { Upload } from '../src/uploads/upload.entity';
import { account } from './utils/accounts';
import { binary, MB, pdfBytes, pngBytes, SVG_BYTES, uploadFile } from './utils/fixtures';
import { createTestApp, resetDb, TestContext } from './utils/test-app';

describe('uploads', () => {
  let ctx: TestContext;
  beforeAll(async () => { ctx = await createTestApp(); });
  beforeEach(() => resetDb(ctx.sequelize));
  afterAll(() => ctx.close());

  it('stores an image under UPLOADS_DIR/<user>/<id>.<ext> and serves it inline with nosniff', async () => {
    const { agent, user } = await account(ctx);
    const res = await uploadFile(agent, 'logo', pngBytes(), 'logo.png');
    expect(res.status).toBe(201);
    const view = res.body.upload;
    expect(view).toMatchObject({ kind: 'logo', mime: 'image/png', sizeBytes: 128, url: `/s-assets/u/${view.id}` });

    const row = await Upload.findByPk(view.id);
    expect(row!.path).toBe(`${user.id}/${view.id}.png`);
    expect(existsSync(resolve('test-uploads', row!.path))).toBe(true);

    const file = await ctx.http().get(view.url).buffer(true).parse(binary);
    expect(file.status).toBe(200);
    expect(file.headers['content-type']).toBe('image/png');
    expect(file.headers['x-content-type-options']).toBe('nosniff');
    expect(file.headers['content-disposition']).toBe('inline');
    expect(Buffer.compare(file.body, pngBytes())).toBe(0);

    const events = await ActivityEvent.findAll({ where: { userId: user.id, action: 'upload.create' } });
    expect(events).toHaveLength(1);
    expect(events[0].targetId).toBe(view.id);
  });

  it('decides the type from the content, not the file name or the declared type', async () => {
    const { agent } = await account(ctx);
    const disguised = await uploadFile(agent, 'image', pngBytes(), 'photo.pdf', 'application/pdf');
    expect(disguised.status).toBe(201);
    expect(disguised.body.upload.mime).toBe('image/png');

    const refused: Array<[string, Buffer, string, string]> = [
      ['image', SVG_BYTES, 'x.svg', 'image/svg+xml'],
      ['logo', SVG_BYTES, 'x.png', 'image/png'],
      ['pdf', pngBytes(), 'x.pdf', 'application/pdf'],
      ['image', pdfBytes(), 'x.png', 'image/png'],
      ['image', Buffer.from('<html><script>alert(1)</script></html>'), 'x.jpg', 'image/jpeg'],
    ];
    for (const [kind, bytes, name, type] of refused) {
      const res = await uploadFile(agent, kind, bytes, name, type);
      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({ code: 'UNSUPPORTED_FILE', fields: { file: 'unsupported_type' } });
    }
    expect(await Upload.count()).toBe(1);
  });

  it('limits images to 3 MB and PDFs to 10 MB', async () => {
    const { agent } = await account(ctx);
    expect((await uploadFile(agent, 'image', pngBytes(3 * MB), 'a.png')).status).toBe(201);
    const big = await uploadFile(agent, 'image', pngBytes(3 * MB + 1), 'b.png');
    expect(big.status).toBe(413);
    expect(big.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect((await uploadFile(agent, 'pdf', pdfBytes(10 * MB), 'a.pdf')).status).toBe(201);
    const huge = await uploadFile(agent, 'pdf', pdfBytes(10 * MB + 1), 'b.pdf');
    expect(huge.status).toBe(413);
    expect(huge.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(await Upload.count()).toBe(2);
  });

  it('needs a file, a known kind and a session', async () => {
    const { agent } = await account(ctx);
    const noFile = await agent.post('/api/uploads').field('kind', 'image');
    expect(noFile.status).toBe(400);
    expect(noFile.body.error).toMatchObject({ code: 'VALIDATION_FAILED', fields: { file: 'required' } });
    const badKind = await uploadFile(agent, 'video', pngBytes(), 'a.png');
    expect(badKind.status).toBe(400);
    expect(Object.keys(badKind.body.error.fields)).toEqual(['kind']);
    expect((await uploadFile(ctx.http(), 'image', pngBytes(), 'a.png')).status).toBe(401);
  });

  it('lists only my uploads, optionally by kind, and 404s unknown files', async () => {
    const a = await account(ctx);
    const b = await account(ctx);
    await uploadFile(a.agent, 'logo', pngBytes(), 'a.png');
    await uploadFile(a.agent, 'pdf', pdfBytes(), 'a.pdf');
    await uploadFile(b.agent, 'logo', pngBytes(), 'b.png');
    expect((await a.agent.get('/api/uploads')).body.uploads).toHaveLength(2);
    const logos = (await a.agent.get('/api/uploads?kind=logo')).body.uploads;
    expect(logos.map((u: { kind: string }) => u.kind)).toEqual(['logo']);
    expect((await ctx.http().get(`/s-assets/u/${randomUUID()}`)).status).toBe(404);
    expect((await ctx.http().get('/s-assets/u/not-a-uuid')).status).toBe(404);
  });

  // Final review: without a cap and a way to delete, one account could fill the server's disk
  it('caps each account at 200 MB of uploads and frees space when a file is deleted', async () => {
    const { agent, user } = await account(ctx);
    const first = (await uploadFile(agent, 'logo', pngBytes(), 'a.png')).body.upload;
    await Upload.create({ userId: user.id, kind: 'pdf', path: `${user.id}/filler.pdf`, mime: 'application/pdf', sizeBytes: 200 * MB - 200 } as any);
    const full = await uploadFile(agent, 'logo', pngBytes(), 'b.png');
    expect(full.status).toBe(403);
    expect(full.body.error).toMatchObject({ code: 'STORAGE_FULL', fields: { file: 'storage_full' } });

    expect((await agent.delete(`/api/uploads/${first.id}`)).status).toBe(204);
    expect(existsSync(resolve('test-uploads', `${user.id}/${first.id}.png`))).toBe(false);
    expect((await ctx.http().get(first.url)).status).toBe(404);
    expect((await uploadFile(agent, 'logo', pngBytes(), 'c.png')).status).toBe(201);
  });

  it("cannot delete another user's upload", async () => {
    const a = await account(ctx);
    const b = await account(ctx);
    const mine = (await uploadFile(a.agent, 'logo', pngBytes(), 'a.png')).body.upload;
    for (const id of [mine.id, randomUUID(), 'not-a-uuid']) {
      const res = await b.agent.delete(`/api/uploads/${id}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    }
    expect((await ctx.http().get(mine.url)).status).toBe(200);
  });
});
