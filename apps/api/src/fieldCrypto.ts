/**
 * Encryption for the free-text fields of people's records: what a transaction
 * was for, notes, the names and phone numbers of people they deal with. These
 * are stored encrypted, so a copy of the database or a backup on its own shows
 * none of them; reading them needs FIELD_KEY too, which lives only in the
 * server's settings file, never in the database.
 *
 * AES-256-GCM. The 12-byte nonce is derived from the value itself (an HMAC
 * of where it is stored and what it says), in the manner of a synthetic-IV
 * scheme: saving the same text again gives the same stored value, so an
 * unchanged record stays unchanged and retries create no new versions. A
 * nonce only repeats for the same text in the same field of the same record,
 * which produces identical output and reveals nothing new. Where a value is
 * stored (table, column, record id) is bound in as associated data, so a
 * value cannot be copied into another record or field.
 *
 * Stored form: "enc:v1:" + base64url(nonce ‖ tag ‖ ciphertext). Values without
 * the prefix were saved before encryption and are read as they are; the
 * encrypt-fields command seals them.
 */
import { createCipheriv, createDecipheriv, createHmac, hkdfSync } from 'node:crypto';

const PREFIX = 'enc:v1:';

interface Keys {
  enc: Buffer;
  mac: Buffer;
}

let keys: Keys | null = null;

/** Reads FIELD_KEY: 32 random bytes, base64. */
export function parseFieldKey(value: string): Buffer {
  const raw = Buffer.from(value.trim(), 'base64');
  if (raw.length !== 32) throw new Error('FIELD_KEY must be 32 random bytes, base64 (openssl rand -base64 32)');
  return raw;
}

/** Sets the key for this process. Without one (development and tests), fields are stored as typed. */
export function useFieldKey(value: string | undefined) {
  if (!value) {
    keys = null;
    return;
  }
  const master = parseFieldKey(value);
  const derive = (label: string) => Buffer.from(hkdfSync('sha256', master, Buffer.alloc(0), `finken fields ${label}`, 32));
  keys = { enc: derive('encrypt'), mac: derive('nonce') };
}

export const fieldKeySet = () => keys !== null;

export const isSealed = (v: unknown): v is string => typeof v === 'string' && v.startsWith(PREFIX);

const where = (table: string, col: string, id: string) => Buffer.from(`${table}.${col}.${id}`, 'utf8');

/**
 * Encrypts one value for its place. Empty and missing values stay as they
 * are. Text that happens to look encrypted is encrypted like any other: what
 * people send is always their own text, since they only ever receive it decrypted.
 */
export function seal(table: string, col: string, id: string, value: unknown): unknown {
  if (!keys || typeof value !== 'string' || value === '') return value;
  const aad = where(table, col, id);
  const nonce = createHmac('sha256', keys.mac).update(aad).update('\0').update(value, 'utf8').digest().subarray(0, 12);
  const cipher = createCipheriv('aes-256-gcm', keys.enc, nonce);
  cipher.setAAD(aad);
  const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return PREFIX + Buffer.concat([nonce, cipher.getAuthTag(), body]).toString('base64url');
}

/**
 * Decrypts one value. Values saved before encryption come back as they are.
 * A value that is encrypted but cannot be read (no key, the wrong key, or
 * tampered with) is an error: showing it would put ciphertext in people's
 * records, and saving it back would lose the original.
 */
export function open(table: string, col: string, id: string, value: unknown): unknown {
  if (!isSealed(value)) return value;
  if (!keys) throw new Error(`An encrypted field (${table}.${col}) cannot be read: FIELD_KEY is not set.`);
  const data = Buffer.from(value.slice(PREFIX.length), 'base64url');
  try {
    const decipher = createDecipheriv('aes-256-gcm', keys.enc, data.subarray(0, 12));
    decipher.setAAD(where(table, col, id));
    decipher.setAuthTag(data.subarray(12, 28));
    return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString('utf8');
  } catch {
    throw new Error(`An encrypted field (${table}.${col}) of record ${id} cannot be read: FIELD_KEY is not the key it was saved with.`);
  }
}
