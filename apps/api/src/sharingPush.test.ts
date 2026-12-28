/**
 * Sharing a Space, on people's phones: the person invited by email hears
 * about it (when they are already on Finken), and the owner hears when
 * someone joins.
 */
import { buildSeed } from '@finken/domain/seed';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { devToken } from './auth';
import type { Db } from './db';
import { logMailer } from './mail';
import { migrate } from './migrate';
import type { PushTarget } from './push';
import { testDb } from './testing';

const SECRET = 'p'.repeat(40);
const CONFIG = { NODE_ENV: 'test', LOG_LEVEL: 'silent', AUTH_MODE: 'dev', AUTH_DEV_SECRET: SECRET } as const;

let db: Db;
let app: ReturnType<typeof buildApp>;
const sent: { endpoint: string; message: { title: string; body: string; tag: string; url: string } }[] = [];

beforeAll(async () => {
  db = await testDb();
  await migrate(db);
  app = buildApp({
    db,
    config: CONFIG,
    mailer: logMailer(() => {}),
    push: async (target: PushTarget, payload: string) => {
      sent.push({ endpoint: target.endpoint, message: JSON.parse(payload) });
      return { statusCode: 201 };
    },
  });
});
afterAll(async () => {
  await app.close();
  await db.close();
});
beforeEach(() => {
  sent.length = 0;
});

interface Person {
  headers: Record<string, string>;
  id: string;
  device: string;
}

async function person(subject: string, name: string): Promise<Person> {
  const headers = { authorization: `Bearer ${await devToken(SECRET, { subject, email: `${subject}@example.com`, name })}` };
  const me = (await app.inject({ method: 'GET', url: '/v1/me', headers })).json() as { id: string };
  const device = `https://fcm.googleapis.com/fcm/send/${subject}`;
  await db.query(`insert into push_subscriptions (user_id, endpoint, p256dh, auth) values ($1, $2, 'k'::text || repeat('x', 40), 'a'::text || repeat('y', 20))`, [me.id, device]);
  return { headers, id: me.id, device };
}

async function familySpace(owner: Person) {
  const seed = buildSeed(owner.id);
  const spaceId = seed.spaceIdByType.family!;
  const space = seed.spaces.find((s) => s.id === spaceId)!;
  const res = await app.inject({ method: 'POST', url: '/v1/batch', headers: owner.headers, payload: { puts: { spaces: [space] } } });
  expect(res.statusCode, res.body).toBe(200);
  return { spaceId, name: space.name };
}

const settle = () => new Promise((r) => setTimeout(r, 50));

describe('sharing, on people’s phones', () => {
  it('tells someone already on Finken that a Space was shared with them, and the owner when they join', async () => {
    const sara = await person('push-sara', 'Sara');
    const ali = await person('push-ali', 'Ali');
    const { spaceId, name } = await familySpace(sara);

    const invited = await app.inject({ method: 'POST', url: `/v1/spaces/${spaceId}/invites`, headers: sara.headers, payload: { role: 'editor', email: 'PUSH-ALI@example.com' } });
    expect(invited.statusCode, invited.body).toBe(201);
    const { code } = invited.json() as { code: string };
    await settle();
    expect(sent).toEqual([
      {
        endpoint: ali.device,
        message: { title: `Sara shared ${name} with you`, body: 'Tap to join. You can add and change records.', tag: 'space-invited', url: `/more/spaces?join=${code}` },
      },
    ]);

    sent.length = 0;
    expect((await app.inject({ method: 'POST', url: '/v1/spaces/join', headers: ali.headers, payload: { code } })).statusCode).toBe(200);
    await settle();
    expect(sent).toEqual([
      { endpoint: sara.device, message: { title: `Ali joined ${name}`, body: 'They can add and change records in this Space.', tag: 'space-joined', url: '/more/spaces' } },
    ]);
  });

  it('sends nothing for an email nobody uses on Finken, or for joining a Space one is already in', async () => {
    const owner = await person('push-owner', 'Owner');
    const { spaceId } = await familySpace(owner);
    await app.inject({ method: 'POST', url: `/v1/spaces/${spaceId}/invites`, headers: owner.headers, payload: { role: 'viewer', email: 'nobody-here@example.com' } });
    const { code } = (await app.inject({ method: 'POST', url: `/v1/spaces/${spaceId}/invites`, headers: owner.headers, payload: { role: 'viewer' } })).json() as { code: string };
    await app.inject({ method: 'POST', url: '/v1/spaces/join', headers: owner.headers, payload: { code } });
    await settle();
    expect(sent).toEqual([]);
  });
});
