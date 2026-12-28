/**
 * panic-blocks.js — #12 恐慌效果「积木适配层」（P8）
 *
 * 为什么需要适配层：引擎侧的恐慌效果是 `PANIC_FX[type] = { low: {...}, panic: {...} }`，
 * 里面混着三种形状：
 *   ① 状态施加数组  turnStart / turnEnd : [ [状态id, 强度, 层数], ... ]
 *   ② 数值开关       hpLoss / allySpLoss / clashPowerFlat / dmgVsSlower …
 *   ③ 布尔开关       allCoinsTails
 * 用户没法在这种结构上"读句子"。本模块把它映射成 16 个**合成动作**（一块一个动作），
 * 每块能生成一句 Wiki 风格中文，并支持双向无损往返：
 *
 *   blocks = PanicBlocks.toBlocks(fxLevel)      // PANIC_FX 单档 → 积木数组
 *   fx     = PanicBlocks.fromBlocks(blocks, fx) // 积木数组 → PANIC_FX 单档（保留未知键）
 *
 * 无损性由 verify-panic-blocks.mjs 对**全部 28 条内置 PANIC_FX** × 两档做往返断言。
 *
 * 硬约束（verify-styles）：
 *   · 不出现任何行内 style 属性（verify-styles 的动态样式预算零余量）
 *   · 样式全部走运行时注入的 <style> 字符串（与 skill-blocks / coin-bar 同策略）
 *   · 不使用未定义的 iu2-* 类名（那会触发 js-utils.css 闭环检查）
 */
