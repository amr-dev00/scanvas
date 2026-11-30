import { randomUUID } from 'crypto';
import fs, { existsSync, ReadStream } from 'fs';
import { get } from 'http';
import type { AddressInfo } from 'net';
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

  // Independent review: `stream.pipe(res)` left the file open when a visitor cancelled a download
  it('closes the file when the visitor aborts a download', async () => {
    const { agent } = await account(ctx);
    const pdf = (await uploadFile(agent, 'pdf', pdfBytes(9 * MB), 'a.pdf')).body.upload;
    const server = ctx.app.getHttpServer();
    await new Promise<void>((done) => server.listen(0, done));
    const port = (server.address() as AddressInfo).port;
    const streams: ReadStream[] = [];
    const original = fs.createReadStream;
    const spy = jest.spyOn(fs, 'createReadStream').mockImplementation((...args: Parameters<typeof original>) => {
      const stream = original(...args);
      streams.push(stream);
      return stream;
    });
    try {
      await new Promise<void>((done, fail) => {
        const req = get({ port, path: pdf.url, agent: false }, (res) => {
          res.once('data', () => {
            req.destroy();
            done();
          });
        });
        req.once('error', fail);
      });
      const deadline = Date.now() + 3000;
      while (!streams.every((s) => s.closed) && Date.now() < deadline) await new Promise((r) => setTimeout(r, 25));
      expect(streams).toHaveLength(1);
      expect(streams[0].closed).toBe(true);
    } finally {
      spy.mockRestore();
      streams.forEach((s) => s.destroy());
      server.closeAllConnections();
    }
  });

  // Independent review: deleting a file that a live page shows left the printed code at a dead end
  it('refuses to delete a file that a page still uses', async () => {
    const { agent, user } = await account(ctx);
    const pdf = (await uploadFile(agent, 'pdf', pdfBytes(), 'a.pdf')).body.upload;
    const photo = (await uploadFile(agent, 'image', pngBytes(), 'p.png')).body.upload;
    const menu = await agent.post('/api/codes').send({ type: 'pdf', name: 'Menu', page: { data: { fileId: pdf.id, title: 'Menu' } } });
    expect(menu.status).toBe(201);
    const work = await agent.post('/api/codes').send({ type: 'portfolio', name: 'Work', page: { data: { name: 'Mona', gallery: [photo.id] } } });
    expect(work.status).toBe(201);
    await user.update({ plan: 'expired' });

    for (const file of [pdf, photo]) {
      const res = await agent.delete(`/api/uploads/${file.id}`);
      expect(res.status).toBe(409);
      expect(res.body.error).toMatchObject({ code: 'UPLOAD_IN_USE', fields: { file: 'in_use' } });
      expect((await ctx.http().get(file.url)).status).toBe(200);
    }

    expect((await agent.delete(`/api/codes/${menu.body.code.id}`)).status).toBe(204);
    expect((await agent.delete(`/api/uploads/${pdf.id}`)).status).toBe(204);
  });

  // Independent review: parallel uploads all read the same total and went past the cap
  it('holds the storage cap when uploads arrive at the same time', async () => {
    const { agent, user } = await account(ctx);
    await Upload.create({ userId: user.id, kind: 'pdf', path: `${user.id}/filler.pdf`, mime: 'application/pdf', sizeBytes: 200 * MB - 300 } as any);
    const results = await Promise.all(Array.from({ length: 8 }, () => uploadFile(agent, 'logo', pngBytes(), 'a.png')));
    expect(results.map((r) => r.status).sort()).toEqual([201, 201, 403, 403, 403, 403, 403, 403]);
    expect(await Upload.count({ where: { userId: user.id } })).toBe(3);
  });

  // Independent review: an unverified sign-up could publish public files on our domain
  it('needs a verified email to upload anything', async () => {
    const { agent } = await account(ctx, { verified: false });
    for (const [kind, bytes, name] of [['pdf', pdfBytes(), 'a.pdf'], ['image', pngBytes(), 'a.png'], ['logo', pngBytes(), 'l.png']] as const) {
      const res = await uploadFile(agent, kind, bytes, name);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('EMAIL_NOT_VERIFIED');
    }
    expect(await Upload.count()).toBe(0);
  });

  it('lets an expired plan upload logos, because design is free, but not page files', async () => {
    const { agent } = await account(ctx, { plan: 'expired' });
    expect((await uploadFile(agent, 'logo', pngBytes(), 'l.png')).status).toBe(201);
    for (const [kind, bytes, name] of [['pdf', pdfBytes(), 'a.pdf'], ['image', pngBytes(), 'a.png']] as const) {
      const res = await uploadFile(agent, kind, bytes, name);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('PLAN_LOCKED');
    }
    expect(await Upload.count()).toBe(1);
  });
});
