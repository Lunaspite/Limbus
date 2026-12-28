// P2-④ 机械化回填 105 个残缺定义的显式四轴
// 原则: 显式值 == 当前运行时 category 推导值 (零行为变化), 证据驱动处除外:
//   · 充能(charge): desc 逐字「回合结束时本效果的层数降低1层」→ count_per_turn (证据变更)
//   · 2 个 status 类残缺(士气提升/震颤转化): decay none (P0 全局结论: 库表无衰减字段, 无原文支持自衰减)
// 证据: wiki-cache/Data-Buff.tabx.full.json (1424行) + status-axes-plan.json (107 匹配)
import fs from 'node:fs';
const p = 'js/constants.js';
let src = fs.readFileSync(p, 'utf8');

const PLAN = JSON.parse(fs.readFileSync('wiki-cache/status-axes-plan.json', 'utf8'));
const planById = Object.fromEntries(PLAN.map(o => [o.id, o]));

let start = src.indexOf('let STATUS_TYPES = {');
let end = src.indexOf('\n};', start) + 3;
let seg = src.slice(start, end);

const entries = [];
const re = /"([a-z_0-9]+)":\s*\{/g;
let m;
while ((m = re.exec(seg)) !== null) {
  let depth = 1, j = m.index + m[0].length;
  while (j < seg.length && depth > 0) { if (seg[j] === '{') depth++; else if (seg[j] === '}') depth--; j++; }
  entries.push({ id: m[1], open: m.index, close: j });
}

// 特例表 (证据驱动)
const SPECIAL = {
  charge: { decay: "decay: { mode:'count_per_turn', timing:'turn_end', amount:1 },   // P2: 充能 desc 逐字「回合结束时本效果的层数降低1层」", dims: null, settle: null, primary: null },
};
const NO_DECAY_STATUS = ['morale_up', 'tremor_chain'];   // status 类残缺 → none

let patched = 0, skipped = 0;
const log = [];
// 从后往前改, 避免索引位移
for (let k = entries.length - 1; k >= 0; k--) {
  const e = entries[k];
  const body = seg.slice(e.open, e.close);
  if (body.includes('dims:') && body.includes('decay:') && body.includes('settle:')) { skipped++; continue; }
  const plan = planById[e.id];
  const isTemporary = /category:\s*'temporary'/.test(body);
  const isResource = /category:\s*'resource'/.test(body);

  let dims, decay, settle, primary, ev;
  if (SPECIAL[e.id]) {
    ({ dims, decay, settle, primary } = SPECIAL[e.id]);
    ev = '特例';
  } else if (NO_DECAY_STATUS.includes(e.id)) {
    dims = "dims: { potency: {on:true, max:99}, count: {on:true, max:99} }";
    decay = "decay: { mode:'none', timing:'turn_end', amount:0 },   // P2: 无原文支持自衰减(P0)";
    settle = "settle: { trigger:'flag_only' }";
    primary = "primary:'potency'";
    ev = 'status类残缺';
  } else if (isResource) {
    dims = "dims: { potency: {on:false, max:0}, count: {on:true, max:99} }";
    decay = "decay: { mode:'none', timing:'turn_end', amount:0 }";
    settle = "settle: { trigger:'on_consume' }";
    primary = "primary:'count'";
    ev = 'resource默认';
  } else if (isTemporary) {
    dims = "dims: { potency: {on:true, max:99}, count: {on:false, max:0} }";
    decay = "decay: { mode:'clear_turn_end', timing:'turn_end', amount:1 }";
    settle = "settle: { trigger:'flag_only' }";
    primary = "primary:'potency'";
    ev = (plan && plan.cls === 'this_turn') ? '「本回合内」原文' : 'temporary默认(待核)';
  } else {
    dims = "dims: { potency: {on:true, max:99}, count: {on:true, max:99} }";
    decay = "decay: { mode:'none', timing:'turn_end', amount:0 },   // P2: 状态类残缺默认 none(P0)";
    settle = "settle: { trigger:'flag_only' }";
    primary = "primary:'count'";
    ev = 'status默认';
  }

  // 插入位置: 条目闭括号前, 多行插入 (缩进跟随原文件 16 空格惯例, 单行条目自动适配)
  const ind = body.includes('\n') ? '                ' : '';
  const lastBrace = body.lastIndexOf('}');
  const insert = `\n${ind}${dims},\n${ind}${decay},\n${ind}${settle},\n${ind}${primary},`;
  const nb = body.slice(0, lastBrace).replace(/[,\s]*$/, '') + insert + '\n' + ' '.repeat(4) + '}';
  const out = seg.slice(0, e.open) + nb + seg.slice(e.close);
  src = src.slice(0, start) + out + src.slice(end);
  end = start + out.length;   // ★ 关键: 更新 end, 否则尾段被复制两份
  seg = out;
  patched++;
  log.push(`${e.id} (${ev})`);
}
console.log('回填:', patched, '| 已完整跳过:', skipped);
console.log(log.slice(0, 12).join('\n') + (log.length > 12 ? `\n…共 ${log.length} 条` : ''));
fs.writeFileSync(p, src);
console.log('已写回', p);
