/**
 * Whether this process was started as the named command (src/beta.ts while
 * developing, dist/beta.js in production). Comparing import.meta.url is not
 * enough: the build bundles a command into every file that imports it, where
 * import.meta.url is that file's own address.
 */
export function startedAs(name: string): boolean {
  const entry = process.argv[1];
  const file = entry?.split(/[\\/]/).pop() ?? '';
  return file.replace(/\.(ts|js|mjs|cjs)$/, '') === name;
}
