// 清算本地库表：待核登记 4 组的原文取证
// 用法: node tests/liquidate-buff-table.mjs
import fs from 'fs';
const rows = JSON.parse(fs.readFileSync('wiki-cache/Data-Buff.tabx.full.json', 'utf8')).data;
const name = r => r[0] || '';
const desc = r => r[7] || '';
const anno = r => r[8] || '';
const pos  = r => r[12] || '';

const show = (r) => {
  console.log(`  [${name(r)}] (${pos(r)}) desc: ${desc(r)}`);
  if (anno(r)) console.log(`      anno: ${anno(r).slice(0, 100)}`);
};

console.log('===== ① 震颤族全部行 =====');
rows.filter(r => /震颤/.test(name(r))).forEach(show);

console.log('\n===== ② 9 个未匹配状态名（模糊） =====');
const wanted = ['硬币威力', '基础威力降低', '速度下限', '速度上限', '攻击欲望', '震颤转化', '士气提升', '硬币威力降低'];
rows.filter(r => wanted.some(w => name(r).includes(w))).forEach(show);

console.log('\n===== ③ 抗性弱化族（名称含 抗性） =====');
rows.filter(r => /抗性/.test(name(r))).forEach(show);

console.log('\n===== ④ 体力上限提升（名称含 体力上限） =====');
rows.filter(r => /体力上限/.test(name(r))).forEach(show);
