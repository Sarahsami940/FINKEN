/**
 * The free text of records is stored encrypted: the database on its own shows
 * none of it, people read it back as they typed it, and records saved before
 * encryption are sealed by the encrypt-fields command.
 */
import { randomBytes } from 'node:crypto';
import { buildSeed } from '@finken/domain/seed';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app';
import { devToken } from './auth';
import type { Db } from './db';
import { encryptFields } from './encryptFields';
import { open, seal, useFieldKey } from './fieldCrypto';
import { migrate } from './migrate';
import { testDb } from './testing';

const SECRET = 'e'.repeat(40);
const KEY = randomBytes(32).toString('base64');
const CONFIG = { NODE_ENV: 'test', LOG_LEVEL: 'silent', AUTH_MODE: 'dev', AUTH_DEV_SECRET: SECRET, FIELD_KEY: KEY } as const;

let db: Db;
let app: ReturnType<typeof buildApp>;
let headers: Record<string, string>;
let seed: ReturnType<typeof buildSeed>;

beforeAll(async () => {
  db = await testDb();
  await migrate(db);
  app = buildApp({ db, config: CONFIG });
  headers = { authorization: `Bearer ${await devToken(SECRET, { subject: 'crypto-owner', email: 'crypto@example.com', name: 'Owner' })}` };
  const me = (await app.inject({ method: 'GET', url: '/v1/me', headers })).json() as { id: string };
  seed = buildSeed(me.id);
  const spaceId = seed.spaceIdByType.personal!;
  const pick = <T extends { spaceId?: string; id: string }>(list: T[]) => list.filter((r) => (r.spaceId ?? r.id) === spaceId);
  const res = await app.inject({
    method: 'POST',
    url: '/v1/batch',
    headers,
    payload: {
      puts: {
        spaces: seed.spaces.filter((s) => s.id === spaceId),
        accounts: pick(seed.accounts),
        categories: pick(seed.categories),
        people: [{ id: 'person-ayesha', spaceId, name: 'Ayesha Khan', phone: '+92 300 1234567', email: 'ayesha@example.com', notes: 'Cousin' }],
        transactions: [
          {
            id: 'tx-secret',
            spaceId,
            type: 'expense',
            amount: 125_000,
            currency: seed.spaces.find((s) => s.id === spaceId)!.currency,
            categoryId: pick(seed.categories).find((c) => c.kind === 'expense')!.id,
            date: '2026-12-01',
            description: 'Doctor visit for Ammi',
            notes: 'Paid at the clinic',
            accountId: pick(seed.accounts)[0].id,
            status: 'confirmed',
          },
        ],
      },
    },
  });
  expect(res.statusCode, res.body).toBe(200);
}, 120_000);
afterAll(async () => {
  await app.close();
  await db.close();
});

describe('encrypted fields', () => {
  it('stores names, descriptions and notes encrypted, and gives them back as typed', async () => {
    const [person] = await db.query<Record<string, string>>(`select name, phone, email, notes, role from people where id = 'person-ayesha'`);
    for (const v of [person.name, person.phone, person.email, person.notes]) expect(v).toMatch(/^enc:v1:/);
    const [tx] = await db.query<Record<string, string>>(`select description, notes, amount::text as amount from transactions where id = 'tx-secret'`);
    expect(tx.description).toMatch(/^enc:v1:/);
    expect(tx.notes).toMatch(/^enc:v1:/);
    // Amounts, dates and links stay readable to the server, which checks the money rules on them.
    expect(tx.amount).toBe('125000');
    const dump = JSON.stringify(await db.query('select * from people')) + JSON.stringify(await db.query('select * from transactions'));
    for (const secret of ['Ayesha', '1234567', 'ayesha@', 'Cousin', 'Doctor', 'Ammi', 'clinic']) expect(dump).not.toContain(secret);

    const people = (await app.inject({ method: 'GET', url: '/v1/records/people', headers })).json() as { records: Record<string, unknown>[] };
    expect(people.records.find((p) => p.id === 'person-ayesha')).toMatchObject({ name: 'Ayesha Khan', phone: '+92 300 1234567', email: 'ayesha@example.com', notes: 'Cousin' });
    const feed = (await app.inject({ method: 'GET', url: '/v1/changes?since=0', headers })).json() as { changes: { record: Record<string, unknown> }[] };
    expect(feed.changes.find((c) => c.record.id === 'tx-secret')?.record).toMatchObject({ description: 'Doctor visit for Ammi', notes: 'Paid at the clinic' });
  });

  it('saving the same text again changes nothing: no new version', async () => {
    const before = (await app.inject({ method: 'GET', url: '/v1/records/people', headers })).json() as { records: Record<string, unknown>[] };
    const person = before.records.find((p) => p.id === 'person-ayesha')!;
    const res = await app.inject({ method: 'POST', url: '/v1/batch', headers, payload: { puts: { people: [person] } } });
    expect(res.json()).toMatchObject({ written: 0 });
  });

  it('refuses a blank required name, which the database can no longer see', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/v1/batch',
      headers,
      payload: { puts: { people: [{ id: 'person-blank', spaceId: seed.spaceIdByType.personal, name: '   ' }] } },
    });
    expect(res.statusCode).toBe(400);
  });

  it('cannot be moved into another record or field, or read with another key', () => {
    const sealed = seal('people', 'name', 'a', 'Ayesha') as string;
    expect(open('people', 'name', 'a', sealed)).toBe('Ayesha');
    expect(() => open('people', 'name', 'b', sealed)).toThrow();
    expect(() => open('people', 'notes', 'a', sealed)).toThrow();
    useFieldKey(randomBytes(32).toString('base64'));
    expect(() => open('people', 'name', 'a', sealed)).toThrow(/not the key/);
    useFieldKey(KEY);
  });

  it('encrypts records saved before encryption, once', async () => {
    await db.query(`update transactions set description = 'Old plain text', notes = null where id = 'tx-secret'`);
    await db.query(`update people set phone = '0300 7654321' where id = 'person-ayesha'`);
    expect(await encryptFields(db)).toEqual({ people: 1, transactions: 1 });
    expect(await encryptFields(db)).toEqual({});
    const [tx] = await db.query<{ description: string; notes: string | null }>(`select description, notes from transactions where id = 'tx-secret'`);
    expect(tx.description).toMatch(/^enc:v1:/);
    expect(tx.notes).toBeNull();
    const people = (await app.inject({ method: 'GET', url: '/v1/records/people', headers })).json() as { records: Record<string, unknown>[] };
    expect(people.records.find((p) => p.id === 'person-ayesha')).toMatchObject({ phone: '0300 7654321', name: 'Ayesha Khan' });
  });
});
