/**
 * js/skill-blocks.js — 积木式技能效果编辑器（任务#12，§3.10 skill_editor.html 专用）
 *
 * ★★★ 2026-09-14 监工整改版：修复 GLM 初版的三个硬缺陷 ★★★
 *   1. 旧的 setter 不带效果索引 → 不管编辑哪个块都写进效果#0。本版所有 setter
 *      显式传 (where, i)：where=-1 技能级 / >=0 硬币级，i=效果下标（与 editor_system
 *      的 cIdx 约定一致）。
 *   2. 旧版用 window.TRIGGERS / window.STATUS_TYPES —— 常量文件里是顶层 const
 *      （全局词法绑定），不在 window 上 → 状态下拉恒空、触发器显示原始 id。
 *   3. 条件编辑从「待接入」的 JSON 直显 → 完整下拉化（类型/目标/状态/轴/运算符/
 *      数值），支持 all/any 嵌套，符合"影响逻辑的文本一律下拉"的编辑规范。
 *
 * 设计铁律（AGENT_HANDOFF §3.8，用户确认）：
 *   1. 语句顺序必须与 Wiki 原文语序一致 —— 模板表按 Wiki 例句排槽位
 *      （时机→条件→动作→来源→数值→状态→轴）。
 *   2. 逻辑文字只用下拉；只有数字是内嵌 input[type=number]，由前后文标明含义。
 *   3. 数据模型不变：直接读写 effect 对象（{trigger, action, params, condition}），
 *      保存走 window.saveData()。
 *
 * 页面：skill_editor.html（经 localStorage.editingTarget = {unitIndex, skillIndex} 接收编辑目标）
 */
