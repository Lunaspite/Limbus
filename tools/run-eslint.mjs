// Portable ESLint gate; install dev dependencies with npm ci.
import { ESLint } from 'eslint';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const quiet = process.argv.includes('--quiet');
const targets = process.argv.slice(2).filter(a => a !== '--quiet');
try {
  const eslint = new ESLint({ cwd: root, overrideConfigFile: path.join(root, 'eslint.config.cjs') });
  const results = await eslint.lintFiles(targets.length ? targets : ['js']);
  const formatter = await eslint.loadFormatter('stylish');
  const out = formatter.format(quiet ? ESLint.getErrorResults(results) : results);
  if (out.trim()) console.log(out);
  const err = results.reduce((n, r) => n + r.errorCount, 0);
  const warn = results.reduce((n, r) => n + r.warningCount, 0);
  console.log(`[eslint] error=${err} warning=${warn}`);
  process.exitCode = err > 0 ? 1 : 0;
} catch (e) {
  console.error('[eslint] 运行失败:', e.message);
  process.exitCode = 1;
}
