#!/usr/bin/env node
/**
 * sweep-all.mjs —— 一键自检：语法 → 全部 verifier → 战斗矩阵 → 三套扫描
 *
 * 用法: node .dsh-battle-test\sweep-all.mjs [--quick]
 *   --quick  跳过 battle-run 矩阵（大约省一半时间）
 * 退出码: 0 = 全绿; 1 = 有失败项（会打印失败明细）
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const QUICK = process.argv.includes('--quick');
const ROOT = process.cwd();
const run = (file, args = []) => {
  try {
    const out = execFileSync(process.execPath, [file, ...args], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { ok: true, out };
  } catch (e) {
    return { ok: false, out: `${e.stdout || ''}${e.stderr || ''}` };
  }
};
const lastLine = (s) => (String(s).trim().split('\n').filter(Boolean).pop() || '').trim();
const fails = [];
const rows = [];
const ok = (name, extra) => rows.push(['✅', name, extra || '']);
const bad = (name, extra) => { rows.push(['❌', name, extra || '']); fails.push(name); };

// 1) 语法
{
  const jsFiles = ['js','engine'].flatMap(dir=>fs.readdirSync(path.join(ROOT,dir)).filter(f=>f.endsWith('.js')).map(f=>path.join(dir,f)));
  const badOnes = jsFiles.filter((f) => !run('--check', [f]).ok);
  badOnes.length ? bad('node --check', `${badOnes.length} 个文件语法错: ${badOnes.join(',')}`)
                 : ok('node --check', `${jsFiles.length}/${jsFiles.length}`);
}

// 1.5) ESLint (笔误级静态检查: 未定义变量/重复键/不可达代码; warn 不挡门禁)
{
  const r = run('tools/run-eslint.mjs', ['--quiet', 'js', 'engine']);
  const m = String(r.out).match(/error=(\d+) warning=(\d+)/);
  r.ok && m ? ok('eslint', `error=${m[1]} warning=${m[2]}`)
            : bad('eslint', lastLine(r.out) || '运行失败');
}

// 2) verifier 全量
{
  const dir = path.join(ROOT, '.dsh-battle-test');
  const vs = fs.readdirSync(dir).filter((f) => /^verify-.*\.mjs$/.test(f)).sort();
  const failed = [];
  vs.forEach((f) => {
    const r = run(path.join('.dsh-battle-test', f));
    if (!r.ok) failed.push(`${f}${r.out ? ' → ' + lastLine(r.out) : ''}`);
  });
  failed.length ? bad('verifier', `${vs.length - failed.length}/${vs.length} 通过；失败: ${failed.join(' | ')}`)
                : ok('verifier', `${vs.length}/${vs.length} 全绿`);
}

// 3) 战斗矩阵
if (!QUICK) {
  const presets = [0, 1, 2, 3, 4, 5, 6];
  const badPresets = [];
  presets.forEach((p) => {
    const r = run(path.join('.dsh-battle-test', 'battle-run.mjs'), ['3', String(p)]);
    const u = Number((r.out.match(/未结束:\s*(\d+)/) || [])[1]);
    const a = Number((r.out.match(/异常:\s*(\d+)/) || [])[1]);
    if (!r.ok || u !== 0 || a !== 0) badPresets.push(`#${p}(未结束=${Number.isFinite(u) ? u : '?'} 异常=${Number.isFinite(a) ? a : '?'})`);
  });
  badPresets.length ? bad('battle-run 0..6', badPresets.join(' '))
                    : ok('battle-run 0..6', '7/7 未结束=0 异常=0');
}

// 4) 三套扫描
{
  const r1 = run(path.join('.dsh-battle-test', 'sweep-audit.mjs'));
  r1.ok ? ok('sweep-audit', '0 问题') : bad('sweep-audit', lastLine(r1.out));

  const r2 = run(path.join('.dsh-battle-test', 'sweep-actions.mjs'));
  const m2 = r2.out.match(/实际生效:\s*(\d+)\s+零效果[^:]*:\s*(\d+)/);
  r2.ok ? ok('sweep-actions', `${m2 ? m2[1] : '?'}/${m2 ? Number(m2[1]) + Number(m2[2]) : '?'} 生效`)
        : bad('sweep-actions', lastLine(r2.out));

  const r3 = run(path.join('.dsh-battle-test', 'sweep-skills.mjs'), ['--turns=4']);
  const m3 = r3.out.match(/完全留痕:\s*(\d+)\s+部分留痕:\s*(\d+)\s+异常\/零产出:\s*(\d+)/);
  if (r3.ok && m3) ok('sweep-skills', `完全留痕 ${m3[1]} / 部分 ${m3[2]} / 异常 ${m3[3]}`);
  else bad('sweep-skills', lastLine(r3.out));
}

const w = Math.max(...rows.map((r) => r[1].length));
console.log('\n===== limbussimPro 一键自检 =====');
rows.forEach(([flag, name, extra]) => console.log(`${flag} ${name.padEnd(w)}  ${extra}`));
console.log(fails.length ? `\n❌ ${fails.length} 项失败: ${fails.join(', ')}` : '\n✅ 全部通过');
process.exit(fails.length ? 1 : 0);
