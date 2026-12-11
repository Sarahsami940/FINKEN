import { afterEach, describe, expect, it } from 'vitest';
import { startedAs } from './runAs';

const original = process.argv[1];
afterEach(() => {
  process.argv[1] = original;
});

describe('startedAs', () => {
  it('is true only for the command that was started, while developing and when built', () => {
    process.argv[1] = '/srv/finken/current/apps/api/dist/reconcile.js';
    expect(startedAs('reconcile')).toBe(true);
    // The beta command is bundled into reconcile.js, but was not what was started.
    expect(startedAs('beta')).toBe(false);
    process.argv[1] = String.raw`D:\FINKEN\apps\api\src\beta.ts`;
    expect(startedAs('beta')).toBe(true);
    process.argv[1] = '/srv/finken/current/apps/api/dist/server.js';
    expect(['beta', 'push', 'reconcile', 'restore', 'migrate'].some(startedAs)).toBe(false);
  });
});
