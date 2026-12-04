import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const temp = await mkdtemp(path.join(tmpdir(), 'orbit-disciplinary-'));
try {
  const file = path.join(temp, 'test.cjs');
  await build({
    entryPoints: [path.join(root, 'scripts/disciplinary-integration.fixture.jsx')],
    outfile: file,
    bundle: true,
    platform: 'node',
    jsx: 'automatic',
    alias: { '@': path.join(root, 'src') },
    define: { 'import.meta.env.DEV': 'true', 'process.env.NODE_ENV': '"production"' },
    plugins: [
      {
        name: 'fictional-auth-context',
        setup(build) {
          build.onResolve({ filter: /^@\/state\/context$/ }, () => ({ path: 'context', namespace: 'test' }));
          build.onLoad({ filter: /.*/, namespace: 'test' }, () => ({
            contents: 'export function useGlobalContext(){return {currentUser:globalThis.viewer}}',
          }));
        },
      },
    ],
  });
  globalThis.window = {};
  await import(pathToFileURL(file).href);
} finally {
  await rm(temp, { recursive: true, force: true });
}
