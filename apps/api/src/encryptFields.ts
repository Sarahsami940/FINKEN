/**
 * Encrypts the free-text fields of records saved before encryption was
 * switched on (fieldCrypto.ts). Safe to run any number of times: values
 * already encrypted are left alone. Records keep their version and edit
 * time; devices fetch the rows again and see the same text.
 *
 *   npm run db:encrypt-fields          (production: node dist/encryptFields.js; deploy.sh runs it)
 */
import { COLLECTION_NAMES, COLLECTIONS } from './collections';
import { loadConfig } from './config';
import { connect, type Db } from './db';
import { fieldKeySet, isSealed, seal, useFieldKey } from './fieldCrypto';
import { startedAs } from './runAs';

/** Encrypts what is not encrypted yet; returns how many rows of each table changed. */
export async function encryptFields(db: Db, batch = 500): Promise<Record<string, number>> {
  if (!fieldKeySet()) throw new Error('FIELD_KEY is not set, so nothing can be encrypted.');
  const done: Record<string, number> = {};
  for (const name of COLLECTION_NAMES) {
    const spec = COLLECTIONS[name];
    const cols = spec.fields.filter((f) => f.sealed).map((f) => f.col);
    if (!cols.length) continue;
    const plain = cols.map((c) => `(${c} <> '' and ${c} not like 'enc:v1:%')`).join(' or ');
    let changed = 0;
    for (;;) {
      const rows = await db.query<Record<string, string | null> & { id: string }>(`select id, ${cols.join(', ')} from ${spec.table} where ${plain} order by id limit $1`, [batch]);
      if (!rows.length) break;
      await db.transaction(async (tx) => {
        for (const row of rows) {
          const values = cols.map((c) => (isSealed(row[c]) ? row[c] : seal(spec.table, c, row.id, row[c])));
          await tx.query(`update ${spec.table} set ${cols.map((c, i) => `${c} = $${i + 2}`).join(', ')} where id = $1`, [row.id, ...values]);
        }
      });
      changed += rows.length;
    }
    if (changed) done[spec.table] = changed;
  }
  return done;
}

if (startedAs('encryptFields')) {
  const config = loadConfig();
  useFieldKey(config.FIELD_KEY);
  const db = connect(config.DATABASE_URL);
  try {
    const done = await encryptFields(db);
    const total = Object.values(done).reduce((a, b) => a + b, 0);
    console.log(
      total
        ? `Encrypted ${total} record(s): ${Object.entries(done)
            .map(([t, n]) => `${t} ${n}`)
            .join(', ')}.`
        : 'Every record is already encrypted.',
    );
  } finally {
    await db.close();
  }
}
