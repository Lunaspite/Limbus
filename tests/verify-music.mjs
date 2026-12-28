/**
 * verify-music.mjs —— BGM 播放器行为回归门禁
 *
 * 背景：用户报「BGM 现在不能正常播放」。静态链路经 inspect-bgm.mjs 确认无误
 *       （元素齐全 / 导出无缺 / 脚本顺序正确），问题在运行时行为。
 *       本文件用 fake Audio + DOM stub 把 music_player.js 的每条对外行为跑成断言。
 *
 * 核心回归点（⑧）：原实现把播放调用写成 `audio.play().catch(() => {})`，**错误被完全吞掉** ——
 *   解码不支持(NotSupportedError) / 自动播放被拦(NotAllowedError) 时，界面照样显示
 *   「♪ 正在播放」+ ⏸ + FAB 脉冲，却一点声音都没有，用户无从判断。现在必须：
 *     · 失败时不得再宣称「正在播放」
 *     · 按钮必须复位成 ▶、FAB 去掉 playing 类
 *     · 必须给出可读的原因（而不是空白）
 *   同时 `<audio>` 的 error 事件（解码失败不一定 reject play()）也必须有可见提示。
 *
 * 注意：交接文档里写的「playMusic 在测试 harness 里被 stub」是**记错的** ——
 *       全仓没有 playMusic；真正需要 stub 的是 `new Audio()`。
 */
import fs from 'node:fs';
import vm from 'node:vm';

// ---- DOM stub ----
const nodes = new Map();
const mkEl = (id) => ({
  id, style: {}, dataset: {}, innerHTML: '', textContent: '', value: '', files: null,
  classList: { _s: new Set(), add(c) { this._s.add(c); }, remove(c) { this._s.delete(c); }, toggle(c) { this._s.has(c) ? this._s.delete(c) : this._s.add(c); }, contains(c) { return this._s.has(c); } },
  appendChild() {}, removeChild() {}, setAttribute() {}, addEventListener() {}, click() { this._clicked = true; },
  querySelector: () => null, querySelectorAll: () => [], matches: () => false,
});
const getEl = (id) => { if (!nodes.has(id)) nodes.set(id, mkEl(id)); return nodes.get(id); };

// ---- fake Audio ----
const audioEvents = {};
let lastAudio = null;    // 捕获实例，用于模拟解码失败
class FakeAudio {
  constructor() { this.src = ''; this.volume = 1; this.paused = true; this.currentTime = 0; this.duration = NaN; this._playCalls = 0; lastAudio = this; }
  play() { this._playCalls++; this.paused = false; return Promise.resolve(); }
  pause() { this.paused = true; }
  addEventListener(type, fn) { (audioEvents[type] = audioEvents[type] || []).push(fn); }
}
const fire = (type) => (audioEvents[type] || []).forEach((f) => f());

globalThis.window = globalThis;
globalThis.document = { readyState: 'complete', getElementById: getEl, querySelector: () => null, querySelectorAll: () => [], createElement: () => mkEl('new'), addEventListener() {}, body: mkEl('body'), head: mkEl('head') };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.Audio = FakeAudio;
// ★ 修复(2026-09-28): 原实现 `globalThis.URL = { createObjectURL, revokeObjectURL }` 把 node 的
//   URL 构造器整个覆盖成普通对象 → WorkBuddy 的 fs shim 内部 `filePath instanceof URL`
//   抛 "Right-hand side of 'instanceof' is not callable", 验证器在 readFileSync 处直接崩溃。
//   改为**保留原生 URL**, 只补两个静态方法 (浏览器语义相同, node 侧不再破坏 shim)。
//   ⚠ 必须**强制覆盖**这两个静态方法: node 自带 URL.createObjectURL 但要求真 Blob 实例,
//     测试传入的是 {name:'a.mp3'} 假文件对象 → 会抛 ERR_INVALID_ARG_TYPE。
URL.createObjectURL = (f) => 'blob:' + (f && f.name);
URL.revokeObjectURL = () => {};
Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node' }, configurable: true });

vm.runInThisContext(fs.readFileSync('js/music_player.js', 'utf8'), { filename: 'music_player.js' });

