/**
 * Wiki 数据表逐条比对 (2026-09-13 会话取数)。
 * 数据来源: 灰机 api.php?action=parse&pageid=<ID>&prop=wikitext&format=xml
 *   48431 浮士德黑兽-卯魁首 / 76458 鸿璐Cinq协会东部3科 / 53757 罗佳脑叶公司E.G.O::泪锋之剑
 *   (罗佳的 8 条在 verify-rodya.mjs ⑭ 里逐条断言, 本文件不重复)
 * 口径: 一律取 **4阶** 数值 (模拟器单位等级 60, 4阶生效)。
 *   修正值 → 攻击类技能进 offenseOffset; **守备类技能进 defenseOffset** (Wiki 的"修正值"对守备技能是防御等级修正)。
 * 运行: node tests\verify-wiki-data.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const el = () => ({ style:{}, dataset:{}, innerHTML:'', textContent:'', value:'',
  classList:{add(){},remove(){},toggle(){},contains:()=>false}, appendChild(){}, removeChild(){},
  setAttribute(){}, addEventListener(){}, insertAdjacentHTML(){}, querySelector:()=>null,
  querySelectorAll:()=>[], scrollTop:0, scrollHeight:0, children:[], focus(){}, getContext:()=>null });
globalThis.window = globalThis;
globalThis.document = { getElementById:()=>null, querySelector:()=>null, querySelectorAll:()=>[],
  createElement: el, addEventListener(){}, body: el(), head: el() };
globalThis.localStorage = { getItem:()=>null, setItem(){}, removeItem(){} };
Object.defineProperty(globalThis, 'navigator', { value:{userAgent:'node'}, configurable:true });
vm.runInThisContext(['js/constants.js','js/core_logic.js','js/units_honglu.js','js/units_yukari.js','js/battle_system.js']
  .map((f) => fs.readFileSync(f, 'utf8')).join('\n;\n'));
globalThis.sleep = () => Promise.resolve();
window.log = () => {};
window.loadData();

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};
const db = window.unitDatabase;
const find = (pre) => db.find((u) => new RegExp('^' + pre).test(u.name || ''));
const skOf = (u, pre) => (u.skills || []).find((s) => (s.name || '').startsWith(pre));

// ---- Wiki 数据表 (技能名, 4阶技能威力, 4阶硬币威力, 硬币数, 修正值, 类型) ----
const TABLES = {
  '浮士德': {
    pageid: 48431, name: '浮士德 黑兽-卯魁首',
    rows: [
      ['瞬步', 3, 4, 2, 1, 'attack'],
      ['我将开拓道路', 4, 6, 2, 2, 'attack'],
      ['目不能追', 5, 4, 3, 3, 'attack'],
      ['黑兽-卯 奥义-云解显现', 5, 4, 3, 4, 'attack'],
      ['遵命', 5, 4, 2, 2, 'counter'],
      ['超速护卫', 4, 10, 1, 2, 'guard']
    ]
  },
'奥提斯': {
    pageid: 44769, name: '奥提斯 黑兽-卯',
    rows: [
      ['瞬步', 4, 3, 2, 2, 'attack'],
      ['刺杀', 4, 6, 2, 3, 'attack'],
      ['刻咒杀剑', 5, 4, 3, 5, 'attack'],
      ['部分黑兽化', 5, 7, 1, 0, 'counter']
    ]
  },
    '鸿路': {
    pageid: 76458, name: '鸿璐 Cinq协会东部3科',
    rows: [
      ['发劲', 6, 7, 1, 2, 'attack'],
      ['翠炎掌', 6, 5, 2, 2, 'attack'],
      ['到最后一招为止', 5, 4, 3, 3, 'attack'],
      ['身轻如云', 4, 10, 1, 2, 'guard']
    ]
  }
};

for (const key of Object.keys(TABLES)) {
  const t = TABLES[key];
  console.log(`\n=== ${t.name} (pageid ${t.pageid}) —— Wiki 4阶 数值表 ===`);
  const u = find(key === '鸿路' ? '鸿[璐路]' : key);
  check('找到该人格', !!u, u ? u.name : '(无)');
  t.rows.forEach(([nm, pw, cp, cnt, off, type]) => {
    const s = skOf(u, nm);
    if (!s) { check(`技能 ${nm} 存在`, false, '(未找到)'); return; }
    const okPw = Number(s.basePower) === pw;
    const okCp = (s.coins || []).every((c) => Number(c.coinPower) === cp);
    const okCnt = Number(s.coinCount) === cnt;
    const okTyp = s.type === type;
    // 守备技能: 修正值 → defenseOffset; 其余 → offenseOffset
    const okOff = (type === 'guard')
      ? Number(s.defenseOffset || 0) === off
      : Number(s.offenseOffset || 0) === off;
    check(`${nm} = ${pw}+${cp}×${cnt} 修${off} (${type})`,
          okPw && okCp && okCnt && okTyp && okOff,
          `${s.basePower}+${(s.coins || []).map((c) => c.coinPower).join('/')}×${s.coinCount}`
          + ` 攻修${s.offenseOffset || 0} 防修${s.defenseOffset || 0} type=${s.type}`);
  });
}

console.log('\n=== 守备技能修正值落点 (Wiki: 守备技能的"修正值"= 防御等级修正) ===');
{
  const guards = [];
  db.forEach((u) => (u.skills || []).forEach((s) => { if (s.type === 'guard') guards.push({ u: u.name, s: s.name, off: Number(s.defenseOffset || 0) }); }));
  check('所有守备技能都设了 defenseOffset (不再是 0)',
        guards.length > 0 && guards.every((g) => g.off > 0),
        guards.map((g) => `${g.s}=${g.off}`).join(' , '));
}

console.log('\n=== 攻击容量字段完整性 (Wiki pageid 7549) ===');
{
  let missing = 0, total = 0;
  db.forEach((u) => (u.skills || []).forEach((s) => { total++; if (s.attackWeight === undefined || s.attackWeight === null) missing++; }));
  check('每个技能都带 attackWeight (初始攻击容量)', missing === 0, `缺失 ${missing}/${total}`);
}

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);
process.exitCode = results.every(Boolean) ? 0 : 1;