(function () {
  'use strict';

  // ============ 基础取值 ============
  const esc = (s) => String(s === undefined || s === null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  function statusOptions() {
    const list = [];
    if (typeof STATUS_TYPES !== 'undefined') {
      for (const id in STATUS_TYPES) {
        const sd = STATUS_TYPES[id];
        // ★ 2026-09-28: 内部结算状态 (knight_oath / tear_release) 不进效果编辑器下拉 ——
        //   它们是引擎实现细节, 不应被用户当作普通状态挂载。
        if (sd.internal) continue;
        list.push({ id, name: sd.isCustom ? (sd.name + ' (自定义)') : sd.name });
      }
    }
    if (window.customStatusDatabase) {
      window.customStatusDatabase.forEach((s) => {
        if (s.internal) return;
        if (!list.find((x) => x.id === s.id)) list.push({ id: s.id, name: s.name + ' (自定义)' });
      });
    }
    return list;
  }
  const stName = (id) => {
    if (!id) return '未选择状态';   // ★ 空 status_id → 明确提示, 不再渲染成 [?]
    const o = statusOptions().find((x) => x.id === id);
    if (o) return o.name.replace(' (自定义)', '');
    // ★ 2026-09-28: 内部结算状态(knight_oath/tear_release)已从**下拉列表**隐藏,
    //   但**描述文本仍需要它的中文名** —— 否则生成的技能描述会出现 [未知状态]。
    const d = (window.getStatusDef && window.getStatusDef(id)) || null;
    if (d && d.name) return d.name;
    return '未知状态';              // ★ 未注册 id → 不泄露内部 id (用户实测: 曾出现 [knight_oath])
  };
  function skillOptions() {
    const out = {};
    (window.unitDatabase || []).forEach((u) => (u.skills || []).forEach((s) => {
      if (s && s.name) { const base = String(s.name).replace(/\s*\[(加护|绝望)\]$/, ''); out[base] = 1; }
    }));
    return Object.keys(out);
  }
  // ★ 2026-10-15 (任务#12): 单位标签候选 (从实时单位库汇总) ——
  //   `trait`(精确) 与 `has_tag`(包含匹配) 两个条件共用同一份候选。
  function traitList() {
    const src = [];
    (window.unitDatabase || []).forEach((u) => (u.traits || []).forEach((t) => { if (t && !src.includes(t)) src.push(t); }));
    return src;
  }
  const triggerLabel = (id) => {
    if (typeof TRIGGERS === 'undefined') return id;
    return String(TRIGGERS[id] || id)
      .replace(/^◆\s*/, '')
      .replace(/^\[|\]$/g, '')          // 去掉包裹方括号: 「[重复使用 - 命中时]」→「重复使用 - 命中时」
      .replace(/\s*\(.*?\)\s*$/, '');
  };
  const ammoName = (skill) => {
    const t = (skill && skill.ammoType) || 'ammo';
    if (typeof AMMO_TYPE_OPTIONS !== 'undefined' && AMMO_TYPE_OPTIONS[t]) return AMMO_TYPE_OPTIONS[t];
    return t;
  };
  // 读数值参数：优先 _base（固定值模式），回退裸键
  const P = (params, k, d) => {
    if (!params) return d;
    if (params[k + '_base'] !== undefined && params[k + '_base'] !== '') return Number(params[k + '_base']) || 0;
    if (params[k] !== undefined && params[k] !== '') return Number(params[k]) || 0;
    return d;
  };

  // ★★★ 动态数值模式 → Wiki 句式短语 ★★★
  //   引擎语义(core_logic): floor(来源量 / per_stack) * multiplier, 再受 value_max_limit 封顶。
  //   Wiki 例: 「目标每带有4级[破裂]强度，使本技能的硬币威力+1（最多+1）」
  //   此前只读 _base → 动态模式一律显示 "+0"，与 Wiki 描述严重不符。
  const STAT_LABEL = {
    speed_diff: '速度差', speed: '速度值', hp: '体力', hp_percent: '体力百分比',
    sp: '理智值', offense: '攻击等级', defense: '防御等级',
    level: '等级', level_diff: '等级差(自身-目标)', level_gap: '等级差(目标-自身)',
  };
  const SOURCE_LABEL = {
    speed_diff: '速度差', speed: '速度值', hp: '体力', hp_percent: '体力百分比', sp: '理智值',
    offense: '攻击等级', defense: '防御等级',
    level: '等级', level_diff: '等级差(自身-目标)', level_gap: '等级差(目标-自身)',
    self_status_count: '自身状态层数', self_status_potency: '自身状态强度',
    target_status_count: '目标状态层数', target_status_potency: '目标状态强度',
    coin_index: '硬币序号', remaining_coins: '剩余硬币数', skill_coins: '技能硬币总数',
    consumed_amount: '本次消耗量', consumed_total: '本次累计消耗量',
  };
  const capStr = (p) => (p.value_max_limit !== undefined && p.value_max_limit !== '' && Number(p.value_max_limit) > 0)
    ? ('，上限' + Number(p.value_max_limit)) : '';
  const capOnly = (p) => (p.value_max_limit !== undefined && p.value_max_limit !== '' && Number(p.value_max_limit) > 0)
    ? ('（上限' + Number(p.value_max_limit) + '）') : '';
  function modeSource(p) {
    const sm = (id) => (id ? B(stName(id)) : '[未指定状态]');
    const tv = (t) => (t === 'target' ? '目标' : '自身');
    const m = p.value_mode || 'fixed';
    if (m === 'status_potency') return tv(p.value_target) + sm(p.value_status_id) + '强度';
    if (m === 'status_count') return tv(p.value_target) + sm(p.value_status_id) + '层数';
    if (m === 'status_sum') return sm(p.value_status_id) + '强度与' + sm(p.value_status_id_b) + '强度之和';
    if (m === 'status_count_sum') return sm(p.value_status_id) + '层数与' + sm(p.value_status_id_b) + '层数之和';
    if (m === 'status_diff') return sm(p.value_status_id) + '与' + sm(p.value_status_id_b) + '的强度差';
    if (m === 'status_count_diff') return sm(p.value_status_id) + '与' + sm(p.value_status_id_b) + '的层数差';
    if (m === 'skill_consumed') return sm(p.value_status_id) + '的本次消耗量';
    if (m === 'stat_diff') return STAT_LABEL[p.value_stat] || p.value_stat || '属性差';
    if (m === 'clash_count') return '拼点次数';
    if (STAT_LABEL[m]) return STAT_LABEL[m];
    if (SOURCE_LABEL[m]) return SOURCE_LABEL[m];
    return null;
  }
  function sourceName(k, p) {
    if (!k) return '?';
    const isCount = /status_count/.test(k);
    const isPot = /status_potency/.test(k);
    if (isCount || isPot) {
      const isTarget = /^target/.test(k);
      const id = isTarget ? (p.value_status_id_b || p.value_status_id) : (p.value_status_id || p.value_status_id_b);
      return id ? ((isTarget ? '目标' : '自身') + B(stName(id)) + (isCount ? '层数' : '强度'))
                : (SOURCE_LABEL[k] || k);
    }
    return SOURCE_LABEL[k] || STAT_LABEL[k] || k;
  }
  // 返回 { head, tail }：head 拼在 "+" 之后，tail 为括号内说明
  function valuePhrase(p, d) {
    const mode = p.value_mode || 'fixed';
    if (mode === 'fixed') return { head: String(P(p, 'value', d)), tail: '' };
    const cap = capStr(p);
    if (mode === 'expression') return { head: '', tail: '（数值按技能公式结算）' };   // ★ 不把原始公式写进 Wiki 描述
    if (mode === 'multiply') {
      const f = (p.value_factor !== undefined && p.value_factor !== '' && Number(p.value_factor) !== 1) ? ('÷' + Number(p.value_factor)) : '';
      return { head: '（' + sourceName(p.value_source_a, p) + '×' + sourceName(p.value_source_b, p) + f + '）', tail: capOnly(p) };
    }
    if (mode === 'damage_percent') {
      return { head: String(p.percent !== undefined && p.percent !== '' ? p.percent : d), tail: capOnly(p) };
    }
    const src = modeSource(p);
    if (!src) return { head: String(P(p, 'value', d)), tail: '' };
    const per = (p.value_per_stack !== undefined && p.value_per_stack !== '') ? Number(p.value_per_stack) : 1;
    const mult = (p.value_multiplier !== undefined && p.value_multiplier !== '') ? Number(p.value_multiplier) : 1;
    const unit = mode === 'clash_count' ? '次'
      : (mode === 'stat_diff'
          ? (/^level/.test(p.value_stat || '') ? '级' : '点')
          : (/count|consumed|remaining_coins|coin_index|skill_coins/.test(mode) ? '层' : '级'));
    // ★ 2026-10-22: 基础值（offset）。有它时 head 显示基础值，tail 里注明每单位增量，
    //   例：「10 点（基础10，等级差(目标-自身)每1级+10）」= 10 + max(0, 目标等级-自身等级)×10
    const off = (p.value_offset !== undefined && p.value_offset !== '' && Number(p.value_offset) !== 0)
      ? Number(p.value_offset) : null;
    const offStr = off !== null ? ('基础' + off + '，') : '';
    return { head: off !== null ? String(off) : String(mult), tail: '（' + offStr + src + '每' + per + unit + '+' + mult + cap + '）' };
  }
  const withValue = (prefix, p, d, suffix) => {
    const v = valuePhrase(p, d);
    // 动态模式下 head 为空时, 去掉量词前的"点"避免出现「获得点护盾」这类残句
    const sfx = v.head ? (suffix || '') : String(suffix || '').replace(/^点/, '');
    return prefix + v.head + sfx + v.tail;
  };

  // ============ Wiki 语序句子组装 ============
  // ★ 措辞对照 Wiki 原文：≥→"不低于" ＞→"高于" ＜→"低于" ≤→"不高于" ＝→"为"
  //   ==0 的状态数 → "未带有X" (Wiki《快刀乱麻》"使用前：若自身未带有猛虎标弹，则取消使用")
  function conditionSentence(cond) {
    if (!cond || typeof cond !== 'object') return '';
    const t = cond.type;
    if (!t || t === 'none') return '';
    const tgt = cond.target === 'target' ? '目标' : '自身';
    const w = { '>=': '不低于', '>': '高于', '<': '低于', '<=': '不高于', '==': '为' }[cond.op] || String(cond.op || '=');
    const v = cond.value;
    const st = stName(cond.status_id);
    if (t === 'all' || t === 'any') {
      const parts = (cond.conds || []).map(conditionSentence).filter(Boolean);
      return parts.join(t === 'any' ? '或' : '且');
    }
    if (t === 'status_count') {
      // ★ Wiki 直陈句式:「自身的虎标弹数为0」—— 运算语义按用户所选保留
      //   ('=='→"为0"), 不再吞掉运算符强改为"未带有"。
      return tgt + '的' + st + '数' + w + v;
    }
    if (t === 'status_raw_count') return tgt + '的' + B(st) + '实际层数' + w + v;
    if (t === 'status_potency') return tgt + '的' + B(st) + '强度' + w + v + '级';
    if (t === 'status_sum') {
      const b = cond.status_id_b ? stName(cond.status_id_b) : st;
      return '自身' + B(st) + '强度与目标' + B(b) + '强度之和' + w + v + '级';
    }
    if (t === 'status_count_sum') {
      const b = cond.status_id_b ? stName(cond.status_id_b) : st;
      return '自身' + B(st) + '层数与目标' + B(b) + '层数之和' + w + v;
    }
    if (t === 'status_diff') return '自身' + B(st) + '强度减目标' + B(stName(cond.status_id_b || cond.status_id)) + '强度' + w + v + '级';
    if (t === 'status_count_diff') return '自身' + B(st) + '层数减目标' + B(stName(cond.status_id_b || cond.status_id)) + '层数' + w + v;
    if (t === 'stat') {
      const names = { hp_percent: '体力百分比', sp: '理智值', speed: '速度值', res_count: '资源层数', res_potency: '资源强度' };
      if (cond.stat === 'speed_diff') return '速度差' + w + v + '点';
      if (cond.stat === 'hp_percent') return tgt + '的体力百分比' + w + v + '%';
      if (cond.stat === 'speed') return tgt + '的速度值' + w + v + '点';
      return tgt + '的' + (names[cond.stat] || cond.stat) + w + v;
    }
    if (t === 'trait') {
      const has = !(cond.op === '==' && Number(v) === 0);
      return tgt + (has ? '带有' : '未带有') + '「' + (cond.trait || '?') + '」标签';
    }
    if (t === 'ammo_used') return '本硬币消耗了弹药';
    if (t === 'coin_is_last') return '本硬币是最后一枚';
    if (t === 'coin_is_first') return '本硬币是首枚';
    if (t === 'rupture_dealt') return '本硬币造成了破裂伤害';
    if (t === 'skill_uses_ammo') return '本技能消耗弹药';
    if (t === 'skill_uses_minus_coin') return '本技能是减算硬币技能';
    if (t === 'ammo_is_last') return '本次消耗了最后的弹药';
    if (t === 'skill_name') return '技能为「' + (cond.skill_name || '?') + '」';
    if (t === 'skill_type') {
      const names = (typeof SKILL_TYPES !== 'undefined') ? SKILL_TYPES : {};
      return '正在结算的是' + (names[cond.skill_type] || cond.skill_type || '?') + '技能';
    }
    if (t === 'gained_status') return '本次获得的是' + st;
    if (t === 'consumed_amount') return cond.status_id ? ('消耗的' + st + '量' + w + v) : ('本次消耗量' + w + v);
    return JSON.stringify(cond);
  }

  // ★ 状态名一律 Wiki 紧凑方括号体例: [烧伤] —— wiki-cache 例句
  //   「使目标增加3级[烧伤]强度并施加3层[烧伤]」/「自身的[呼吸法]强度与目标的[燃烧]强度之和不低于6级」
  const B = (name) => '[' + name + ']';

  function effectSentence(eff, ctx) {
    if (!eff) return '';
    const p = eff.params || {};
    const tgt = p.target === 'target' ? '目标' : '自身';
    const st = stName(p.status_id);
    // 状态事件里没有「本技能/本硬币」——按语境切换措辞 (ctx='status')
    const sc = (skillPhrase, statusPhrase) => '使' + (ctx === 'status' ? statusPhrase : skillPhrase);
    switch (eff.action) {
      case 'apply_status': {
        const parts = [];
        // ★ Wiki 措辞:  potency→「增加N级[X]强度」;  count→ 对目标「施加N层[X]」/ 对自身「获得N层[X]」
        const cntVerb = tgt === '自身' ? '获得' : '施加';
        if (P(p, 'potency', 0) > 0) parts.push('增加' + P(p, 'potency', 1) + '级' + B(st) + '强度');
        if (P(p, 'count', 0) > 0) parts.push(cntVerb + P(p, 'count', 1) + '层' + B(st));
        return parts.length ? ('使' + tgt + parts.join('并')) : ('使' + tgt + '获得' + B(st));
      }
      case 'apply_status_ally': case 'apply_status_next_turn': {
        const parts = [];
        if (P(p, 'potency', 0) > 0) parts.push('增加' + P(p, 'potency', 1) + '级' + B(st) + '强度');
        if (P(p, 'count', 0) > 0) parts.push('获得' + P(p, 'count', 1) + '层' + B(st));
        return (eff.action === 'apply_status_next_turn' ? '下回合使目标' : '使友方') + (parts.length ? parts.join('并') : ('获得' + B(st)));
      }
      case 'gain_status': case 'gain_status_next_turn': {
        const parts = [];
        if (P(p, 'potency', 0) > 0) parts.push(P(p, 'potency', 1) + '级' + B(st) + '强度');
        if (P(p, 'count', 0) > 0) parts.push(P(p, 'count', 1) + '层' + B(st));
        return (eff.action === 'gain_status_next_turn' ? '下回合使自身获得' : '使自身获得') + (parts.length ? parts.join('和') : B(st));
      }
      case 'apply_status_all_allies': return '使全体友方获得' + B(st);
      case 'apply_status_with_source': return '使' + tgt + '获得' + B(st) + '　(标记施加者)';
      case 'consume_status': return '消耗' + tgt + '的' + P(p, 'count', 1) + '层' + B(st);
      case 'consume_status_on_target': return '消耗目标的' + P(p, 'count', 1) + '层' + B(st);
      case 'remove_status': return '解除' + B(st);
      case 'set_status_count': return '将' + tgt + '的' + B(st) + '数设定为' + P(p, 'count', 0);
      case 'mod_damage_mult': return withValue(sc('本技能造成的伤害+', '造成的伤害+'), p, 0, '%');
      case 'mod_coin_dmg': return withValue(sc('本硬币造成的伤害+', '硬币造成的伤害+'), p, 0, '%');
      case 'mod_coin_power': return withValue(sc('本技能的硬币威力+', '硬币威力+'), p, 0);
      case 'mod_base_power': return withValue(sc('本技能的基础威力+', '基础威力+'), p, 0);
      case 'mod_final_power': return withValue(sc('本技能的最终威力+', '最终威力+'), p, 0);
      case 'mod_clash_power': return withValue(sc('本技能的拼点威力+', '拼点威力+'), p, 0);
      case 'mod_offense_level': return withValue('使' + tgt + '的攻击等级+', p, 0);
      case 'mod_defense_level': return withValue('使' + tgt + '的防御等级+', p, 0);
      case 'lose_sp': return withValue('使' + tgt + '失去', p, 0, '点理智值');
      case 'heal_sp': return withValue('使' + tgt + '恢复', p, 0, '点理智值');
      case 'set_sp': return withValue('将' + tgt + '理智值设定为', p, 0);
      case 'gain_shield': return withValue('使' + tgt + '获得', p, 0, '点护盾');
      case 'gain_shield_from_status': return '每层' + B(st) + '获得' + P(p, 'per', 1) + '点护盾';
      case 'heal_hp': return withValue('使' + tgt + '恢复', p, 0, '点体力');
      case 'take_damage': return withValue('使' + tgt + '受到', p, 0, '点固定伤害');
      case 'damage_hp': return withValue('对' + tgt + '造成', p, 0, '点效果伤害');
      case 'extra_damage': return withValue('对' + tgt + '追加', p, 0, '点伤害');
      // ★ Wiki 技能原文「追加{0}点固定伤害」(wiki-cache) —— 与状态侧的「受到{0}点固定伤害」(take_damage) 分属两个语境
      case 'fixed_damage': return withValue('对' + tgt + '追加', p, 0, '点固定伤害');
      case 'sin_damage': return withValue('对' + tgt + '造成', p, 0, '点罪孽伤害');
      case 'burst_tremor': return '震颤引爆　(倍率' + (p.factor !== undefined && p.factor !== '' ? p.factor : 1) + ')';
      case 'convert_tremor': {
        // ★ 优先用变体名表; 否则按状态名解析 (绝不再把 tremor_sear 这类裸 id 写进描述)
        const vt = (typeof TREMOR_VARIANTS !== 'undefined' && TREMOR_VARIANTS[p.variant] && TREMOR_VARIANTS[p.variant].name)
          ? TREMOR_VARIANTS[p.variant].name
          : (p.variant ? stName(p.variant) : '?');
        return '震颤振幅转换为' + vt;
      }
      case 'repeat_coin_effects': return '额外触发' + P(p, 'times', 2) + '次本硬币效果';
      case 'trigger_reuse_coin': {
        const chance = p.chance !== undefined ? p.chance : 50;
        return '以' + chance + '%概率重复使用本硬币';
      }
      case 'set_unit_trait': return '为' + tgt + '附加「' + (p.trait || '?') + '」标签';
      case 'clear_stagger': return '解除混乱';
      case 'use_skill_as_counter': return '改为使用「' + (p.skill_name || '?') + '」反击';
      case 'kill_self': return '使自身退场';
      default: {
        const def = (typeof EFFECTS !== 'undefined') ? EFFECTS[eff.action] : null;
        return def ? def.name : eff.action;
      }
    }
  }

  // 单条完整句子：时机 / 若…，则…（ctx='status' 时按状态语境措辞）
  function effectFullSentence(eff, ctx) {
    const cs = conditionSentence(eff && eff.condition);
    const body = effectSentence(eff, ctx);
    return (cs ? '若' + cs + '，则' : '') + body;
  }

  // ★★★ 内部结算标记的展开 ★★★
  //   「骑士誓约(内部结算)」「深泪释放(内部结算)」「XX(支援)」这类状态是**引擎实现载体**，
  //   Wiki 原文里并不存在。描述面板里既不该出现它们的名字/内部 id，
  //   也不该整条藏掉 —— 正确做法是把该标记自身的事件句摊开（那才是 Wiki 写的实际效果）。
  function internalMarker(id) {
    if (!id) return null;
    const list = window.customStatusDatabase || [];
    let st = list.find((s) => s && s.id === id);
    if (!st && typeof STATUS_TYPES !== 'undefined') st = STATUS_TYPES[id];
    if (!st) return null;
    const nm = String(st.name || '');
    if (!/\((内部结算|支援)\)/.test(nm)) return null;
    return st;
  }
  function expandInternal(eff) {
    const st = internalMarker((eff.params || {}).status_id);
    if (!st || !(st.events && st.events.length)) return null;
    // 同时机的事件合句: 「回合结束时：A；B」 而不是「回合结束时：A；回合结束时：B」
    const groups = [];
    st.events.forEach((ev) => {
      const trg = triggerLabel(ev.trigger);
      const body = effectFullSentence(ev);
      const last = groups[groups.length - 1];
      if (last && last.trg === trg) last.body.push(body);
      else groups.push({ trg: trg, body: [body] });
    });
    return groups.map((g) => g.trg + '：' + g.body.join('；')).join('；');
  }

  // 整个技能的 Wiki 风格描述（数组，逐行）
  function describeSkill(sk) {
    const lines = [];
    if (!sk) return lines;
    if (Number(sk.ammoCost) > 0) lines.push('使用时：消耗' + sk.ammoCost + '发[' + ammoName(sk) + ']');
    (sk.effects || []).forEach((eff) => {
      const ex = expandInternal(eff);
      if (ex) { lines.push(ex); return; }
      const trg = triggerLabel(eff.trigger);
      lines.push(trg + '：' + effectFullSentence(eff));
    });
    (sk.coins || []).forEach((c, ci) => {
      const parts = [];
      if (Number(c.ammoCost) > 0) parts.push('消耗' + c.ammoCost + '发[' + ammoName(sk) + ']');
      (c.effects || []).forEach((eff) => {
        const ex = expandInternal(eff);
        if (ex) { parts.push(ex); return; }
        const trg = triggerLabel(eff.trigger);
        const cs = conditionSentence(eff && eff.condition);
        parts.push(trg + (cs ? '，若' + cs + '，则' : '，') + effectSentence(eff));
      });
      if (parts.length) lines.push('硬币' + (ci + 1) + '：' + parts.join('；'));
    });
    return lines;
  }

  // 自定义状态的 Wiki 风格描述（状态事件与技能效果同结构：{trigger, action, params, condition}）
  function describeStatus(st) {
    const lines = [];
    if (!st) return lines;
    (st.events || []).forEach((eff) => {
      const ex = expandInternal(eff);
      if (ex) { lines.push(ex); return; }
      lines.push(triggerLabel(eff.trigger) + '：' + effectFullSentence(eff, 'status'));
    });
    return lines;
  }
  // 状态编辑器页(status_editor.html)的面板刷新：由 renderStatusEvents 钩子调用
  function refreshStatusDesc() {
    const el = document.getElementById('status-wiki-desc');
    if (!el) return;
    let idx = -1;
    try { idx = (typeof editingStatusIndex === 'number') ? editingStatusIndex : -1; } catch (e) { idx = -1; }
    const st = (window.customStatusDatabase || [])[idx];
    if (!st) { el.innerHTML = ''; return; }
    const lines = describeStatus(st);
    el.innerHTML = '<div class="sb-desc-title">◈ Wiki 风格描述（自动由下方事件生成）</div>' +
      (lines.length
        ? lines.map((l) => '<div class="sb-desc-line">' + esc(l) + '</div>').join('')
        : '<div class="sb-desc-line iu2-op-6">（该状态暂未配置事件 —— 下方「＋ 添加事件」后此处会实时生成句子）</div>');
  }

  // ============ 模板表（动作 → Wiki 语序的句子槽位） ============
  const T = {};
  T.apply_status = [
    { t: 'txt', s: '使' }, { t: 'target' }, { t: 'txt', s: '增加' },
    { t: 'num', key: 'potency', w: 44, suf: '级' }, { t: 'status' }, { t: 'txt', s: '强度' },
    { t: 'txt', s: '／施加' }, { t: 'num', key: 'count', w: 44, suf: '层' }
  ];
  T.gain_status = [
    { t: 'txt', s: '使自身获得' },
    { t: 'num', key: 'potency', w: 44, suf: '级' }, { t: 'status' }, { t: 'txt', s: '强度和' },
    { t: 'num', key: 'count', w: 44, suf: '层' }
  ];
  T.consume_status = [
    { t: 'txt', s: '消耗' }, { t: 'target' }, { t: 'txt', s: '的' },
    { t: 'num', key: 'count', w: 44, suf: '层' }, { t: 'status' }
  ];
  T.remove_status = [{ t: 'txt', s: '解除' }, { t: 'status' }];
  T.mod_damage_mult   = [{ t: 'txt', s: '使本技能造成的伤害 +' }, { t: 'num', key: 'value', w: 48, suf: '%' }];
  T.mod_coin_dmg      = [{ t: 'txt', s: '使本硬币造成的伤害 +' }, { t: 'num', key: 'value', w: 48, suf: '%' }];
  T.mod_coin_power    = [{ t: 'txt', s: '使本技能的硬币威力 +' }, { t: 'num', key: 'value', w: 48 }];
  T.mod_base_power    = [{ t: 'txt', s: '使本技能的基础威力 +' }, { t: 'num', key: 'value', w: 48 }];
  T.mod_final_power   = [{ t: 'txt', s: '使本技能的最终威力 +' }, { t: 'num', key: 'value', w: 48 }];
  T.mod_clash_power   = [{ t: 'txt', s: '使本技能的拼点威力 +' }, { t: 'num', key: 'value', w: 48 }];
  T.mod_offense_level = [{ t: 'txt', s: '使攻击等级 +' }, { t: 'num', key: 'value', w: 48 }];
  T.mod_defense_level = [{ t: 'txt', s: '使防御等级 +' }, { t: 'num', key: 'value', w: 48 }];
  T.lose_sp     = [{ t: 'txt', s: '使' }, { t: 'target' }, { t: 'txt', s: '失去' }, { t: 'dyn', key: 'value', w: 48, suf: '点理智值' }, { t: 'spkind' }];
  T.heal_sp     = [{ t: 'txt', s: '使' }, { t: 'target' }, { t: 'txt', s: '恢复' }, { t: 'dyn', key: 'value', w: 48, suf: '点理智值' }, { t: 'spkind' }];
  T.gain_shield = [{ t: 'txt', s: '使' }, { t: 'target' }, { t: 'txt', s: '获得' }, { t: 'num', key: 'value', w: 48, suf: '点护盾' }];
  T.heal_hp     = [{ t: 'txt', s: '使' }, { t: 'target' }, { t: 'txt', s: '恢复' }, { t: 'num', key: 'value', w: 48, suf: '点体力' }];
  T.extra_damage  = [{ t: 'txt', s: '对目标追加' }, { t: 'num', key: 'value', w: 48, suf: '点伤害' }];
  T.fixed_damage  = [{ t: 'txt', s: '对目标追加' }, { t: 'num', key: 'value', w: 48, suf: '点固定伤害' }];
  T.damage_hp     = [{ t: 'txt', s: '对目标造成' }, { t: 'num', key: 'value', w: 48, suf: '点效果伤害' }];
  T.set_unit_trait = [{ t: 'txt', s: '为' }, { t: 'target' }, { t: 'txt', s: '附加' }, { t: 'trait' }];
  // ★ chance 是引擎的**裸键**(params.chance), 不是 _base 约定 → 槽位标记 raw:true
  T.trigger_reuse_coin = [{ t: 'txt', s: '概率' }, { t: 'num', key: 'chance', w: 44, suf: '%重复使用本硬币', raw: true }];

  // ============ 药丸渲染 ============
  function sellOptions(opts, cur, upd, w) {
    return '<select onchange="' + upd + '" style="width:' + (w || 96) + 'px">' +
      opts.map((o) => {
        const id = o.id !== undefined ? o.id : o, name = o.name !== undefined ? o.name : o;
        return '<option value="' + esc(id) + '" ' + (String(cur) === String(id) ? 'selected' : '') + '>' + esc(name) + '</option>';
      }).join('') + '</select>';
  }
  function pillNum(where, i, key, w, suf, raw) {
    const eff = getEff(where, i);
    const p = (eff && eff.params) || {};
    const rawKey = raw ? key : (key + '_base');
    const fallback = raw ? key : (key + '_base');
    const v = (p[rawKey] !== undefined && p[rawKey] !== '')
            ? p[rawKey]
            : ((p[fallback] !== undefined && p[fallback] !== '') ? p[fallback] : ((p[key] !== undefined && p[key] !== '') ? p[key] : 0));
    return '<span class="sb-pill sb-num"><input type="number" value="' + esc(v) + '" style="width:' + w + 'px" ' +
      'onchange="SkillBlocks.setNum(' + wArg(where) + ',' + i + ',\'' + esc(key) + '\', this.value' + (raw ? ',true' : '') + ')" title="' + esc(key) + '">' +
      (suf ? '<span>' + esc(suf) + '</span>' : '') + '</span>';
  }
  function pillTarget(where, i) {
    const eff = getEff(where, i);
    const cur = (eff && eff.params && (eff.params.target === 'target' || eff.params.target === 'enemy')) ? 'target' : 'self';
    return '<span class="sb-pill">' + sellOptions([{ id: 'self', name: '自身' }, { id: 'target', name: '目标' }], cur,
      'SkillBlocks.setTarget(' + wArg(where) + ',' + i + ', this.value)', 58) + '</span>';
  }
  function pillStatus(where, i) {
    const eff = getEff(where, i);
    const sid = (eff && eff.params && eff.params.status_id) || '';
    const opts = [{ id: '', name: '-状态-' }].concat(statusOptions().map((s) => ({ id: s.id, name: s.name })));
    return '<span class="sb-pill sb-status">' +
      sellOptions(opts, sid, 'SkillBlocks.setStatusId(' + wArg(where) + ',' + i + ', this.value)', 96) + '</span>';
  }
  function pillTrait(where, i) {
    const eff = getEff(where, i);
    const cur = (eff && eff.params && eff.params.trait) || '';
    const src = [];
    (window.unitDatabase || []).forEach((u) => (u.traits || []).forEach((t) => { if (t && !src.includes(t)) src.push(t); }));
    if (cur && !src.includes(cur)) src.unshift(cur);
    const opts = [{ id: '', name: '-标签-' }].concat(src.map((t) => ({ id: t, name: t })));
    return '<span class="sb-pill">' + sellOptions(opts, cur, 'SkillBlocks.setParam(' + wArg(where) + ',' + i + ',\'trait\', this.value)', 84) + '</span>';
  }
  // ★ #34 动态数值药丸: fixed → 数字框; expression → 公式文本框。
  //   防坑: 原 pillNum+setNum 会把 expression 模式静默改写成 fixed(公式丢失) —— 种子规则
  //   (拼点胜利 10+(n-1)*2 等)全是表达式, 必须用本药丸保护 value_mode。
  function pillDyn(where, i, key, w, suf) {
    const eff = getEff(where, i);
    const p = (eff && eff.params) || {};
    if (p[key + '_mode'] === 'expression' || (p[key + '_formula'] !== undefined && p[key + '_base'] === undefined)) {
      const f = p[key + '_formula'] || '';
      return '<span class="sb-pill sb-num"><input type="text" value="' + esc(f) + '" style="width:' + ((w || 48) + 70) + 'px" ' +
        'onchange="SkillBlocks.setFormula(' + wArg(where) + ',' + i + ',\'' + esc(key) + '\', this.value)" title="' + esc(key) + '_formula (表达式, 变量: self/target/context/clash_count)">' +
        (suf ? '<span>' + esc(suf) + '</span>' : '') + '</span>';
    }
    return pillNum(where, i, key, w, suf);
  }
  // ★ #34 理智变动来源下拉 (lose_sp/heal_sp 的 params.kind; SP_KIND_OPTIONS 同 adjustSP 口径)
  function pillSpKind(where, i) {
    if (typeof SP_KIND_OPTIONS === 'undefined') return '';
    const eff = getEff(where, i);
    const cur = (eff && eff.params && eff.params.kind) || '';
    const opts = [{ id: '', name: '(不标来源)' }].concat(Object.keys(SP_KIND_OPTIONS).map((x) => ({ id: x, name: SP_KIND_OPTIONS[x] })));
    return '<span class="sb-txt iu2-op-55">(来源)</span>' + sellOptions(opts, cur, 'SkillBlocks.setParam(' + wArg(where) + ',' + i + ',\'kind\', this.value)', 100);
  }

  function renderSlot(slot, where, i) {
    if (slot.t === 'txt') return '<span class="sb-txt">' + esc(slot.s) + '</span>';
    if (slot.t === 'target') return pillTarget(where, i);
    if (slot.t === 'num') return pillNum(where, i, slot.key, slot.w, slot.suf, slot.raw);
    if (slot.t === 'dyn') return pillDyn(where, i, slot.key, slot.w, slot.suf);
    if (slot.t === 'spkind') return pillSpKind(where, i);
    if (slot.t === 'status') return pillStatus(where, i);
    if (slot.t === 'trait') return pillTrait(where, i);
    return '';
  }

  // 通用兜底：无模板的动作 → 按注册表逐参数渲染（下拉/数字）
  function renderGeneric(where, i, eff) {
    const def = (typeof EFFECTS !== 'undefined') ? EFFECTS[eff.action] : null;
    if (!def || !def.inputs || !def.inputs.length) return '<span class="sb-pill"><b>' + esc(def ? def.name : eff.action) + '</b></span>';
    let out = '';
    def.inputs.forEach((ipt) => {
      const k = ipt.k, p = eff.params || {};
      const upd = 'SkillBlocks.setParam(' + wArg(where) + ',' + i + ',\'' + esc(k) + '\', this.value)';
      if (ipt.type === 'dynamic') {
        // ★ #34: dynamic → 动态药丸 (expression 公式不再被数字框覆盖)
        out += pillDyn(where, i, k, 48, ipt.label ? '(' + esc(ipt.label) + ')' : '');
      } else if (ipt.type === 'select_sp_kind' && typeof SP_KIND_OPTIONS !== 'undefined') {
        out += sellOptions(Object.keys(SP_KIND_OPTIONS).map((x) => ({ id: x, name: SP_KIND_OPTIONS[x] })), p[k] || '', upd, 96);
      } else if (ipt.type === 'select_sp_op') {
        out += sellOptions([{ id: 'zero', name: '归零(无效化)' }, { id: 'percent', name: '绝对值减少(%)' }, { id: 'abs_add', name: '绝对值增减' }], p[k] || 'abs_add', upd, 110);
      } else if (ipt.type === 'select_status') {
        out += sellOptions([{ id: '', name: '-状态-' }].concat(statusOptions().map((s) => ({ id: s.id, name: s.name }))),
          p[k], 'SkillBlocks.setParam(' + wArg(where) + ',' + i + ',\'' + esc(k) + '\', this.value)', 88);
      } else if (ipt.type === 'select_target') {
        out += sellOptions([{ id: 'self', name: '自身' }, { id: 'target', name: '目标' }], p[k] || 'self', upd, 58);
      } else if (ipt.type === 'select_sin' && typeof SIN_TYPES !== 'undefined') {
        out += sellOptions(Object.keys(SIN_TYPES).map((x) => ({ id: x, name: SIN_TYPES[x] })), p[k], upd, 84);
      } else if (ipt.type === 'select_dmg_type' && typeof DMG_TYPE_OPTIONS !== 'undefined') {
        out += sellOptions(Object.keys(DMG_TYPE_OPTIONS).map((x) => ({ id: x, name: DMG_TYPE_OPTIONS[x] })), p[k], upd, 84);
      } else if (ipt.type === 'select_skill') {
        const cur = p[k] || '';
        out += '<span class="sb-pill"><input class="iu2-w-110px" list="sb_skl_' + where + '_' + i + '_' + esc(k) + '" value="' + esc(cur) + '" onchange="' + upd + '">' +
          '<datalist id="sb_skl_' + where + '_' + i + '_' + esc(k) + '">' + skillOptions().map((n) => '<option value="' + esc(n) + '"></option>').join('') + '</datalist></span>';
      } else if (ipt.type === 'number') {
        out += pillNum(where, i, k, 44, ipt.label ? '(' + esc(ipt.label) + ')' : '');
      } else if (ipt.type === 'select_flag' && typeof UNIT_FLAG_OPTIONS !== 'undefined') {
        // ★ 2026-10-15 (任务#12): 单位标记下拉 (原先落最后一条分支 → 只渲染成一串**死文字**, 改不了)
        out += sellOptions(Object.keys(UNIT_FLAG_OPTIONS).map((x) => ({ id: x, name: UNIT_FLAG_OPTIONS[x] })), p[k] || '', upd, 110);
      } else if (ipt.type === 'select_resource' && typeof SIN_TYPES !== 'undefined') {
        // E.G.O/罪孽资源 = 七宗罪 (与 editor_system 的 select_resource 口径一致)
        out += sellOptions(Object.keys(SIN_TYPES).map((x) => ({ id: x, name: SIN_TYPES[x] })), p[k] || '', upd, 90);
      } else if (ipt.type === 'select_trait') {
        out += sellOptions(traitList().map((t) => ({ id: t, name: t })), p[k] || '', upd, 110);
      } else if (ipt.type === 'select_tremor_variant') {
        const tv = (typeof getTremorVariantOptions === 'function') ? getTremorVariantOptions() : {};
        out += sellOptions(Object.keys(tv).map((x) => ({ id: x, name: tv[x] })), p[k] || '', upd, 110);
      } else if (ipt.type === 'select_status_multi') {
        const picked = String(p[k] || '').split(',').map((s) => s.trim()).filter(Boolean);
        const multiUpd = 'SkillBlocks.setParam(' + wArg(where) + ',' + i + ',\'' + esc(k) + '\', Array.from(this.selectedOptions).map(function(o){return o.value}).join(\',\'))';
        out += '<select class="iu2-w-150px--fs-07rem" multiple size="4" onchange="' + multiUpd + '">' +
          statusOptions().map((s) => '<option value="' + esc(s.id) + '"' + (picked.indexOf(s.id) >= 0 ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') +
          '</select>';
      } else {
        out += '<span class="sb-txt iu2-op-6">' + esc(ipt.label || k) + '</span>';
      }
    });
    return out;
  }

  // ============ 条件编辑（下拉化，Wiki 语序） ============
  const COND_TYPES = [
    { id: 'none', name: '无条件' },
    { id: 'status_count', name: '状态·主轴数值' },
    { id: 'status_raw_count', name: '状态·实际层数（Count）' },
    { id: 'status_potency', name: '状态·强度' },
    { id: 'status_sum', name: '强度求和(自+敌)' },
    { id: 'status_count_sum', name: '层数求和(自+敌)' },
    { id: 'status_diff', name: '强度差(自-敌)' },
    { id: 'status_count_diff', name: '层数差(自-敌)' },
    { id: 'stat', name: '属性/资源' },
    { id: 'trait', name: '单位标签' },
    { id: 'has_tag', name: '单位标签(包含匹配)' },
    { id: 'sin_resource', name: '罪孽资源持有量' },
    { id: 'coin_ammo_used', name: '本硬币消耗过弹药' },
    { id: 'ammo_used', name: '本硬币消耗了弹药' },
    { id: 'coin_is_last', name: '本硬币是最后一枚' },
    { id: 'coin_is_first', name: '本硬币是首枚' },
    { id: 'rupture_dealt', name: '本硬币造成破裂伤害' },
    { id: 'skill_uses_ammo', name: '本技能消耗弹药' },
    { id: 'skill_uses_minus_coin', name: '本技能为减算硬币' },
    { id: 'ammo_is_last', name: '消耗最后的弹药' },
    { id: 'skill_type', name: '正在结算的技能类型' },
    { id: 'skill_name', name: '正在结算的技能(按名)' },
    { id: 'gained_status', name: '本次获得的状态' },
    { id: 'consumed_amount', name: '本次消耗的状态量' },
    { id: 'sp_change_kind', name: '本次理智变动来源' },
    { id: 'level_compare', name: '等级比较 (不低于对方)' },
    { id: 'all', name: '且 (全部满足)' },
    { id: 'any', name: '或 (任一满足)' }
  ];

  function renderCondPart(cond, where, i, path, depth) {
    // path: 'c' 本体 或 'c.j' 第 j 个子条件
    const upd = (k) => 'SkillBlocks.setCond(' + wArg(where) + ',' + i + ',\'' + path + '\',\'' + k + '\', this.value)';
    const type = (cond && cond.type) || 'none';
    let h = '<div class="sb-condpart"' + (depth ? ' style="margin-left:' + (depth * 14) + 'px"' : '') + '>';
    h += '<span class="sb-if">若</span>' +
      sellOptions(COND_TYPES, type, upd('type'), 118);
    const needTgt = ['status_count', 'status_raw_count', 'status_potency', 'stat', 'trait', 'has_tag'].includes(type);
    const needSt = ['status_count', 'status_raw_count', 'status_potency', 'status_sum', 'status_count_sum', 'status_diff', 'status_count_diff', 'gained_status', 'consumed_amount'].includes(type);
    const dual = ['status_sum', 'status_count_sum', 'status_diff', 'status_count_diff'].includes(type);
    const boolish = ['ammo_used', 'coin_is_last', 'coin_is_first', 'rupture_dealt', 'skill_uses_ammo', 'skill_uses_minus_coin', 'ammo_is_last', 'coin_ammo_used'].includes(type);
    if (needTgt) {
      h += sellOptions([{ id: 'self', name: '自身' }, { id: 'target', name: '目标' }], (cond && cond.target) || 'self', upd('target'), 58);
    }
    if (type === 'stat') {
      const stats = [{ id: 'hp_percent', name: '体力百分比' }, { id: 'sp', name: '理智值' }, { id: 'speed', name: '速度值' }, { id: 'speed_diff', name: '速度差(自-敌)' }, { id: 'res_count', name: '资源层数' }, { id: 'res_potency', name: '资源强度' }];
      h += sellOptions(stats, (cond && cond.stat) || 'sp', upd('stat'), 100);
    }
    if (type === 'trait') {
      const src = traitList();
      const cur = (cond && cond.trait) || '';
      if (cur && !src.includes(cur)) src.unshift(cur);
      h += sellOptions([{ id: '', name: '-标签-' }].concat(src.map((t) => ({ id: t, name: t }))), cur, upd('trait'), 90);
    }
    if (type === 'has_tag') {
      // ★ 2026-10-15 (任务#12): 引擎 case 'has_tag' —— subject.traits **包含** cond.tag (子串匹配)。
      //   与 'trait'(精确相等) 的区别只在匹配方式; 目标是"自身/目标" (见上方 needTgt)。
      const src = traitList();
      const cur = (cond && cond.tag) || '';
      if (cur && !src.includes(cur)) src.unshift(cur);
      h += sellOptions([{ id: '', name: '-标签-' }].concat(src.map((t) => ({ id: t, name: t }))), cur, upd('tag'), 90);
    }
    if (type === 'sin_resource') {
      // ★ 2026-10-15 (任务#12): 引擎 case 'sin_resource' —— 罪孽资源持有量 (battleGlobals.sinResources[resource_id])。
      h += (typeof SIN_TYPES !== 'undefined')
        ? sellOptions([{ id: '', name: '-罪孽-' }].concat(Object.keys(SIN_TYPES).map((k) => ({ id: k, name: SIN_TYPES[k] }))), (cond && cond.resource_id) || '', upd('resource_id'), 90)
        : '';
    }
    if (type === 'skill_type') {
      h += sellOptions([{ id: 'attack', name: '基础攻击技能' }, { id: 'guard', name: '守备技能' }, { id: 'counter', name: '反击技能' }, { id: 'evade', name: '闪避技能' }, { id: 'ego', name: 'E.G.O技能' }], (cond && cond.skill_type) || 'attack', upd('skill_type'), 110);
    }
    if (type === 'skill_name') {
      const cur = (cond && cond.skill_name) || '';
      h += '<span class="sb-pill"><input class="iu2-w-120px" list="sb_csk_' + where + '_' + i + '" value="' + esc(cur) + '" onchange="' + upd('skill_name') + '">' +
        '<datalist id="sb_csk_' + where + '_' + i + '">' + skillOptions().map((n) => '<option value="' + esc(n) + '"></option>').join('') + '</datalist></span>';
    }
    if (needSt) {
      const opts = [{ id: '', name: '-状态-' }].concat(statusOptions().map((s) => ({ id: s.id, name: s.name })));
      h += (dual ? '<span class="sb-txt">自身</span>' : '') +
        sellOptions(opts, (cond && cond.status_id) || '', upd('status_id'), 84);
      if (dual) {
        h += '<span class="sb-txt">目标</span>' + sellOptions(opts, (cond && cond.status_id_b) || '', upd('status_id_b'), 84);
      }
    }
    if (type === 'none') {
      h += '<span class="sb-txt iu2-op-55">(始终执行)</span>';
    } else if (boolish) {
      h += '<span class="sb-txt iu2-op-55">(是/否判定)</span>' +
        sellOptions([{ id: '==', name: '=' }], (cond && cond.op) || '==', upd('op'), 40) +
        pillCondNum(where, i, path, 44);
    } else if (type === 'sp_change_kind') {
      // ★ #34: 本次理智变动来源 (on_sp_gain/on_sp_loss 的 context.kind)
      const kopts = (typeof SP_KIND_OPTIONS !== 'undefined')
        ? Object.keys(SP_KIND_OPTIONS).map((x) => ({ id: x, name: SP_KIND_OPTIONS[x] })) : [];
      h += sellOptions(kopts, (cond && cond.kind) || 'hit', upd('kind'), 108) +
        '<span class="sb-txt iu2-op-55">(来源时生效)</span>';
    } else if (type === 'level_compare') {
      // ★ 2026-09-29 用户裁决: 等级比较**全下拉** —— 自由文本框不参与逻辑判定。
      //   {type:'level_compare', side:'target', op:'>='} → 「[side] 的等级 ≥ 另一方」
      //   (引擎兼容保留 formula 条件, 但编辑器不再暴露自由文本入口)
      h += sellOptions([{ id: 'target', name: '目标' }, { id: 'self', name: '自身' }], (cond && cond.side) || 'target', upd('side'), 58) +
        '<span class="sb-txt">的等级</span>' +
        sellOptions([{ id: '>=', name: '不低于' }, { id: '<=', name: '不高于' }, { id: '>', name: '高于' }, { id: '<', name: '低于' }, { id: '==', name: '等于' }], (cond && cond.op) || '>=', upd('op'), 66) +
        '<span class="sb-txt iu2-op-55">另一方 (自身/目标互为对照)</span>';
    } else {
      if (typeof CONDITION_OPS !== 'undefined') {
        h += sellOptions(Object.keys(CONDITION_OPS).map((k) => ({ id: k, name: CONDITION_OPS[k] })), (cond && cond.op) || '>=', upd('op'), 44);
      }
      h += pillCondNum(where, i, path, 44);
    }
    if (path !== 'c') {
      h += ' <button class="sb-del" onclick="SkillBlocks.delCond(' + wArg(where) + ',' + i + ',\'' + path + '\')">✕</button>';
    }
    h += '</div>';
    if (type === 'all' || type === 'any') {
      (cond.conds || []).forEach((sub, j) => {
        h += renderCondPart(sub, where, i, path + '.' + j, depth + 1);
      });
      h += '<button class="sb-addsub" onclick="SkillBlocks.addCondSub(' + wArg(where) + ',' + i + ',\'' + path + '\')">＋ 子条件</button>';
    }
    return h;
  }
  function pillCondNum(where, i, path, w) {
    const cond = getOrMakeCond(where, i, path, false);
    const v = cond && cond.value !== undefined ? cond.value : 1;
    return '<span class="sb-pill sb-num"><input type="number" value="' + esc(v) + '" style="width:' + w + 'px" ' +
      'onchange="SkillBlocks.setCond(' + wArg(where) + ',' + i + ',\'' + path + '\',\'value\', this.value)"></span>';
  }

  // ============ 效果块渲染 ============
  function renderBlock(eff, idx, where) {
    const trgSel = sellOptions(
      Object.keys(typeof TRIGGERS !== 'undefined' ? TRIGGERS : {}).map((k) => ({ id: k, name: TRIGGERS[k] })),
      eff.trigger || 'on_use',
      'SkillBlocks.setTrigger(' + wArg(where) + ',' + idx + ', this.value)', 110);
    const actSel = sellOptions(
      Object.keys(typeof EFFECTS !== 'undefined' ? EFFECTS : {}).map((k) => ({ id: k, name: EFFECTS[k].name })),
      eff.action || 'mod_coin_power',
      'SkillBlocks.setAction(' + wArg(where) + ',' + idx + ', this.value)', 130);
    const tpl = T[eff.action];
    const body = tpl
      ? tpl.map((slot) => renderSlot(slot, where, idx)).join(' ')
      : renderGeneric(where, idx, eff);
    const cond = eff.condition && eff.condition.type && eff.condition.type !== 'none'
      ? '<div class="sb-cond">' + renderCondPart(eff.condition, where, idx, 'c', 0) + '</div>'
      : '<button class="sb-addcond" onclick="SkillBlocks.startCond(' + wArg(where) + ',' + idx + ')">＋ 若(条件)</button>';
    return '<div class="sb-block">' +
      '<div class="sb-row">' + trgSel + actSel + body +
      ' <button class="sb-del" title="移除" onclick="SkillBlocks.delEffect(' + wArg(where) + ',' + idx + ')">✕</button></div>' +
      cond + '</div>';
  }

  // ============ 目标定位（P7: 通道泛化） ============
  //  原来的写法是 "_target(技能) + _spUnit(理智规则)" 两个布尔式开关，每加一类编辑对象就要再加一个
  //  布尔量，且保存时到处硬编码 window.saveData()。现在统一成一条 channel:
  //    { kind: 'skill'  | 'sp'     | 'status' | 'panic',
  //      index: <对应数组下标> }
  //  规则:
  //    · channel 为空 → **回落技能模式**（verify-block-mode §⑦ 依赖：无通道时仍读 editingTarget 渲染 #blocks-host）
  //    · 保存一律走 saveChannel()：skill/sp → saveData()，status → saveStatusData()，panic → savePanicData()
  //  兼容: _target / _spUnit 保留（旧调用点 renderSpRules 与外部探针仍直接读它们）。
  let _target = null;
  let _spUnit = null;       // 理智值规则通道的载体（单位对象）
  let _statusObj = null;    // 状态通道的载体（customStatusDatabase 里的定义对象）
  let _channel = null;      // {kind, index}
  function target() { return _target; }
  function channel() { return _channel ? JSON.parse(JSON.stringify(_channel)) : null; }
  function channelKind() {
    if (_channel && _channel.kind) return _channel.kind;
    if (_spUnit) return 'sp';           // 旧路径兼容
    return 'skill';
  }
  // onclick 参数加引号: 数字通道(-1/0/1)直接写，字符串通道('sp'/'status')必须带引号，
  // 否则会生成 SkillBlocks.setTrigger(sp,0,...) —— 浏览器里点一下就是 ReferenceError。
  function wArg(w) { return typeof w === 'number' ? String(w) : ("'" + String(w) + "'"); }
  // 统一保存入口（P7 核心）——通道决定落哪个存储键
  function saveChannel() {
    const kind = channelKind();
    if (kind === 'status') {
      if (window.saveStatusData) window.saveStatusData();
      if (window.refreshStatusTypes) window.refreshStatusTypes();
      return;
    }
    if (kind === 'panic') {
      if (window.savePanicData) window.savePanicData();
      return;
    }
    window.saveData();                 // skill / sp：都落在单位库
  }
  function refreshTarget() {
    try { _target = JSON.parse((typeof localStorage !== 'undefined') ? (localStorage.getItem('editingTarget') || 'null') : 'null'); }
    catch (e) { _target = null; }
    return _target;
  }
  function getSkill() {
    const t = target();
    if (!t || !window.unitDatabase) return null;
    const u = window.unitDatabase[t.unitIndex];
    return u && (u.skills || [])[t.skillIndex] || null;
  }
  function getEffArr(where) {
    const kind = channelKind();
    // ★ #34: sp → 单位的理智值规则数组 (editor.html 单位面板的 #sp-rules-host)
    if (kind === 'sp' || where === 'sp') {
      if (!_spUnit) return null;
      return (_spUnit.spRules || (_spUnit.spRules = []));
    }
    // ★ P7: status → 状态定义的 events 数组 (与技能效果同形: trigger/action/params/condition)
    if (kind === 'status') {
      if (!_statusObj) return null;
      return (_statusObj.events || (_statusObj.events = []));
    }
    // ★ P8 预留: panic → 恐慌效果（尚未接入，此处显式返回 null 而不是误写技能效果）
    if (kind === 'panic') return null;
    const sk = getSkill();
    if (!sk) return null;
    return Number(where) === -1 ? (sk.effects || (sk.effects = [])) : ((sk.coins[where] || {}).effects || ((sk.coins[where] = sk.coins[where] || {}).effects = []));
  }
  function getEff(where, i) {
    const arr = getEffArr(where);
    return arr ? arr[i] : null;
  }
  function getOrMakeCond(where, i, path, make) {
    const eff = getEff(where, i);
    if (!eff) return null;
    if (!eff.condition) { if (!make) return null; eff.condition = { type: 'status_count', target: 'self', status_id: '', op: '>=', value: 3 }; }
    let node = eff.condition;
    if (!path || path === 'c') return node;
    const segs = path.split('.').slice(1);
    for (const s of segs) {
      if (!node.conds) node.conds = [];
      node = node.conds[Number(s)];
      if (!node) return null;
    }
    return node;
  }

  // ============ 页面渲染入口 ============
  // ★ #34 单位理智值规则区渲染 (editor.html 单位面板内嵌)
  function renderSpRulesInto() {
    const host = document.getElementById('sp-rules-host');
    if (!host || !_spUnit) return false;
    const arr = _spUnit.spRules || [];
    const blocks = arr.length
      ? arr.map((e, i) => renderBlock(e, i, 'sp')).join('')
      : '<div class="sb-empty">（当前无理智值规则 —— 「＋ 添加规则」新建；标准条件组可随时在此调整）</div>';
    host.innerHTML = blocks +
      ' <button class="sb-addcond" onclick="SkillBlocks.addEffect(\'sp\')">＋ 添加规则</button>' +
      '<div class="sb-empty">◈ 基础理智值条件组（拼点胜负/击杀/友方击杀/友方阵亡）已按 Wiki《理智值》栏位预置，可增删改；规则与技能效果同一套积木语法。</div>';
    return true;
  }
  // ★ P7 状态通道: 自定义状态的逻辑事件 (status.events) 用同一套积木渲染
  function renderStatusInto() {
    const host = document.getElementById('status-blocks-host');
    if (!host || !_statusObj) return false;
    const arr = _statusObj.events || [];
    const blocks = arr.length
      ? arr.map((e, i) => renderBlock(e, i, 'status')).join('')
      : '<div class="sb-empty">（当前无逻辑事件 —— 「＋ 添加事件」新建，句式与技能积木完全一致）</div>';
    host.innerHTML = blocks +
      ' <button class="sb-addcond" onclick="SkillBlocks.addEffect(\'status\')">＋ 添加事件</button>' +
      '<div class="sb-empty">◈ 触发时机 / 条件 / 动作 / 数值与技能积木同构；保存写入状态库（不写单位库），旧表单仍在下方备用。</div>';
    return true;
  }
  function renderAll() {
    const kind = channelKind();
    // ★ #34: 理智值规则编辑模式 —— 单位面板内渲染, 不走技能页 DOM
    if (kind === 'sp') { if (renderSpRulesInto()) return; }
    // ★ P7: 状态逻辑事件编辑模式 —— status_editor 页内渲染
    if (kind === 'status') { if (renderStatusInto()) return; }
    refreshTarget();
    const host = document.getElementById('blocks-host');
    if (!host) return;
    if (!_target) { host.innerHTML = '<div class="sb-empty">未指定编辑目标（请从单位编辑器进入）</div>'; return; }
    const sk = getSkill();
    if (!sk) { host.innerHTML = '<div class="sb-empty">技能不存在（可能已被删除，请从单位编辑器重新进入）</div>'; return; }
    // 技能名 + 头部数字（非逻辑自由填 / 数字用文本框+标签）
    const metaMap = {
      'sb-skill-name': 'name', 'sb-skill-power': 'basePower', 'sb-skill-coinpower': 'coinPower',
      'sb-skill-coincount': 'coinCount', 'sb-skill-ammocost': 'ammoCost'
    };
    Object.keys(metaMap).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = (sk[metaMap[id]] === undefined ? '' : sk[metaMap[id]]);
    });
    const atEl = document.getElementById('sb-skill-ammotype');
    if (atEl) {
      if (typeof AMMO_TYPE_OPTIONS !== 'undefined') {
        atEl.innerHTML = Object.keys(AMMO_TYPE_OPTIONS).map((k) => {
          const sel = (sk.ammoType || '') === k ? ' selected' : '';
          return '<option value="' + k + '"' + sel + '>' + AMMO_TYPE_OPTIONS[k] + '</option>';
        }).join('');
        if (sk.ammoType && !AMMO_TYPE_OPTIONS[sk.ammoType]) atEl.insertAdjacentHTML('afterbegin', '<option value="' + esc(sk.ammoType) + '" selected>' + esc(sk.ammoType) + '</option>');
      }
    }
    const descEl = document.getElementById('wiki-desc');
    if (descEl) descEl.innerHTML = '<div class="sb-desc-title">◈ Wiki 风格描述（自动由下方积木生成）</div>' +
      describeSkill(sk).map((l) => '<div class="sb-desc-line">' + esc(l) + '</div>').join('') || '';
    host.innerHTML = (sk.effects || []).map((e, i) => renderBlock(e, i, -1)).join('') || '<div class="sb-empty">（无技能级效果）</div>';
    const addBtn = document.getElementById('sb-add-eff');
    if (addBtn) addBtn.style.display = '';
    // 硬币区
    const coinsHost = document.getElementById('coins-host');
    if (coinsHost) {
      coinsHost.innerHTML = (sk.coins || []).map((c, ci) => {
        const ammoPill = '<span class="sb-txt">消耗</span>' +
          '<span class="sb-pill sb-num"><input class="iu2-w-40px" type="number" value="' + esc(c.ammoCost || 0) + '" onchange="SkillBlocks.setCoinAmmo(' + ci + ', this.value)" title="硬币级弹药消耗(发)"></span>' +
          '<span class="sb-txt">发[' + esc(ammoName(sk)) + ']</span>';
        const blocks = (c.effects || []).map((e, i) => renderBlock(e, i, ci)).join('') || '<div class="sb-empty">（无硬币效果）</div>';
        return '<div class="sb-coin"><div class="sb-coin-head">硬币' + (ci + 1) + ' / ' + (sk.coinCount || (sk.coins || []).length) + ' · ' + ammoPill +
          ' <button class="sb-addcond" onclick="SkillBlocks.addEffect(' + ci + ')">＋ 硬币效果</button></div>' + blocks + '</div>';
      }).join('');
    }
  }

  // ============ 公开 API（全部显式带索引 —— 修复初版全部写#0的缺陷） ============
  window.SkillBlocks = {
    // —— 句子组装（editor_system 的预览也走这里，保证两页口径一致）
    conditionSentence, effectSentence, effectFullSentence, describeSkill, describeStatus, refreshStatusDesc,
    // —— 技能元数据
    setMeta(k, v) {
      // ★ P7: 技能元数据只属于技能通道 —— 状态/sp 通道下直接忽略，
      //   否则 getSkill() 仍会按 editingTarget 命中某个技能，把改动写进单位库（跨通道污染）。
      if (channelKind() !== 'skill') return;
      const sk = getSkill(); if (!sk) return;
      sk[k] = ['basePower', 'coinPower', 'coinCount', 'ammoCost'].includes(k) ? (Number(v) || 0) : v;
      saveChannel(); renderAll();
    },
    setCoinAmmo(ci, v) {
      if (channelKind() !== 'skill') return;   // ★ P7 同上：硬币弹药只属于技能通道
      const sk = getSkill(); if (!sk || !sk.coins[ci]) return;
      sk.coins[ci].ammoCost = Number(v) || 0;
      saveChannel(); renderAll();
    },
    // —— 效果增删
    addEffect(where) {
      const arr = getEffArr(where); if (!arr) return;
      const cur = arr.length ? arr[arr.length - 1] : null;
      let seed;
      if (cur) seed = JSON.parse(JSON.stringify(cur));
      else if (channelKind() === 'sp') {
        // ★ #34: 理智值规则的新建默认 (拼点胜利+10, 与 Wiki 标准组同款)
        seed = { trigger: 'on_clash_win', action: 'heal_sp', params: { value_base: 10, value_mode: 'fixed', kind: 'clash_win' }, condition: { type: 'none' } };
      } else if (channelKind() === 'status') {
        // ★ P7: 状态逻辑事件的新建默认 (回合结束时对自身施加 1 层, 用户再换成目标状态)
        seed = { trigger: 'turn_end', action: 'gain_status', params: { status_id: '', count_base: 1, count_mode: 'fixed', potency_mode: 'fixed' }, condition: { type: 'none' } };
      } else {
        seed = { trigger: 'on_use', action: 'mod_coin_power', params: { value_base: 1, value_mode: 'fixed' }, condition: { type: 'none' } };
      }
      arr.push(seed);
      saveChannel(); renderAll();
    },
    delEffect(where, i) {
      const arr = getEffArr(where); if (!arr) return;
      arr.splice(i, 1); saveChannel(); renderAll();
    },
    // —— 效果字段
    setTrigger(where, i, v) { const e = getEff(where, i); if (e) { e.trigger = v; saveChannel(); renderAll(); } },
    setAction(where, i, v) {
      const e = getEff(where, i); if (!e) return;
      e.action = v;
      if (!e.params || !Object.keys(e.params).length) e.params = { value_base: 1, value_mode: 'fixed' };
      saveChannel(); renderAll();
    },
    setNum(where, i, key, v, raw) {
      const e = getEff(where, i); if (!e) return;
      e.params = e.params || {};
      if (raw) { e.params[key] = Number(v) || 0; }
      else {
        e.params[key + '_base'] = Number(v) || 0;
        if (!e.params[key + '_mode']) e.params[key + '_mode'] = 'fixed';
      }
      saveChannel(); renderAll();
    },
    setParam(where, i, key, v) {
      const e = getEff(where, i); if (!e) return;
      e.params = e.params || {};
      if (/^\d+$/.test(String(v))) e.params[key] = Number(v); else e.params[key] = v;
      saveChannel(); renderAll();
    },
    setTarget(where, i, v) {
      const e = getEff(where, i); if (!e) return;
      e.params = e.params || {};
      if (v === 'target') e.params.target = 'target'; else delete e.params.target;
      saveChannel(); renderAll();
    },
    setStatusId(where, i, v) {
      const e = getEff(where, i); if (!e) return;
      e.params = e.params || {};
      e.params.status_id = v;
      saveChannel(); renderAll();
    },
    // ★ #34: 表达式数值编辑 (expression 模式专用, 不碰 value_mode)
    setFormula(where, i, key, v) {
      const e = getEff(where, i); if (!e) return;
      e.params = e.params || {};
      e.params[key + '_mode'] = 'expression';
      e.params[key + '_formula'] = String(v || '0');
      saveChannel(); renderAll();
    },
    // ★ #34: 进入「理智值规则」编辑模式 (editor.html 单位面板调用)
    //   顺带做一次幂等种子 (seedSpBaseRules) —— 保证面板里始终能看到 Wiki 标准条件组。
    renderSpRules(unitIdx) {
      // ⚠ 这里**不**按容器存在与否提前返回: sp 与 skill 共用同一个存储键(saveData),
      //   即使页面没有 #sp-rules-host 也不会造成"写错库"；而 verify-sp-rules 依赖
      //   "未渲染也能 addEffect('sp')" 这一行为。
      _spUnit = (window.unitDatabase || [])[unitIdx] || null;
      _statusObj = null;
      _channel = _spUnit ? { kind: 'sp', index: Number(unitIdx) } : null;
      if (_spUnit && typeof window.seedSpBaseRules === 'function') {
        try { if (window.seedSpBaseRules(_spUnit)) window.saveData(); } catch (e) {}
      }
      renderSpRulesInto();
      return _spUnit ? _spUnit.name : null;
    },
    // ★ P7: 进入「状态逻辑事件」积木编辑模式 (status_editor.html 调用)
    //   statusIdx 是 customStatusDatabase 的下标；返回状态 id 便于断言。
    renderStatus(statusIdx) {
      if (!document.getElementById('status-blocks-host')) return null;  // 非状态编辑页 → 不切通道
      _statusObj = (window.customStatusDatabase || [])[statusIdx] || null;
      _spUnit = null;
      _channel = _statusObj ? { kind: 'status', index: Number(statusIdx) } : null;
      if (!_statusObj) return null;
      renderStatusInto();
      return _statusObj.id || null;
    },
    // —— 通道查询/复位（调试与验证用；复位后 renderAll 回到技能模式）
    channel,
    channelKind,
    clearChannel() { _channel = null; _spUnit = null; _statusObj = null; return true; },
    /**
     * ★ 2026-10-18: 合并独立页 skill_editor.html —— 由 editor.html 的技能详情直接指定编辑目标并重绘。
     *   （注意：不要叫 setTarget，那个名字已被"条件的 自身/目标"下拉占用）
     *   清掉可能粘住的 sp / status / panic 通道，否则 renderAll 会继续渲染上一个面板。
     */
    focusSkill(unitIndex, skillIndex) {
      _channel = null; _spUnit = null; _statusObj = null;
      try { localStorage.setItem('editingTarget', JSON.stringify({ unitIndex, skillIndex })); } catch (e) { }
      _target = { unitIndex, skillIndex };
      renderAll();
      return true;
    },
    saveChannel,
    // —— 条件
    startCond(where, i) {
      const e = getEff(where, i); if (!e) return;
      if (!e.condition || !e.condition.type || e.condition.type === 'none') {
        e.condition = { type: 'status_count', target: 'self', status_id: '', op: '>=', value: 3 };
      }
      saveChannel(); renderAll();
    },
    setCond(where, i, path, k, v) {
      const node = getOrMakeCond(where, i, path, true); if (!node) return;
      if (k === 'type') {
        node.type = v;
        if (v === 'none') { const e = getEff(where, i); e.condition = { type: 'none' }; }
        else if ((v === 'all' || v === 'any') && !Array.isArray(node.conds)) node.conds = [];
        saveChannel(); renderAll(); return;
      }
      if (k === 'value') node.value = Number(v);
      else node[k] = v;
      saveChannel(); renderAll();
    },
    addCondSub(where, i, path) {
      const node = getOrMakeCond(where, i, path, true); if (!node) return;
      if (!Array.isArray(node.conds)) node.conds = [];
      node.conds.push({ type: 'status_count', target: 'self', status_id: '', op: '==', value: 0 });
      saveChannel(); renderAll();
    },
    delCond(where, i, path) {
      const eff = getEff(where, i); if (!eff || !eff.condition) return;
      const segs = path.split('.');
      if (segs.length === 1) { eff.condition = { type: 'none' }; }
      else {
        let node = eff.condition;
        for (let s = 1; s < segs.length - 1; s++) { node = node.conds[Number(segs[s])]; }
        node.conds.splice(Number(segs[segs.length - 1]), 1);
      }
      saveChannel(); renderAll();
    },
    renderAll,
    TEMPLATES: T
  };

  // ============ 自注入样式（页面无独立 css 文件，与 coin-bar 同策略） ============
  const CSS = '' +
    '.sb-block{background:#1b1b22;border:1px solid #3a3a4a;border-radius:8px;padding:8px;margin:8px 0;}' +
    '.sb-row{display:flex;flex-wrap:wrap;gap:4px;align-items:center;font-size:0.82rem;}' +
    '.sb-txt{color:#d8d8e2;font-size:0.8rem;}' +
    '.sb-pill{display:inline-flex;align-items:center;background:#26262f;border:1px solid #4a4a5a;border-radius:12px;padding:1px 6px;gap:2px;}' +
    '.sb-pill input,.sb-pill select,.sb-row select{background:#17171d;color:#e8e8f0;border:none;border-radius:8px;padding:2px 4px;font-size:0.78rem;}' +
    '.sb-pill input[type=number]{text-align:center;}' +
    '.sb-pill input:focus,.sb-pill select:focus,.sb-row select:focus{outline:1px solid #c9a35c;}' +
    '.sb-pill span{color:#b9a46a;font-size:0.72rem;}' +
    '.sb-del{background:none;border:none;color:#a66;font-size:0.9rem;cursor:pointer;padding:0 4px;}' +
    '.sb-addcond,.sb-addsub{background:#22222c;color:#c9a35c;border:1px dashed #5a4a2a;border-radius:8px;font-size:0.7rem;cursor:pointer;padding:2px 8px;margin:2px;}' +
    '.sb-cond{margin-top:6px;padding:4px 6px;border-left:2px solid #4a4a5a;}' +
    '.sb-condpart{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin:2px 0;}' +
    '.sb-if{color:#e0b45c;font-size:0.78rem;}' +
    '.sb-coin{background:#15151b;border:1px solid #2e2e3a;border-radius:8px;padding:6px;margin:10px 0;}' +
    '.sb-coin-head{display:flex;flex-wrap:wrap;gap:4px;align-items:center;color:#9a9ab0;font-size:0.78rem;margin-bottom:4px;}' +
    '.sb-empty{color:#777;font-size:0.78rem;padding:8px;}' +
    '.sb-desc{background:#141419;border:1px solid #3a3a4a;border-radius:8px;padding:8px 10px;margin:8px 0;line-height:1.55;}' +
    '.sb-desc-title{color:#c9a35c;font-size:0.72rem;letter-spacing:0.06em;margin-bottom:4px;border-bottom:1px dashed #3a3a4a;padding-bottom:4px;}' +
    '.sb-desc-line{color:#d8c9a8;font-size:0.84rem;}';
  if (typeof document !== 'undefined' && !document.getElementById('sb-style')) {
    const st = document.createElement('style');
    st.id = 'sb-style'; st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  // ============ 就绪自举 ============
  if (typeof document !== 'undefined') {
    const boot = () => {
      if (!window.unitDatabase || !window.unitDatabase.length) {
        if (typeof window.loadData === 'function') { try { window.loadData(); } catch (e) {} }
        if (!window.unitDatabase || !window.unitDatabase.length) { setTimeout(boot, 120); return; }
      }
      renderAll();
      refreshStatusDesc();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})();
