/**
 * js/coin-bar.js — 拼点/攻击硬币条可视化（任务 #13，纯渲染层）
 * 原则：只读一个记录数组 window.coinVisualLog，不反向触碰战斗逻辑。
 * 战斗侧只需在硬币结算处调用 window.coinVisualRecord({...})（模块缺席时为空操作）。
 *
 * 记录条目格式（两种，向后兼容）：
 *   ① 单方面攻击：{ unit:'罗佳', coins:[ {side,type,destroyed,shatter} ] }
 *   ② 拼点：      { mode:'clash', round:2, groups:[ {unit,coins:[...]}, {unit,coins:[...]} ] }
 *   · type:'red'   = 赤红/不可摧毁硬币（coin-red.png 基准）
 *   · type:'severed' = 截除硬币（绿）
 *   · destroyed = 拼点中被摧毁的**普通**硬币 → 直接消失（Wiki「摧毁即失效」）
 *   · shatter   = 不可摧毁/截除硬币被拼掉后变**碎币** → 仍然打出，威力固定为 1，故用碎裂外观而非消失
 * 渲染：在 #coin-bar（不存在则自动创建于 #combat-log 之前）输出一排真实素材硬币。
 * 反面/碎红等外观全部是 CSS 滤镜派生（见 .cb-coin 变体类），素材只有几张。
 *
 * ★ 2026-10-18 (P5): 容器原先找 `#battle-log` —— 该 id 在 index.html 里**不存在**（实际是
 *   `#combat-log`），导致硬币条被 append 到 document.body 末尾、跑出 620px 的 .mobile-container。
 */