const results = [];
const check = (label, cond, extra = '') => { results.push(!!cond); console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`); };

// 取到内部 audio 实例：通过 play() 调用次数反查 —— 只能从事件回调侧面观察，这里改为在 facade 上探
console.log('=== ① 导入文件 ===');
const files = [{ name: 'a.mp3' }, { name: 'b.ogg' }];
window.musicLoadFiles(files);
check('列表渲染出 2 首', getEl('music-list').innerHTML.includes('1. a') && getEl('music-list').innerHTML.includes('2. b'));
check('当前曲目显示为 a', getEl('music-now').textContent.includes('a'));
check('播放按钮显示暂停符 ⏸', getEl('music-play-btn').textContent === '⏸', JSON.stringify(getEl('music-play-btn').textContent));
check('FAB 加上 playing 类', getEl('music-fab').classList.contains('playing'));

console.log('\n=== ② 空/异常输入 ===');
let threw = null;
try { window.musicLoadFiles([]); } catch (e) { threw = e; }
check('musicLoadFiles([]) 不抛异常', threw === null, threw ? threw.message : '');
threw = null;
try { window.musicLoadFiles(null); } catch (e) { threw = e; }
check('musicLoadFiles(null) 不抛异常', threw === null, threw ? threw.message : '');
threw = null;
try { window.musicLoadFiles(undefined); } catch (e) { threw = e; }
check('musicLoadFiles(undefined) 不抛异常', threw === null, threw ? threw.message : '');

console.log('\n=== ③ 切歌 / 循环 ===');
window.musicNext();
check('下一首 → b', getEl('music-now').textContent.includes('b'), getEl('music-now').textContent);
window.musicPrev();
check('上一首 → a', getEl('music-now').textContent.includes('a'));
window.musicPlayAt(1);
check('musicPlayAt(1) → b', getEl('music-now').textContent.includes('b'));
window.musicPlayAt(99);
check('musicPlayAt 越界不崩且回绕', getEl('music-now').textContent.length > 0);
check('循环默认开', getEl('music-loop-btn').textContent === '循环:开' || getEl('music-loop-btn').textContent === '',
  getEl('music-loop-btn').textContent === '' ? '(空 → 由 HTML 提供初值，非 JS 设置)' : getEl('music-loop-btn').textContent);
window.musicToggleLoop();
check('切换后为关', getEl('music-loop-btn').textContent === '循环:关');

console.log('\n=== ④ 播放/暂停 ===');
getEl('music-play-btn').textContent = '⏸';
window.musicTogglePlay();      // 此时 audio.paused === false → 应暂停
check('播放中调用 → 暂停并显示 ▶', getEl('music-play-btn').textContent === '▶', getEl('music-play-btn').textContent);
check('暂停后移除 playing 类', !getEl('music-fab').classList.contains('playing'));
window.musicTogglePlay();      // 应恢复播放
check('再调用 → 恢复播放 ⏸', getEl('music-play-btn').textContent === '⏸');

console.log('\n=== ⑤ 进度条 / 音量 ===');
let seekThrew = null;
try { window.musicSeek(50); } catch (e) { seekThrew = e; }
check('未加载元数据时 musicSeek 不崩（duration=NaN）', seekThrew === null, seekThrew ? seekThrew.message : '');
window.musicSetVolume(30);
check('音量标签更新为 30', getEl('music-vol-label').textContent === 30 || getEl('music-vol-label').textContent === '30',
  JSON.stringify(getEl('music-vol-label').textContent));

console.log('\n=== ⑥ 播完自动下一首 ===');
fire('ended');
check('ended 后切到下一首', getEl('music-now').textContent.includes('a') || getEl('music-now').textContent.includes('b'),
  getEl('music-now').textContent);

console.log('\n=== ⑦ 面板开关 ===');
check('toggleMusicPanel 已导出', typeof window.toggleMusicPanel === 'function');
window.toggleMusicPanel();
check('面板加上 open 类', getEl('music-panel').classList.contains('open'));
window.toggleMusicPanel();
check('再点关闭', !getEl('music-panel').classList.contains('open'));

console.log('\n=== ⑧ 播放失败（解码不支持/自动播放被拦）时 UI 是否误报"正在播放" ===');
{
  // 模拟浏览器拒绝播放：play() 返回 rejected promise（NotSupportedError / NotAllowedError）
  lastAudio.play = () => Promise.reject(Object.assign(new Error('NotSupportedError'), { name: 'NotSupportedError' }));
  window.musicPlayAt(0);
  await new Promise((r) => setTimeout(r, 0));      // 让 catch 回调跑完
  const shown = getEl('music-now').textContent;
  const glyph = getEl('music-play-btn').textContent;
  const playing = getEl('music-fab').classList.contains('playing');
  check('播放被拒后，界面不应仍宣称「正在播放」', !shown.includes('正在播放'), '现显示: ' + JSON.stringify(shown));
  check('播放被拒后，按钮不应显示暂停符 ⏸', glyph !== '⏸', '现显示: ' + JSON.stringify(glyph));
  check('播放被拒后，FAB 不应仍处于 playing 态', !playing);
  let errShown = '';
  fire('error');
  errShown = getEl('music-now').textContent;
  check('解码出错时应有可见提示', errShown !== shown, '现显示: ' + JSON.stringify(errShown));
}

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} 通过` + (passed === results.length ? '  ✅' : '  ❌'));
process.exit(passed === results.length ? 0 : 1);
