/**
 * Plans (brief §35 to §37), with PLANS=on: what Free leaves out, and that a
 * plan given with the beta command opens it. With PLANS off (the beta
 * default) everything is included; the other test files run that way.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { devToken } from './auth';
import { runCommand } from './beta';
import type { Db } from './db';
import { migrate } from './migrate';
import { testDb } from './testing';

const SECRET = 'p'.repeat(40);
let db: Db;
let app: ReturnType<typeof buildApp>;

beforeAll(async () => {
  db = await testDb();
  await migrate(db);
  app = buildApp({ db, config: { NODE_ENV: 'test', LOG_LEVEL: 'silent', AUTH_MODE: 'dev', AUTH_DEV_SECRET: SECRET, PLANS: 'on' } });
});
afterAll(async () => {
  await app.close();
  await db.close();
});

async function as(subject: string) {
  const headers = { authorization: `Bearer ${await devToken(SECRET, { subject, email: `${subject}@example.com`, name: subject })}` };
  return (method: 'GET' | 'POST', url: string, payload?: object) => app.inject({ method, url, headers, ...(payload ? { payload } : {}) });
}
const space = (id: string, type = 'personal') => ({ id, name: id, type, icon: 'home', description: '', currency: 'PKR', status: 'active' });

describe('plans', () => {
  it('Free has one Space, no Business Space and no sharing; a plan opens them', async () => {
    const call = await as('plan-free');
    expect((await call('GET', '/v1/me')).json()).toMatchObject({ plan: 'free', plansOn: true });
    expect((await call('POST', '/v1/batch', { puts: { spaces: [space('pf-home')] } })).statusCode).toBe(200);

    const second = await call('POST', '/v1/batch', { puts: { spaces: [space('pf-family', 'family')] } });
    expect(second.statusCode).toBe(403);
    expect(second.json()).toMatchObject({ error: 'Finken Free includes one Space. Finken Plus adds more.' });
    const invite = await call('POST', '/v1/spaces/pf-home/invites', { role: 'viewer' });
    expect(invite.json()).toMatchObject({ error: 'Sharing a Space comes with Finken Plus.' });

    const lines: string[] = [];
    expect(await runCommand(db, ['plan', 'plan-free@example.com', 'plus'], (l) => lines.push(l))).toBe(0);
    expect(lines).toEqual(['plan-free@example.com is now on Finken Plus.']);
    expect((await call('GET', '/v1/me')).json()).toMatchObject({ plan: 'plus' });
    expect((await call('POST', '/v1/batch', { puts: { spaces: [space('pf-family', 'family')] } })).statusCode).toBe(200);
    expect((await call('POST', '/v1/spaces/pf-home/invites', { role: 'viewer' })).statusCode).toBe(201);

    // Business Spaces and accountants need Business.
    expect((await call('POST', '/v1/batch', { puts: { spaces: [space('pf-shop', 'business')] } })).json()).toMatchObject({
      error: 'Business Spaces come with Finken Business.',
    });
    expect((await call('POST', '/v1/spaces/pf-home/invites', { role: 'accountant' })).statusCode).toBe(403);
    await runCommand(db, ['plan', 'plan-free@example.com', 'business'], () => {});
    expect((await call('POST', '/v1/batch', { puts: { spaces: [space('pf-shop', 'business')] } })).statusCode).toBe(200);
    expect((await call('POST', '/v1/spaces/pf-home/invites', { role: 'accountant' })).statusCode).toBe(201);
  });

  it('says so when the email or plan is wrong', async () => {
    const lines: string[] = [];
    expect(await runCommand(db, ['plan', 'nobody@example.com', 'plus'], (l) => lines.push(l))).toBe(1);
    expect(lines).toEqual(['No account has the email nobody@example.com.']);
    await expect(runCommand(db, ['plan', 'nobody@example.com', 'gold'], () => {})).rejects.toThrow('Usage: plan EMAIL free|plus|business');
  });
});
