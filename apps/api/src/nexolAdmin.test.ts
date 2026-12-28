/** Nexol's central admin: who may call it, from where, and that it shows facts and counts only. */
import { generateKeyPair, exportSPKI, SignJWT } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { devToken } from './auth';
import type { Db } from './db';
import { migrate } from './migrate';
import { testDb } from './testing';

const SECRET = 'n'.repeat(40);
const ORIGIN = 'https://admin.example.test';
let db: Db;
let app: ReturnType<typeof buildApp>;
let privateKey: Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];

const adminToken = (claims: { scope?: string; aud?: string } = {}) =>
  new SignJWT({ email: 'staff@nexol.test', scope: claims.scope ?? 'full' })
    .setProtectedHeader({ alg: 'RS256' })
    .setSubject('admin-1')
    .setIssuer('nexol-api')
    .setAudience(claims.aud ?? 'nexol-admin')
    .setExpirationTime('5m')
    .sign(privateKey);

beforeAll(async () => {
  const pair = await generateKeyPair('RS256', { extractable: true });
  privateKey = pair.privateKey;
  const pem = await exportSPKI(pair.publicKey);
  db = await testDb();
  await migrate(db);
  app = buildApp({
    db,
    config: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      AUTH_MODE: 'dev',
      AUTH_DEV_SECRET: SECRET,
      NEXOL_ADMIN_PUBLIC_KEY_BASE64: Buffer.from(pem).toString('base64'),
      NEXOL_ADMIN_ORIGINS: ORIGIN,
    },
  });
  // Two people: one used the app and sent feedback, one only has an account.
  for (const [subject, name] of [['adm-sana', 'Sana'], ['adm-ali', 'Ali']]) {
    const token = await devToken(SECRET, { subject, email: `${subject}@example.com`, name });
    await app.inject({ method: 'GET', url: '/v1/me', headers: { authorization: `Bearer ${token}` } });
  }
  await db.query("update users set plan = 'plus' where auth_subject = 'adm-sana'");
  await db.query(
    "insert into feedback (user_id, kind, message) select id, 'idea', 'Add dark mode' from users where auth_subject = 'adm-sana'",
  );
});
afterAll(async () => {
  await app.close();
  await db.close();
});

const get = async (url: string, headers: Record<string, string> = {}, token?: string) =>
  app.inject({ method: 'GET', url, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers } });

describe('Nexol admin access', () => {
  it('refuses no token, a user token, a wrong audience and a password-change-only token', async () => {
    expect((await get('/admin/v1/summary')).statusCode).toBe(401);
    expect((await get('/admin/v1/summary', {}, await devToken(SECRET, { subject: 'adm-sana' }))).statusCode).toBe(401);
    expect((await get('/admin/v1/summary', {}, await adminToken({ aud: 'nexol-tenant' }))).statusCode).toBe(401);
    expect((await get('/admin/v1/summary', {}, await adminToken({ scope: 'password_change_only' }))).statusCode).toBe(401);
  });

  it('lets a Nexol admin token in', async () => {
    const res = await get('/admin/v1/ping', {}, await adminToken());
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true, admin: 'staff@nexol.test' });
  });

  it('answers the browser only for the allowed origin, and even a refusal can be read there', async () => {
    const pre = await app.inject({ method: 'OPTIONS', url: '/admin/v1/summary', headers: { origin: ORIGIN, 'access-control-request-headers': 'authorization' } });
    expect(pre.statusCode).toBe(204);
    expect(pre.headers['access-control-allow-origin']).toBe(ORIGIN);

    const refused = await get('/admin/v1/summary', { origin: ORIGIN });
    expect(refused.statusCode).toBe(401);
    expect(refused.headers['access-control-allow-origin']).toBe(ORIGIN);
    expect(refused.headers['cross-origin-resource-policy']).toBe('cross-origin');

    const stranger = await get('/admin/v1/ping', { origin: 'https://evil.example' }, await adminToken());
    expect(stranger.headers['access-control-allow-origin']).toBeUndefined();
    expect(stranger.headers['cross-origin-resource-policy']).toBe('same-origin');
  });
});

describe('Nexol admin data', () => {
  it('summarises accounts and plans', async () => {
    const body = (await get('/admin/v1/summary', {}, await adminToken())).json();
    expect(body.users.total).toBe(2);
    expect(body.plans).toEqual({ free: 1, plus: 1, business: 0 });
    expect(body.newFeedback).toBe(1);
  });

  it('lists, searches and filters users, and shows one account', async () => {
    const token = await adminToken();
    const all = (await get('/admin/v1/users', {}, token)).json();
    expect(all.meta.total).toBe(2);
    expect(all.users[0]).not.toHaveProperty('passwordHash');

    expect((await get('/admin/v1/users?search=sana', {}, token)).json().users.map((u: { name: string }) => u.name)).toEqual(['Sana']);
    expect((await get('/admin/v1/users?plan=plus', {}, token)).json().meta.total).toBe(1);
    expect((await get('/admin/v1/users?search=%25', {}, token)).json().meta.total).toBe(0);

    const id = all.users.find((u: { name: string }) => u.name === 'Sana').id;
    const one = (await get(`/admin/v1/users/${id}`, {}, token)).json();
    expect(one.user).toMatchObject({ name: 'Sana', plan: 'plus', email: 'adm-sana@example.com' });
    expect(one.counts.feedback).toBe(1);
    expect((await get('/admin/v1/users/nobody', {}, token)).statusCode).toBe(404);
  });

  it('shows feedback with who sent it, and usage as counts', async () => {
    const token = await adminToken();
    const fb = (await get('/admin/v1/feedback?status=new', {}, token)).json();
    expect(fb.feedback).toHaveLength(1);
    expect(fb.feedback[0]).toMatchObject({ message: 'Add dark mode', email: 'adm-sana@example.com' });

    const usage = (await get('/admin/v1/usage?days=7', {}, token)).json();
    expect(usage.signups.reduce((n: number, d: { n: number }) => n + d.n, 0)).toBe(2);
    expect((await get('/admin/v1/plans', {}, token)).json().plans.map((p: { key: string }) => p.key)).toEqual(['free', 'plus', 'business']);
  });
});

describe('Nexol admin when not configured', () => {
  it('does not exist without the public key', async () => {
    const bare = buildApp({ db, config: { NODE_ENV: 'test', LOG_LEVEL: 'silent', AUTH_MODE: 'dev', AUTH_DEV_SECRET: SECRET } });
    expect((await bare.inject({ method: 'GET', url: '/admin/v1/ping' })).statusCode).toBe(404);
    await bare.close();
  });
});
