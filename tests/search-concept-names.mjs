// 9 个未匹配状态：按概念关键词搜库表真名
import fs from 'fs';
const rows = JSON.parse(fs.readFileSync('wiki-cache/Data-Buff.tabx.full.json', 'utf8')).data;
const name = r => r[0] || '';
const desc = r => r[7] || '';

const search = (label, kw, opts = {}) => {
  console.log(`===== ${label}（kw=${kw}）=====`);
  const hits = rows.filter(r => opts.inName ? kw.some(k => name(r).includes(k)) : kw.some(k => name(r).includes(k) || desc(r).includes(k)));
  hits.slice(0, opts.limit || 8).forEach(r => console.log(`  [${name(r)}](${r[12]}) ${desc(r).slice(0, 85)}`));
  if (!hits.length) console.log('  (无命中)');
  console.log('');
};

search('硬币威力', ['硬币威力']);
search('速度下限/上限', ['速度下限', '速度上限', '最小速度', '最大速度值']);
search('攻击欲望', ['攻击欲望']);
search('基础威力', ['基础威力']);
search('士气', ['士气']);
search('痛觉阻断', ['痛觉']);
search('转化/振幅', ['振幅转换', '振幅纠缠']);
