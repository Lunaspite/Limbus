// 审计: ① 触发器名词 vs Wiki 用语 ② EFFECTS 空参数（声明了但 case 体未引用）
import fs from 'node:fs';
const c = fs.readFileSync('js/constants.js', 'utf8');
const core = fs.readFileSync('js/core_logic.js', 'utf8');
const bodyOf = (a) => {
  const i = core.indexOf("case '" + a + "':");
  if (i < 0) return null;
  const nx = core.slice(i + 10).search(/case ['/"]/);
  return core.slice(i, nx < 0 ? i + 5000 : i + 10 + nx);
};

const tStart = c.indexOf('const TRIGGERS = {');
const tBlock = c.slice(tStart, c.indexOf('};', tStart));
console.log('=== ① 触发器名词（⚠ = 可商榷） ===');
for (const m of tBlock.matchAll(/"([a-z_]+)":\s*"([^"]+)"/g)) {
  const k = m[1], v = m[2];
  let flag = '';
  if (k === 'on_use_before') flag = ' ⚠ Wiki 用语是「使用前」，标签可简化';
  if (k === 'on_hit') flag = ' ⚠ 本轮已改为「命中时」';
  console.log('  ' + k.padEnd(22) + v + flag);
}

const eStart = c.indexOf('const EFFECTS = {');
const eBlock = c.slice(eStart, c.indexOf('\n};', eStart));
console.log('\n=== ② EFFECTS 空参数（声明了但 case 体从未引用） ===');
let dead = 0, checked = 0;
for (const m of eBlock.matchAll(/"([a-z_0-9]+)":\s*\{\s*name:\s*"([^"]*)"/g)) {
  const aid = m[1];
  const body = bodyOf(aid);
  if (body === null) { console.log('  ? ' + aid + ': core_logic 无 case（battle_system 或别名处理）'); continue; }
  checked++;
  const seg = eBlock.slice(m.index, eBlock.indexOf('},', m.index) + 2);
  const keys = [...seg.matchAll(/k:"([a-z_0-9]+)"/g)].map(x => x[1]);
  const deadK = keys.filter(k => !body.includes(k));
  if (deadK.length) { dead++; console.log('  ⚠ ' + aid + ' 空参数[' + deadK.join(', ') + ']  (' + m[2] + ')'); }
}
console.log('\n含空参数的动作: ' + dead + ' / ' + checked);