(function () {
  'use strict';

  // ============ 16 个合成动作 ============
  // type: status → 落 turnStart/turnEnd 数组; num → 落数值键; bool → 落布尔键
  const KINDS = [
    { id: 'panic_apply_status',              type: 'status', label: '施加状态',           when: true },
    { id: 'panic_hp_loss',                   type: 'num', field: 'hpLoss',                     label: '失去体力' },
    { id: 'panic_ally_sp_loss',              type: 'num', field: 'allySpLoss',                label: '随机友方失去理智值' },
    { id: 'panic_poise_loss',                type: 'num', field: 'poiseLoss',                 label: '呼吸法强度减少' },
    { id: 'panic_all_coins_tails',           type: 'bool', field: 'allCoinsTails',            label: '所有硬币必定反面' },
    { id: 'panic_clash_hp_cost',             type: 'num', field: 'clashHpCost',               label: '每次拼点失去体力' },
    { id: 'panic_clash_power_flat',          type: 'num', field: 'clashPowerFlat',            label: '拼点威力固定增减' },
    { id: 'panic_clash_penalty_on_tails',    type: 'num', field: 'clashPenaltyOnTails',       label: '反面时拼点威力降低' },
    { id: 'panic_clash_vs_bleed',            type: 'num', field: 'clashVsBleed',              label: '对流血目标拼点威力提升' },
    { id: 'panic_on_clash_win_dmg_up',       type: 'num', field: 'onClashWinDmgUp',           label: '拼点胜利获得伤害强化' },
    { id: 'panic_on_clash_win_up',           type: 'num', field: 'onClashWinUp',              label: '拼点胜利下回合攻击等级提升' },
    { id: 'panic_on_clash_lose_def_up',      type: 'num', field: 'onClashLoseDefUp',          label: '拼点失败获得防御等级提升' },
    { id: 'panic_on_clash_lose_target_sp',   type: 'num', field: 'onClashLoseTargetSpLoss',   label: '拼点失败使目标失去理智值' },
    { id: 'panic_dmg_vs_slower',             type: 'num', field: 'dmgVsSlower',               label: '对更慢目标伤害提升' },
    { id: 'panic_dmg_vs_non_honglu',         type: 'num', field: 'dmgVsNonHonglu',            label: '对非鸿璐目标伤害提升' },
    { id: 'panic_heal_on_hit_from_bleed',    type: 'num', field: 'healOnHitFromBleed',        label: '命中流血目标按强度回血' }
  ];
  const KIND_MAP = {};
  KINDS.forEach((k) => { KIND_MAP[k.id] = k; });
  const FIELD_KIND = {};
  KINDS.forEach((k) => { if (k.field) FIELD_KIND[k.field] = k; });

  const LEVELS = [
    { id: 'low', name: '士气低落', tag: '理智值 ≤ -20' },
    { id: 'panic', name: '陷入恐慌', tag: '理智值 = -45' }
  ];

  const esc = (s) => String(s === undefined || s === null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const statusName = (id) => (typeof window.statusName === 'function' && window.statusName(id))
    || (typeof STATUS_TYPES !== 'undefined' && STATUS_TYPES[id] && STATUS_TYPES[id].name) || id;

  // ============ 模型 → 积木 ============
  function toBlocks(fx) {
    const src = fx || {};
    const out = [];
    ['turnStart', 'turnEnd'].forEach((when) => {
      (src[when] || []).forEach((row) => {
        if (!Array.isArray(row)) return;
        out.push({
          kind: 'panic_apply_status', when: when,
          status_id: row[0] || '', potency: Number(row[1]) || 0, count: Number(row[2]) || 0
        });
      });
    });
    KINDS.forEach((k) => {
      if (!k.field) return;
      const v = src[k.field];
      if (v === undefined || v === null || v === false || v === 0) return;
      out.push({ kind: k.id, value: v === true ? true : Number(v) });
    });
    return out;
  }

  // ============ 积木 → 模型（保留 base 里的未知键，保证往返无损） ============
  function fromBlocks(blocks, base) {
    const out = {};
    if (base && typeof base === 'object') {
      Object.keys(base).forEach((k) => {
        if (k === 'turnStart' || k === 'turnEnd') return;      // 这两个由积木重建
        if (FIELD_KIND[k]) return;                             // 已知数值/布尔键也由积木重建
        out[k] = base[k];                                      // 未知键（未来字段）原样保留
      });
    }
    const starts = [], ends = [];
    (blocks || []).forEach((b) => {
      if (!b || !b.kind) return;
      const def = KIND_MAP[b.kind];
      if (!def) return;
      if (def.type === 'status') {
        const row = [b.status_id || '', Number(b.potency) || 0, Number(b.count) || 0];
        (b.when === 'turnEnd' ? ends : starts).push(row);
      } else if (def.type === 'bool') {
        if (b.value) out[def.field] = true;
      } else {
        const n = Number(b.value);
        if (n) out[def.field] = n;
      }
    });
    if (starts.length) out.turnStart = starts;
    if (ends.length) out.turnEnd = ends;
    return out;
  }

  // ============ 中文句式 ============
  function blockSentence(b) {
    const def = KIND_MAP[b && b.kind];
    if (!def) return '';
    if (def.type === 'status') {
      const nm = statusName(b.status_id);
      const p = Number(b.potency) || 0, c = Number(b.count) || 0;
      let amt;
      if (p && c) amt = p + '级强度与' + c + '层';
      else if (p) amt = p + '层';        // temporary 类状态数值存 potency（Wiki 的「2层迅捷」）
      else amt = c + '层';
      return (b.when === 'turnEnd' ? '回合结束时' : '回合开始时') + '，对自身施加' + amt + nm;
    }
    const v = b.value;
    switch (def.id) {
      case 'panic_hp_loss': return '回合开始时，使自身失去' + v + '点体力';
      case 'panic_ally_sp_loss': return '回合开始时，随机友方单位失去' + v + '点理智值';
      case 'panic_poise_loss': return '回合开始时，使自身的呼吸法强度减少' + v + '级';
      case 'panic_all_coins_tails': return '自身所有硬币的朝向都必定是反面';
      case 'panic_clash_hp_cost': return '每次拼点使自身失去' + v + '点体力';
      case 'panic_clash_power_flat': return '使自身的拼点威力' + (Number(v) > 0 ? '+' : '') + v;
      case 'panic_clash_penalty_on_tails': return '若拼点时硬币掷出过反面，则本次拼点威力-' + Math.abs(Number(v));
      case 'panic_clash_vs_bleed': return '若目标带有流血，则使自身的拼点威力+' + v;
      case 'panic_on_clash_win_dmg_up': return '拼点胜利时，使自身获得' + v + '层伤害强化';
      case 'panic_on_clash_win_up': return '拼点胜利时，下回合使自身获得' + v + '层攻击等级提升';
      case 'panic_on_clash_lose_def_up': return '拼点失败时，使自身获得' + v + '层防御等级提升';
      case 'panic_on_clash_lose_target_sp': return '拼点失败时，使目标失去' + v + '点理智值';
      case 'panic_dmg_vs_slower': return '自身的速度值高于目标或进行单方面攻击时，对目标造成的伤害+' + v + '%';
      case 'panic_dmg_vs_non_honglu': return '对除鸿璐以外的目标造成的伤害+' + v + '%';
      case 'panic_heal_on_hit_from_bleed': return '攻击命中时，使自身恢复相当于目标流血强度' + v + '倍的体力';
      default: return def.label;
    }
  }
  function describeLevel(fx) {
    return toBlocks(fx).map(blockSentence).filter(Boolean);
  }
  function describePanic(typeId) {
    const table = (typeof PANIC_FX !== 'undefined') ? PANIC_FX : {};
    const fx = table[typeId];
    if (!fx) return { low: [], panic: [] };
    return { low: describeLevel(fx.low), panic: describeLevel(fx.panic) };
  }

  // ============ DOM 渲染 ============
  function currentPanic() {
    if (typeof editingPanicIndex === 'undefined' || editingPanicIndex === null) return null;
    return (window.customPanicDatabase || [])[editingPanicIndex] || null;
  }
  function blocksOf(p, level) { return toBlocks((p && p[level]) || {}); }
  function commit(level, blocks) {
    const p = currentPanic();
    if (!p) return false;
    p[level] = fromBlocks(blocks, p[level]);
    if (window.savePanicData) window.savePanicData();
    return true;
  }

  function statusOptions(cur) {
    const tbl = (typeof STATUS_TYPES !== 'undefined') ? STATUS_TYPES : {};
    const opts = Object.keys(tbl)
      .filter((k) => !tbl[k] || !tbl[k].internal)      // 内部结算状态不出现在用户下拉里
      .map((k) => ({ id: k, name: (tbl[k] && tbl[k].name) || k }));
    if (cur && !opts.some((o) => o.id === cur)) opts.unshift({ id: cur, name: cur });
    return opts.map((o) => '<option value="' + esc(o.id) + '"' + (String(cur) === String(o.id) ? ' selected' : '') + '>' +
      esc(o.name) + '</option>').join('');
  }

  function blockParamsHTML(level, i, b) {
    const def = KIND_MAP[b.kind] || KINDS[0];
    if (def.type === 'status') {
      return '<select class="pb-w-compact" onchange="PanicBlocks.setParam(\'' + level + '\',' + i + ',\'when\',this.value)">' +
        '<option value="turnStart"' + (b.when !== 'turnEnd' ? ' selected' : '') + '>回合开始时</option>' +
        '<option value="turnEnd"' + (b.when === 'turnEnd' ? ' selected' : '') + '>回合结束时</option></select>' +
        '<span class="pb-txt">对自身施加</span>' +
        '<select class="pb-w-status" onchange="PanicBlocks.setParam(\'' + level + '\',' + i + ',\'status_id\',this.value)">' +
        statusOptions(b.status_id) + '</select>' +
        '<input type="number" min="-99999999" max="99999999" step="1" class="pb-num" value="' + esc(Number(b.potency) || 0) + '" title="强度" ' +
        'onchange="PanicBlocks.setParam(\'' + level + '\',' + i + ',\'potency\',this.value)">' +
        '<span class="pb-txt">级</span>' +
        '<input type="number" min="-99999999" max="99999999" step="1" class="pb-num" value="' + esc(Number(b.count) || 0) + '" title="层数" ' +
        'onchange="PanicBlocks.setParam(\'' + level + '\',' + i + ',\'count\',this.value)">' +
        '<span class="pb-txt">层</span>';
    }
    if (def.type === 'bool') {
      return '<span class="pb-txt">（开关：勾选即生效）</span>';
    }
    return '<input type="number" min="-99999999" max="99999999" step="1" class="pb-num" value="' + esc(b.value === undefined ? 0 : b.value) + '" ' +
      'onchange="PanicBlocks.setParam(\'' + level + '\',' + i + ',\'value\',this.value)">' +
      '<span class="pb-txt">' + esc(paramUnit(def.id)) + '</span>';
  }
  function paramUnit(kindId) {
    if (kindId === 'panic_clash_power_flat') return '点（可填负数）';
    if (/dmg_vs|heal_on_hit/.test(kindId)) return '';
    if (/hp_loss|clash_hp_cost/.test(kindId)) return '点体力';
    if (/sp_loss/.test(kindId)) return '点理智值';
    if (/poise_loss/.test(kindId)) return '级';
    return '层';
  }

  function renderLevel(p, level) {
    const blocks = blocksOf(p, level);
    const meta = LEVELS.find((l) => l.id === level);
    const rows = blocks.map((b, i) => {
      const kindSel = '<select class="pb-w-kind" onchange="PanicBlocks.setKind(\'' + level + '\',' + i + ',this.value)">' +
        KINDS.map((k) => '<option value="' + k.id + '"' + (k.id === b.kind ? ' selected' : '') + '>' + esc(k.label) + '</option>').join('') +
        '</select>';
      return '<div class="pb-block">' + kindSel + blockParamsHTML(level, i, b) +
        '<button class="pb-del" title="移除" onclick="PanicBlocks.delBlock(\'' + level + '\',' + i + ')">✕</button>' +
        '<div class="pb-sentence">⟦' + esc(blockSentence(b)) + '⟧</div></div>';
    }).join('') || '<div class="pb-empty">（本档暂无效果）</div>';
    const desc = describeLevel((p && p[level]) || {});
    return '<div class="pb-panel">' +
      '<div class="pb-head">' + esc(meta.name) + ' <span class="pb-tag">' + esc(meta.tag) + '</span></div>' +
      rows +
      '<div class="pb-addwrap"><span class="pb-txt">＋ 添加效果</span>' +
      '<select class="pb-w-kind" onchange="PanicBlocks.addBlock(\'' + level + '\',this.value)">' +
      '<option value="">— 选择动作 —</option>' +
      KINDS.map((k) => '<option value="' + k.id + '">' + esc(k.label) + '</option>').join('') +
      '</select></div>' +
      (desc.length ? '<div class="pb-desc">' + desc.map((s) => '<div>· ' + esc(s) + '</div>').join('') + '</div>' : '') +
      '</div>';
  }

  function render() {
    const host = typeof document !== 'undefined' ? document.getElementById('panic-blocks-host') : null;
    if (!host) return false;
    const p = currentPanic();
    if (!p) { host.innerHTML = '<div class="pb-empty">未选中恐慌类型</div>'; return false; }
    host.innerHTML = LEVELS.map((l) => renderLevel(p, l.id)).join('');
    return true;
  }

  // ============ 公开 API ============
  window.PanicBlocks = {
    KINDS, LEVELS, toBlocks, fromBlocks, blockSentence, describeLevel, describePanic, render,
    /** 新建一块：状态块默认「回合开始 / 虚弱 2层」；数值块给 Wiki 里最常见的默认值 */
    addBlock(level, kindId) {
      if (!kindId || !KIND_MAP[kindId]) return false;
      const blocks = blocksOf(currentPanic(), level);
      const def = KIND_MAP[kindId];
      if (def.type === 'status') blocks.push({ kind: kindId, when: 'turnStart', status_id: 'fragile', potency: 2, count: 0 });
      else if (def.type === 'bool') blocks.push({ kind: kindId, value: true });
      else blocks.push({ kind: kindId, value: defaultNum(def.id) });
      if (!commit(level, blocks)) return false;
      render();
      return true;
    },
    delBlock(level, i) {
      const blocks = blocksOf(currentPanic(), level);
      if (i < 0 || i >= blocks.length) return false;
      blocks.splice(i, 1);
      if (!commit(level, blocks)) return false;
      render();
      return true;
    },
    setKind(level, i, kindId) {
      const blocks = blocksOf(currentPanic(), level);
      if (!blocks[i] || !KIND_MAP[kindId]) return false;
      const def = KIND_MAP[kindId];
      blocks[i] = def.type === 'status'
        ? { kind: kindId, when: blocks[i].when || 'turnStart', status_id: 'fragile', potency: 1, count: 0 }
        : def.type === 'bool'
          ? { kind: kindId, value: true }
          : { kind: kindId, value: defaultNum(kindId) };
      if (!commit(level, blocks)) return false;
      render();
      return true;
    },
    setParam(level, i, key, v) {
      const blocks = blocksOf(currentPanic(), level);
      if (!blocks[i]) return false;
      if (key === 'status_id' || key === 'when') blocks[i][key] = v;
      else blocks[i][key] = Number(v) || 0;
      if (!commit(level, blocks)) return false;
      render();
      return true;
    }
  };

  function defaultNum(kindId) {
    switch (kindId) {
      case 'panic_hp_loss': return 10;
      case 'panic_ally_sp_loss': return 20;
      case 'panic_poise_loss': return 5;
      case 'panic_clash_hp_cost': return 2;
      case 'panic_clash_power_flat': return -1;
      case 'panic_clash_penalty_on_tails': return 1;
      case 'panic_clash_vs_bleed': return 2;
      case 'panic_dmg_vs_slower': return 10;
      case 'panic_dmg_vs_non_honglu': return 20;
      case 'panic_heal_on_hit_from_bleed': return 1;
      default: return 1;
    }
  }

  // ============ 自注入样式（页面无独立 css；零行内样式） ============
  const CSS = '' +
    '.pb-panel{border:1px solid #3a3a4a;border-radius:8px;padding:8px 10px;margin:8px 0;background:#17171d;}' +
    '.pb-head{color:#c9a35c;font-size:0.78rem;letter-spacing:0.04em;margin-bottom:6px;border-bottom:1px dashed #3a3a4a;padding-bottom:4px;}' +
    '.pb-tag{color:#8a8a9a;font-size:0.68rem;margin-left:6px;}' +
    '.pb-block{display:flex;flex-wrap:wrap;gap:4px;align-items:center;padding:4px 0;border-bottom:1px dotted #2e2e3a;}' +
    '.pb-sentence{flex-basis:100%;color:#b9a46a;font-size:0.74rem;padding-left:2px;}' +
    '.pb-txt{color:#d8d8e2;font-size:0.74rem;}' +
    '.pb-block select,.pb-addwrap select{background:#26262f;color:#e8e8f0;border:1px solid #4a4a5a;border-radius:8px;padding:1px 4px;font-size:0.74rem;}' +
    '.pb-num{background:#26262f;color:#e8e8f0;border:1px solid #4a4a5a;border-radius:8px;width:56px;padding:1px 4px;font-size:0.74rem;text-align:center;}' +
    '.pb-w-kind{max-width:190px;}' +
    '.pb-w-status{max-width:130px;}' +
    '.pb-w-compact{max-width:100px;}' +
    '.pb-del{background:none;border:none;color:#a66;cursor:pointer;font-size:0.8rem;}' +
    '.pb-addwrap{display:flex;gap:6px;align-items:center;margin-top:6px;}' +
    '.pb-desc{margin-top:6px;padding:6px 8px;border-left:2px solid #4a4a5a;color:#9a9a8a;font-size:0.72rem;line-height:1.5;}' +
    '.pb-empty{color:#777;font-size:0.74rem;padding:4px 2px;}';
  if (typeof document !== 'undefined' && !document.getElementById('pb-style')) {
    const st = document.createElement('style');
    st.id = 'pb-style';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }
})();