(function () {
  if (window.coinVisualLog === undefined) window.coinVisualLog = [];

  const CSS = `
  #coin-bar { display:flex; gap:8px; flex-wrap:nowrap; align-items:center; margin:0; min-width:0; overflow-x:auto; overflow-y:hidden; padding:4px 4px 15px; min-height:62px; }
  #coin-bar:empty::after { content:"等待行动"; color:#8d8a80; font-size:.75rem; }
  .cb-group { display:flex; gap:10px; align-items:flex-end; padding:3px 8px; border:1px solid #514a3d; flex:0 0 auto;
              border-radius:3px; background:rgba(0,0,0,.25); }
  .cb-unit { font-size:.68rem; color:#c9a35c; margin-right:4px; align-self:center; }
  .cb-coin { width:32px; height:32px; position:relative; }
  .cb-coin img { width:32px; height:32px; object-fit:contain; mix-blend-mode:screen;
                 filter:drop-shadow(0 2px 4px #000); }
  /* ★ U1: 官方素材本就区分正反与裂纹 —— 滤镜只做轻度降亮/氛围，不再靠滤镜"造"反面 */
  .cb-coin.tails img { filter:brightness(.82); }                                                      /* 反面微暗 */
  .cb-coin.red.tails img { filter:brightness(.82); }
  .cb-coin.red.shatter img { filter:brightness(.82); }
  /* 碎裂：官方 coin_break.png 自带裂纹 → ::after 不再画裂纹渐变，只保留 cb-shatter-in 淡入动画 */
  .cb-coin.shatter::after { content:""; position:absolute; inset:0; }
  .cb-coin.indestructible::before { content:"✦"; position:absolute; top:-8px; right:-5px;
                                    color:#7fd4ff; font-size:.7rem; z-index:2; }
  .cb-coin .cb-i { position:absolute; bottom:-13px; left:50%; transform:translateX(-50%);
                   font-size:.58rem; color:#9a9ab8; white-space:nowrap; }

  /* ★★★ P6 (#13): 翻转 / 碎裂动画 ★★★
     全部写在**运行时注入的 <style>** 里 —— verify-styles 对 coin-bar 的行内样式预算是 0，
     所以错峰延迟只能用 :nth-child 写死，绝不写行内动画延迟。 */
  @keyframes cb-flip { from { transform: rotateY(180deg) scale(.86); opacity:.12; }
                       to   { transform: rotateY(0deg)   scale(1);   opacity:1; } }
  @keyframes cb-flip-tails { from { transform: rotateY(-180deg) scale(.86); opacity:.12; }
                             to   { transform: rotateY(0deg)    scale(1);   opacity:1; } }
  @keyframes cb-shatter-in { 0% { opacity:0; transform:scale(1.4); }
                             60% { opacity:1; transform:scale(1); }
                             100% { opacity:1; transform:scale(1); } }
  .cb-coin img { animation: cb-flip .34s cubic-bezier(.2,.7,.3,1) both;
                 transform-origin:50% 50%; backface-visibility:hidden; }
  .cb-coin.tails img { animation-name: cb-flip-tails; }
  .cb-coin.shatter::after { animation: cb-shatter-in .45s ease-out both; }
  /* 错峰：第 2~8 枚顺延 50ms —— 只用 nth-child，不碰行内样式 */
  .cb-group .cb-coin:nth-child(2) img { animation-delay:.05s; }
  .cb-group .cb-coin:nth-child(3) img { animation-delay:.10s; }
  .cb-group .cb-coin:nth-child(4) img { animation-delay:.15s; }
  .cb-group .cb-coin:nth-child(5) img { animation-delay:.20s; }
  .cb-group .cb-coin:nth-child(6) img { animation-delay:.25s; }
  .cb-group .cb-coin:nth-child(7) img { animation-delay:.30s; }
  .cb-group .cb-coin:nth-child(8) img { animation-delay:.35s; }
  /* 无障碍：系统要求减少动态效果时全部关掉（不看动画也要能读硬币朝向） */
  @media (prefers-reduced-motion: reduce) {
    .cb-coin img, .cb-coin.shatter::after { animation: none; }
  }`;

  function ensureStyle() {
    if (document.getElementById('coin-bar-style')) return;
    const st = document.createElement('style');
    st.id = 'coin-bar-style';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function ensureContainer() {
    let bar = document.getElementById('coin-bar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'coin-bar';
      // ★ P5: 优先挂到战斗日志之前（#combat-log）；旧 id #battle-log 作兼容回退。
      const anchor = document.getElementById('combat-log') || document.getElementById('battle-log');
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(bar, anchor);
      else document.body.appendChild(bar);
    }
    return bar;
  }

  // ★ U1 (2026-10-23): 官方硬币素材（LCT 源 `official_battle` + `official_ui`，经素材索引入库）。
  //   自制旧图 assets/coins/* 按用户裁定弃用（残留文件保留但无引用）。
  const IMG = {
    front: 'assets/official/core/battle/ui_coin_front.png',  // 金色正面（OFF_BattleUI_Coin_F，干净浮雕）
    back:  'assets/official/core/battle/ui_coin_back.png',   // 背面 LIMBUS 字样（OFF_BattleUI_Coin_B）
    red:   'assets/official/core/battle/coin_head.png',      // 暗红（赤红 / 不可摧毁基准）
    break: 'assets/official/core/battle/coin_break.png',     // 碎裂裂纹（官方裂纹图，自带纹）
    dark:  'assets/official/core/battle/coin_face.png'       // 暗态（截除 severed 用）
  };
  function pickImg(c) {
    if (c.shatter) return IMG.break;
    if (c.type === 'red' || c.type === 'indestructible') return IMG.red;
    if (c.type === 'severed') return IMG.dark;
    return c.side === 'tails' ? IMG.back : IMG.front;
  }

  /** 单枚硬币的 HTML（被摧毁的直接返回空串 = 消失） */
  function coinHtml(c, i) {
    if (!c || c.destroyed) return '';
    const cls = ['cb-coin', c.side === 'tails' ? 'tails' : '', c.type === 'red' ? 'red' : '',
                 c.type === 'indestructible' ? 'indestructible' : '',
                 c.shatter ? 'shatter' : ''].filter(Boolean).join(' ');
    const img = pickImg(c);
    const idx = (c.side === 'tails' ? '反' : '正') + (i + 1);
    return `<div class="${cls}"><img src="${img}" alt=""><span class="cb-i">${idx}</span></div>`;
  }

  /** 渲染 window.coinVisualLog 里**最近一条**记录（每次攻击/拼点覆盖上一条） */
  function render() {
    ensureStyle();
    const bar = ensureContainer();
    const entry = window.coinVisualLog[window.coinVisualLog.length - 1];
    if (!entry) { bar.innerHTML = ''; return; }
    // ★ P5: 拼点用 entry.groups（双方），单方面攻击沿用 entry.coins
    const groups = (Array.isArray(entry.groups) && entry.groups.length)
      ? entry.groups
      : (Array.isArray(entry.coins) ? [{ unit: entry.unit, coins: entry.coins }] : []);
    if (!groups.length) { bar.innerHTML = ''; return; }
    bar.innerHTML = groups.map((g) => {
      const coins = Array.isArray(g.coins) ? g.coins : [];
      return `<div class="cb-group"><span class="cb-unit">${g.unit || ''}</span>`
        + coins.map((c, i) => coinHtml(c, i)).join('') + '</div>';
    }).join('');
  }

  /** 战斗侧调用：记录并立即刷新 */
  window.coinVisualRecord = function (entry) {
    window.coinVisualLog.push(entry);
    if (window.coinVisualLog.length > 50) window.coinVisualLog.shift();
    try { render(); } catch (e) { /* 渲染失败不影响战斗 */ }
  };
  window.renderCoinBar = render;
  /** ★ P5: 一场战斗结束/日志清空时复位，避免上一场的硬币残留在界面上 */
  window.resetCoinBar = function () {
    window.coinVisualLog.length = 0;
    const bar = document.getElementById('coin-bar');
    if (bar) bar.innerHTML = '';
  };
})();
