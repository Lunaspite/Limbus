/**
 * lookup-status-id.mjs —— 按状态中文名反查引擎 id（只读）
 * 用法: node tests\lookup-status-id.mjs 迅捷 易损 强壮
 */
import fs from 'node:fs';
import vm from 'node:vm';

globalThis.window = globalThis;
globalThis.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, body: {}, head: {} };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
vm.runInThisContext(fs.readFileSync('js/constants.js', 'utf8'), { filename: 'constants.js' });
const ST = vm.runInThisContext('STATUS_TYPES');

const names = process.argv.slice(2);
const wanted = names.length ? names : ['迅捷', '易损', '强壮', '伤害弱化', '伤害强化', '束缚', '攻击等级提升', '防御等级降低', '伤害弱化'];
for (const n of wanted) {
  const hits = Object.entries(ST).filter(([, v]) => v && v.name === n).map(([k]) => k);
  const fuzzy = hits.length ? [] : Object.entries(ST).filter(([, v]) => v && String(v.name).includes(n)).map(([k, v]) => k + '(' + v.name + ')');
  console.log(n.padEnd(10) + ' → ' + (hits.length ? hits.join(', ') : (fuzzy.length ? '模糊: ' + fuzzy.join(', ') : '未找到')));
}
