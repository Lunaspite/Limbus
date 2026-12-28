/**
 * 恐慌/士气低落 链路验证 —— 用最小 DOM/浏览器桩加载真实 constants.js + core_logic.js，
 * 不修改任何项目文件。
 * 运行: node tests/legacy\verify-panic.mjs
 */
import fs from 'node:fs';
import vm from 'node:vm';

const stubEl = () => ({
  style: {}, dataset: {}, innerHTML: '', textContent: '', value: '',
  classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
  appendChild() {}, removeChild() {}, setAttribute() {}, removeAttribute() {},
  addEventListener() {}, insertAdjacentHTML() {}, querySelector: () => null,
  querySelectorAll: () => [], scrollTop: 0, scrollHeight: 0, children: [], focus() {},
});

globalThis.window = globalThis;
globalThis.document = {
  getElementById: () => null, querySelector: () => null, querySelectorAll: () => [],
  createElement: stubEl, addEventListener() {}, body: stubEl(), head: stubEl(),
};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });
globalThis.alert = () => {};
globalThis.fetch = async () => { throw new Error('no network in test'); };

const src = ['js/constants.js', 'js/core_logic.js']
  .map((f) => fs.readFileSync(f, 'utf8'))
  .join('\n;\n');                       // 合并为同一词法作用域，与浏览器多 script 等价
vm.runInThisContext(src, { filename: 'limbussim-bundle.js' });

const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

// --- 构造参战双方（罪人 vs 异想体） ---
const mkUnit = (name, type, sp = 0) => {
  const u = { name, type, level: 60, baseHp: 80, hpGrowth: 2.5, currentHp: 200,
              currentSp: sp, speedMin: 3, speedMax: 7, statuses: {}, skills: [],
              resistances: { slash: 1, pierce: 1, blunt: 1 } };
  window.calculateStats(u);
  u.currentHp = u.hp;
  return u;
};

const sinner = mkUnit('自定义罪人A', 'HUMAN', -10);
const abno = mkUnit('异想体X', 'ABNO', -10);
window.allyTeam = [sinner];
window.enemyTeam = [abno];

// 1) 默认恐慌类型
check('罪人默认获得恐慌类型', window.getPanicTypeId(sinner) === 'helpless', window.getPanicTypeId(sinner));
check('异想体豁免为 none', window.getPanicTypeId(abno) === 'none', window.getPanicTypeId(abno));

// 2) 异想体不吃恐慌
window.adjustSP(abno, -40);
check('异想体降到 -45 也不进入恐慌', !abno.statuses.panic_full && !abno.statuses.panic_low);

// 3) 罪人跨过 -20 → 士气低落
window.adjustSP(sinner, -15);            // -10 → -25
check('罪人 -25 进入士气低落', !!sinner.statuses.panic_low && sinner.currentSp === -25, 'sp=' + sinner.currentSp);
check('敌人被赋予 1 层士气低落', !!abno.statuses.panic_low);

// 4) 跨过 -45 → 陷入恐慌
window.adjustSP(sinner, -25);            // -25 → -45 (下限)
check('罪人 -45 进入陷入恐慌', !!sinner.statuses.panic_full && sinner.currentSp === -45, 'sp=' + sinner.currentSp);
check('敌人被赋予 1 层陷入恐慌', !!abno.statuses.panic_full);

// 5) 理智回升解除
window.adjustSP(sinner, +30);            // -45 → -15
check('理智回升后解除恐慌状态', !sinner.statuses.panic_full && !sinner.statuses.panic_low, 'sp=' + sinner.currentSp);

// 6) 固定恐慌 被动
sinner.flags = { fixedPanic: 1 };
const before = sinner.panicType;
window.setPanicType(sinner, 'pale');
check('固定恐慌时类型不变更', sinner.panicType === before, 'type=' + sinner.panicType);
delete sinner.flags.fixedPanic;
window.setPanicType(sinner, 'pale');
check('无固定恐慌时可变更类型', sinner.panicType === 'pale', 'type=' + sinner.panicType);
check('苍白恐慌效果文本来自 Wiki', /硬币的朝向都必定是反面/.test(window.getPanicType(sinner).panic || ''));

console.log(`\n${results.every(Boolean) ? 'ALL CHECKS PASSED' : 'SOME CHECKS FAILED'} (${results.filter(Boolean).length}/${results.length})`);process.exitCode = results.every(Boolean) ? 0 : 1;
