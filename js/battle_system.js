/**
 * js/battle_system.js - Ver 99.0 (Async Attack Animation)
 * 攻击阶段可视化慢放，确保护盾/回复等过程可见
 */

const BattleConfig = { CRIT_MULT: 1.2, DMG_PER_STACK: 0.10, MODIFIER_CAP: 1.0, CLASH_WIN_SP: 10, KILL_SP: 10 };

// 可选规则层：原有规则为完整预设；切换只改变结算策略，不改单位、技能、状态数据。
const FULL_BATTLE_RULES = Object.freeze({
    clash: true, hitMode: 'coins', order: 'randomSpeed', manualSpeed: false, multipleActions: false, outfits: true,
    levelScaling: true, physicalResistance: true, affinityResistance: true,
    thresholdStagger: true, moraleCoinBias: true, moraleSystem: true, criticalHits: true, multiTarget: true, affinityResources: true
});
const BATTLE_RULE_PRESETS = Object.freeze({
    full: FULL_BATTLE_RULES,
    sequential: Object.freeze({...FULL_BATTLE_RULES, clash: false, order: 'fixedSpeed'}),
    classic: Object.freeze({...FULL_BATTLE_RULES, clash: false, hitMode: 'single',
        order: 'fixedSpeed', levelScaling: false, affinityResistance: false,
        thresholdStagger: false, moraleCoinBias: false, moraleSystem: false, affinityResources: false}),
    team: Object.freeze({...FULL_BATTLE_RULES, clash: false, hitMode: 'single',
        order: 'allyFirst', levelScaling: false, affinityResistance: false,
        thresholdStagger: false, moraleCoinBias: false, moraleSystem: false, affinityResources: false})
});
let selectedBattleRules = FULL_BATTLE_RULES;
let activeBattleRules = null;
function battleRules() { return activeBattleRules || selectedBattleRules; }
window.getBattleRules = () => ({...battleRules()});
window.getBattleRulePresets = () => BATTLE_RULE_PRESETS; // 保留旧接口供兼容测试使用
window.getDefaultBattleRules = () => ({...FULL_BATTLE_RULES});
let playbackSpeed = 1;
window.setBattlePlaybackSpeed = (value) => { if ([0,0.5,1,2,4].includes(value)) playbackSpeed = value; };
window.isBattleRoundRunning = () => activeBattleRules !== null;
window.setBattleRules = (input) => {
    if (activeBattleRules) return false;
    const next = {...FULL_BATTLE_RULES};
    for (const key of Object.keys(next)) {
        if (typeof next[key] === 'boolean' && typeof input?.[key] === 'boolean') next[key] = input[key];
    }
    if (['coins', 'fixed', 'single'].includes(input?.hitMode)) next.hitMode = input.hitMode;
    if (['randomSpeed', 'fixedSpeed', 'allyFirst', 'enemyFirst'].includes(input?.order)) next.order = input.order;
    // 单段无硬币模式没有碎币对抗；保留闪避、格挡、普通反击等防御路径。
    if (next.hitMode === 'single') next.clash = false;
    if (!next.moraleSystem || next.hitMode !== 'coins') next.moraleCoinBias = false;
    selectedBattleRules = Object.freeze(next);
    return true;
};
function coinMode() { return battleRules().hitMode; }
function clashEnabled() { return battleRules().clash; }
function coinBias(u) { return battleRules().moraleCoinBias ? (u.currentSp || 0) : 0; }
function rollActionSpeed(u) {
    if (battleRules().manualSpeed && Number.isInteger(u._manualSpeed) && u._manualSpeed >= 1 && u._manualSpeed <= 999) { u.currentSpeed = u._manualSpeed; return; }
    if (battleRules().order === 'randomSpeed') return rollSpeed(u);
    u.currentSpeed = Math.max(1, Math.round(((u.speedMin || 2) + (u.speedMax || 5)) / 2));
}
function sortBattleActions(actions) {
    const order = battleRules().order;
    if (order === 'allyFirst' || order === 'enemyFirst') {
        const first = order === 'allyFirst' ? 'ally' : 'enemy';
        return actions.sort((a,b) => Number(b.side === first) - Number(a.side === first));
    }
    return actions.sort((a,b) => b.unit.currentSpeed - a.unit.currentSpeed);
}

// UI-only action declarations. Weak keys avoid changes to unit data, saves and RNG.
let uiRoundActions = new WeakMap();
function actionConfig(u, slot) {
    return slot === 0 ? {skill:u._selectedSkill,target:u._selectedTarget,targetSlot:u._selectedTargetSlot}
        : (u._actionSlots?.[slot-1] || {});
}
window.getBattleActionPlans = function(u, foes = []) {
    const count = battleRules().multipleActions ? window.getUnitActionSlotCount(u) : 1;
    const copy = {...u}; // The rotating skill pool advances on this copy only, once per slot.
    const recorded = uiRoundActions.get(u);
    return Array.from({length:count}, (_,slot) => {
        const config = actionConfig(u,slot);
        const actual = recorded?.[slot];
        const available = isAlive(u) && !u.isStaggered;
        const locked = !!activeBattleRules && !!recorded;
        const skill = locked ? (actual?.uiUsedSkill || actual?.skill || null) : available ? getTeamSkill(copy,config.skill ?? null) : null;
        const target = skill ? (locked && actual.uiTarget ? actual.uiTarget : getUnitTarget(u,foes,locked?actual.target:config.target??null)) : null;
        const state = locked ? (actual?.cancelled ? 'cancelled' : actual?.uiSkipped ? 'skipped' : !actual ? 'idle' : actual?.uiResolved || actual?.finished ? 'done' : 'declared') : 'preview';
        const last = !activeBattleRules && actual ? {skill:actual.uiUsedSkill||actual.skill,target:actual.uiTarget||null,state:actual.cancelled?'cancelled':actual.uiResolved||actual.finished?'done':'skipped'} : null;
        return {slot,skill,target,targetSlot:battleRules().multipleActions?(locked?actual?.targetSlot:config.targetSlot)??null:null,
            autoSkill:config.skill==null,autoTarget:config.target==null,locked,state,last,
            clash:locked?actual?.uiClash||null:null};
    });
};
window.startCombat = async () => {
    if (activeBattleRules) return;
    activeBattleRules = selectedBattleRules;
    uiRoundActions = new WeakMap();
    try {
        if (window.refreshBattleRuleUI) window.refreshBattleRuleUI();
        const allyTeam = window.allyTeam || [];
        const enemyTeam = window.enemyTeam || [];
        if(allyTeam.length === 0 || enemyTeam.length === 0) { log("错误: 双方至少需要一个单位", 'warn'); return; }
        if (window.beginBattleLogRound) window.beginBattleLogRound(); else clearLog();
        if (window.resetCoinBar) window.resetCoinBar();
        
        const previousGlobals = [...allyTeam, ...enemyTeam].some(u => u._combatStartDone) ? (window.battleGlobals || {}) : {};
        window.battleGlobals = { 
            bloodfeast: previousGlobals.bloodfeast || 0,
            totalAmmoConsumed: previousGlobals.totalAmmoConsumed || 0, // ★★★ 累计弹药消耗计数器 ★★★
            allySinResources: { wrath: 0, lust: 0, sloth: 0, gluttony: 0, gloom: 0, pride: 0, envy: 0, ...(previousGlobals.allySinResources || {}) },
            enemySinResources: { wrath: 0, lust: 0, sloth: 0, gluttony: 0, gloom: 0, pride: 0, envy: 0, ...(previousGlobals.enemySinResources || {}) },
            sinResources: null, // legacy compat via getter below
            forEachAlly: function(fn) { (window.allyTeam||[]).forEach(u => { if(isAlive(u)) fn(u); }); },
            forEachEnemy: function(fn) { (window.enemyTeam||[]).forEach(u => { if(isAlive(u)) fn(u); }); },
            getAllyTarget: function(self, target) { return (window.allyTeam||[]).find(u => u !== self && u !== target && isAlive(u)); },
            getActiveSinResources: function(side) { return side === 'ally' ? this.allySinResources : this.enemySinResources; },
        };
        // legacy compat: sinResources = allySinResources
        window.battleGlobals.sinResources = window.battleGlobals.allySinResources;
        
        const allUnits = [...allyTeam, ...enemyTeam];
        // ★★★ 监工修复(09-14·用户实测):
        //   原实现在**每回合**调用 initUnitState() —— 而它同时重置了"**每场战斗**级"的标记:
        //     _reloaded / _autoReloaded / _overheated / _firstGuardUsed / _spHoldUsed / _perBattleCounters
        //   后果(与 Wiki「本场战斗中…」「每场战斗最多N次」直接冲突):
        //     · 插翅虎: 换弹后 _reloaded 被清 → 「首次装备守备技能」每回合都能再触发换弹
        //     · 猛虎标弹耗尽→过热: _overheated 被清 → 每回合重复触发
        //     · 被动「每场战斗最多1次」(如泪锋之剑 -44 锚点) 与所有 per_battle_max 上限 **实际失效**
        //   修法: 每回合只重置**回合级**状态; 每场战斗级状态由 addToTeam → initUnitState 初始化一次。
        allUnits.forEach(u => {
            u.shield = 0;
            u.tempModifiers = {};
            u.thresholdShift = 0;
            u._perSkillCounters = {};
            u._perTurnCounters = {};
            u._chaosImmune = false;
            u.turnStatusDamageTaken = 0;
            if (!u.currentThresholds && typeof initUnitState === 'function') initUnitState(u);   // 兜底: 缺混乱阈值时才补算
        });
        
        allyTeam.forEach(u => { if (!u._combatStartDone) { u._combatStartDone = true; triggerAllEvents('combat_start', u, null); } });
        enemyTeam.forEach(u => { if (!u._combatStartDone) { u._combatStartDone = true; triggerAllEvents('combat_start', u, null); } });

        // Generic aura convention: once per round, before turn-start events, living sources only.
        allUnits.filter(isAlive).forEach(u => triggerAllEvents('aura', u, null));
        allyTeam.forEach(u => processTurnStart(u, null));
        enemyTeam.forEach(u => processTurnStart(u, null));

        allUnits.forEach(u => window.calculateStats(u));
        allUnits.forEach(u => rollActionSpeed(u));
        if(window.updateBattleUI) window.updateBattleUI();

        const activeAllies = allyTeam.filter(u => !checkStaggerSkip(u) && isAlive(u));
        const activeEnemies = enemyTeam.filter(u => !checkStaggerSkip(u) && isAlive(u));
        
        if (activeAllies.length === 0 && activeEnemies.length === 0) { processTurnEndAll(); return; }

        // 获取所有单位行动
        const unitActions = [];
        const multi = battleRules().multipleActions;
        const roundModifiers = new Map(allUnits.map(u=>[u,{...(u.tempModifiers||{})}]));
        for (const [side, team] of [['ally', activeAllies], ['enemy', activeEnemies]]) {
            for (const u of team) {
                const count = multi ? window.getUnitActionSlotCount(u) : 1;
                for (let slot = 0; slot < count; slot++) {
                    const config = actionConfig(u,slot);
                    const skill = getTeamSkill(u, config.skill ?? null);
                    if (!skill) continue;
                    unitActions.push({ unit:u, skill: multi ? JSON.parse(JSON.stringify(skill)) : skill, side, slot,
                        target: config.target ?? null, targetSlot: multi ? config.targetSlot ?? null : null,
                        cancelled:false, finished:false });
                }
            }
        }
        allUnits.forEach(u=>uiRoundActions.set(u,[]));
        unitActions.forEach(a=>{uiRoundActions.get(a.unit)[a.slot]=a;});
        if (window.updateBattleUI) window.updateBattleUI();
        const actionTarget = (a, foes) => getUnitTarget(a.unit, foes, a.target);
        if (unitActions.length === 0) { log("无可用技能", 'warn'); processTurnEndAll(); return; }
        
        sortBattleActions(unitActions);
        
        // ★★★ 监工修复(09-14·用户实测): 拼点去重 ★★★
        //   症状: 默尔索与罗佳双方都用攻击技能且互为指定目标时, 一回合内**拼点了两次**
        //         (A 的行动里拼一次, B 的行动里又拼一次), 两次拼点各自进入伤害阶段
        //         → 两个人都互相造成了伤害 (与"拼点败者不出伤害"的规则不符)。
        //   规则: 一对互相指认的技能在本回合只有**一次**拼点结算; 败者不产生伤害,
        //         故其后续"行动"不再重复裁决 (但 on_use 一类的"使用时"效果仍照常结算)。
        const _clashResolved = new Set();
        // ★★★ 轮 78: 行动循环开始前，统一清空"当前技能/本回合防御技能" ★★★
        //   轮 76 只堵住了"取消使用"这一条路径；但同一类泄漏还有别的入口 ——
        //   任何**被跳过的行动**(混乱/无目标/目标已死/已在拼点中结算)都会让**上一回合**的
        //   `_currentSkill` 残留，而对手的可拼点反击是按"对手技能"去配对的 ⇒ 会把一份
        //   本回合根本不存在的技能拖进拼点。这里在源头清空: 只有真正结算到技能的行动
        //   才重新写入 `_currentSkill`(见下方 line ~188)，因此"没出手的单位"本回合没有技能可被配对。
        allUnits.forEach((u) => { u._currentSkill = null; u._turnDefenseSkill = null; u._declaredSkill = null; u._incomingSlotSkill = null; });
        // ★★★ 轮 93: 「本回合声明使用的技能」——取消判定的**时序**修复 ★★★
        //   轮 76 的 `_cancelledThisTurn` 守卫只在"被取消者**自己行动时**"才置位，
        //   于是存在竞态: A 先行动时去配对手 B 的技能，B 尚未行动 ⇒ 标记还是 false
        //   ⇒ 仍会把 B「本回合根本不出手」的技能拖进拼点。
        //   实测（轮 93 复检，`_tmp-cancelrace.mjs`）: 默尔索 0 猛虎标弹用「超绝猛虎杀击乱斩」
        //   （cancelCondition 成立 → 日志「超绝猛虎杀击乱斩 取消」），但先手一方仍与它拼点 ——
        //   拼点行 `[Clash] 拼点: 捏碎苹果 vs 超绝猛虎杀击乱斩` / `… vs 骑士的护佑 [加护]`，
        //   且**进攻方挨打**（魔女掉 19/13、罗佳掉 53、默尔索掉 0）。
        //   修法: 循环前置记下"本回合声明的技能"，配对时**同时**判 `_cancelledThisTurn`
        //   与该技能自身的 `cancelCondition`（决定论、无副作用），二者任一命中即视为"无技能可配对"。
        //   —— 这同时覆盖"取消者尚未行动"与"取消者已行动"两种情况，不需要预扫描。
        unitActions.forEach(a => { if (a.slot === 0) a.unit._declaredSkill = a.skill; });
        const canRespond = (a) => a && !a.cancelled && !a.unit.isStaggered && isAlive(a.unit) &&
            !_clashResolved.has(a) &&
            !(a.skill.cancelCondition && window.checkCondition(a.skill.cancelCondition, 0, 0, a.unit, null));
        const chooseResponse = (target, source, sourceTeam) => {
            const candidates = unitActions.filter(a => a.unit === target && canRespond(a) &&
                (!multi || !a.finished || ['guard','evade','counter'].includes(a.skill.type)) &&
                (!multi || !Number.isInteger(source.targetSlot) || a.slot === source.targetSlot));
            const mutual = a => (a.target == null ? actionTarget(a, sourceTeam) === source.unit : sourceTeam[a.target] === source.unit) &&
                (!multi || !Number.isInteger(a.targetSlot) || a.targetSlot === source.slot);
            return candidates.find(mutual) || candidates[0] || null;
        };
        const prepareAction = (action, primaryTarget) => {
            if (action.prepared) return !action.cancelled;
            if (multi) action.unit.tempModifiers = {...(roundModifiers.get(action.unit)||{})};
            // ★★★ 重置每技能计数器 + 最终攻击容量附加 ★★★
            action.unit._coinBarCoins = [];   // 硬币条可视化: 本次行动的硬币记录
            action.unit._perSkillCounters = {};
            action.unit._finalAttackWeight = 0;   // 攻击容量加成只作用于"本次行动", 用完即弃
            
            // ★★★ 技能替换: 若满足条件则替换技能 (可设每回合上限) ★★★
            if (action.skill.replaceSkill && window.checkCondition(action.skill.replaceCondition||{},0,0,action.unit,primaryTarget)) {
                const cap = Number(action.skill.replacePerTurnMax) || 0;
                const cntKey = 'replace_' + (action.skill.name || '');
                const used = (action.unit._perTurnCounters && action.unit._perTurnCounters[cntKey]) || 0;
                if (cap > 0 && used >= cap) {
                    // 已达每回合上限, 保持原技能
                } else {
                    const altName = action.skill.replaceSkill;
                    const alt = action.unit.skills.find(s => s.name === altName);
                    if (alt) {
                        if (!action.unit._perTurnCounters) action.unit._perTurnCounters = {};
                        action.unit._perTurnCounters[cntKey] = used + 1;
                        log(`${action.unit.displayName||action.unit.name}: ${action.skill.displayName||action.skill.name} → ${altName}`, 'info');
                        action.skill = multi ? JSON.parse(JSON.stringify(alt)) : alt;
                    }
                }
            }
            // ★★★ 技能取消检查 ★★★
            //   ★ 09-14 实测轮·三十九(目标轮 74) 修复: 取消后必须**摘掉 _currentSkill**。
            //     实测证据(默尔索 0 猛虎标弹用「超绝猛虎杀击乱斩」, 见 verify-ammo-capacity F 用例):
            //       日志同时出现「超绝猛虎杀击乱斩 取消」与 5 条伤害行 → 本行动确实被 continue 跳过了,
            //       但**对手(罗佳)的可拼点反击**仍拿 `_currentSkill`(滞后的超绝)来拼点,
            //       让"已取消"的技能赢了 2 次拼点并打出 12 伤害 + 震颤引爆(合计 ≈122 HP)。
            //     规则: 「取消使用」= 本回合不参与任何拼点, 也就不能作为反击的对手技能。
            if (action.skill.cancelCondition && window.checkCondition(action.skill.cancelCondition,0,0,action.unit,primaryTarget)) {
                log(`${action.unit.displayName||action.unit.name}: ${action.skill.displayName||action.skill.name} 取消`, 'warn');
                if (action.unit._currentSkill === action.skill) action.unit._currentSkill = null;
                // ★ 必须**无条件**清空: 取消意味着"本回合不出手"。若只在自己相等时清,
                //   上回合残留的 `_currentSkill`(如预热回合的快刀乱麻)仍会被对手的可拼点反击拿去拼点
                //   —— 实测那样仍会对目标打出 48 伤害, 属"取消不彻底"。
                action.unit._currentSkill = null;
                if (!multi) action.unit._cancelledThisTurn = true;   // ★ 轮 76: 声明表层面也摘除(见 getTeamSkill 配对处)
                action.cancelled = true;
                return false;
            }
            // ★★★ 加算/减算 技能组切换 ★★★
            //   Wiki《罗佳 脑洞公司E.G.O::泪锋之剑》人格相关信息第 2 条原文:
            //     「**回合开始时**，若该人格带有的是[加护]，则使用**加算**基础技能；
            //       若该人格带有的是[绝望]，则自身模型的表情将变得阴暗并使用**减算**基础技能。」
            //   → 判据是**回合开始时定下的 [加护]/[绝望] 状态**(由被动 1091302 在 turn_start 写入),
            //     而不是"出手那一刻的理智值"。
            //     原实现用 `currentSp >= 0` 实时判定 —— 那样回合中途理智一变就立刻换技能组,
            //     与"回合开始时决定"不符, 也让 [加护]/[绝望] 这两个状态形同虚设
            //     (它们本该是唯一判据, 现在只是被动里加的装饰)。
            //   兜底: 两个状态都不在时 (未装该被动/自定义单位) 仍按理智值判定, 保持向后兼容。
            if (action.skill._spMode && action.skill._spModeGroup) {
                const _hasBless = window.getStatusVal(action.unit, 'blessing') > 0;
                const _hasDespair = window.getStatusVal(action.unit, 'despair') > 0;
                const spOK = (_hasBless || _hasDespair)
                    ? _hasBless                                        // 带[加护] → 加算; 否则(带[绝望]) → 减算
                    : (action.unit.type !== 'ABNO' && action.unit.currentSp >= 0);
                const modeSkills = action.unit.skills.filter(s => s._spModeGroup === action.skill._spModeGroup);
                const target = modeSkills.find(s => s._spMode === (spOK ? 'blessing' : 'despair'));
                if (target && target !== action.skill) action.skill = multi ? JSON.parse(JSON.stringify(target)) : target;
            }
            // ★★★ 首次使用守备技能标记 ★★★
            if ((action.skill.type === 'guard' || action.skill.type === 'counter') && !action.unit._firstGuardUsed) {
                action.unit._firstGuardUsed = true;
            }
            
            resetIndestructibleState(action.skill);
            action.unit._currentSkill = action.skill;
            triggerAllEvents('on_use_before', action.unit, primaryTarget);
            processSkillEffects(action.skill, 'on_use_before', action.unit, primaryTarget);
            
            handleStandardGuard(action.skill, action.unit, primaryTarget);
            if (action.skill.type === 'guard') action.unit._chaosImmune = true;
            // ★★★ 原著: 使用守备技能后, 本回合防御等级被该技能覆盖 ★★★
            if (['guard','evade','counter'].includes(action.skill.type)) action.unit._turnDefenseSkill = action.skill;
            
            // ★★★ 必须在 on_use 之前设置 _currentSkill ★★★
            action.unit._currentSkill = action.skill;
            triggerAllEvents('on_use', action.unit, primaryTarget);
            processSkillEffects(action.skill, 'on_use', action.unit, primaryTarget);
            // ★★★ 按方生成罪孽资源 ★★★
            const sinPool = action.side === 'ally' ? window.battleGlobals.allySinResources : window.battleGlobals.enemySinResources;
            window.generateSinResource(action.skill, sinPool, action.unit);
            
            if (action.skill.type === 'ego') {
                window.consumeSinCost(action.skill, sinPool);
            }
            
            action.prepared = true;
            return true;
        };
        for (const action of unitActions) {
            if (!isAlive(action.unit) || action.unit.isStaggered) { if (!action.uiResolved) action.uiSkipped=true; continue; }
            if (multi && _clashResolved.has(action)) continue;
            
            const enemySide = action.side === 'ally' ? activeEnemies : activeAllies;
            const attackerSideTeam = action.side === 'ally' ? window.allyTeam : window.enemyTeam;
            const targetSideTeam = action.side === 'ally' ? window.enemyTeam : window.allyTeam;
            let primaryTarget = actionTarget(action, targetSideTeam);
            if (!primaryTarget) { if (!action.uiResolved) action.uiSkipped=true; continue; }

            // ★★★ [无差别攻击]: 条件满足时目标不分敌我 (魔女化90层) ★★★
            if (action.skill.indiscriminateCondition &&
                window.checkCondition(action.skill.indiscriminateCondition, 0, 0, action.unit, primaryTarget)) {
                const pool = [...(window.allyTeam || []), ...(window.enemyTeam || [])].filter(u => isAlive(u) && !u.isStaggered);
                if (pool.length > 0) {
                    const pick = pool[Math.floor(Math.random() * pool.length)];
                    log(`[无差别攻击] ${action.unit.displayName||action.unit.name} 的攻击目标被随机化 → ${pick.name}`, 'warn');
                    primaryTarget = pick;
                }
            }

            log(`◆ <strong class="iu2-c-fff">${action.unit.displayName||action.unit.name}</strong>${multi ? " [槽"+(action.slot+1)+"]" : ""} [${action.skill.displayName||action.skill.name}] → ${primaryTarget.displayName||primaryTarget.name}`, action.side==='ally'?'ally':'enemy');
            
            // ★★★ 攻击前再次确认目标存活 ★★★
            if (!isAlive(primaryTarget)) { if (!action.uiResolved) action.uiSkipped=true; continue; }
            if (!action.uiResolved) action.uiTarget=primaryTarget;
            if (!prepareAction(action, primaryTarget)) { window.renderBattleStage?.(); continue; }
            if (!action.uiResolved) action.uiUsedSkill=action.skill;
            window.renderBattleStage?.();
            // ★★★ 拼点去重(见循环上方 _clashResolved 注释): 本单位的技能已在本回合的
            //   那次拼点里裁决过 → 不再重复进入拼点/伤害阶段。
            //   "使用时"类效果上面已经结算过, 因此不会漏掉 Wiki 的 on_use 语义。★★★
            if (_clashResolved.has(action)) {
                log(`${action.unit.displayName||action.unit.name} 本回合的技能已在拼点中结算, 不重复攻击`, 'info');
                if(window.updateBattleUI) window.updateBattleUI();
                continue;
            }
            
            // 获取目标的防御技能 (目标自选技能)
            //   ★ 轮 76 修复: 对手若本回合"取消使用", 它**没有**可参战的技能 —— 原先无条件取
            //     `getTeamSkill(primaryTarget)` 会把那份被取消的技能(超绝猛虎杀击乱斩)当成拼点对手,
            //     实测该"已取消"技能仍能赢拼点并打出 4 枚硬币 104 伤害 + 恢复理智。
            //   ★ 轮 93 修复: 该守卫存在**时序竞态** —— 只有"被取消者**已经行动**"才会置位标记,
            //     先手一方配对时读到的仍是 false。改为统一走 `defSkillOf`（见循环前置块）:
            //     同时判 `_cancelledThisTurn` 与该单位本回合**声明技能**的 `cancelCondition`。
            const response = chooseResponse(primaryTarget, action, attackerSideTeam);
            let defSkill = response?.skill || null;
            const mutual = !!response && (response.target == null
                ? actionTarget(response, attackerSideTeam) === action.unit
                : attackerSideTeam[response.target] === action.unit)
                && (!multi || response.targetSlot == null || response.targetSlot === action.slot);

            // ★★★ 只认技能**类型**: 只有攻击技能 / E.G.O 技能会主动发起拼点。
            //     原写法把 subtype === 'enhanced' 也算作主动方, 导致「强化防御 / 强化反击」
            //     在自己出手时会主动发起拼点 —— 而 Wiki 与作者口径都是:
            //     守备技能**不会主动拼点**, 强化防御只是"被指定为主要攻击目标时自动参战"。★★★
            const isAtk = ['attack','ego'].includes(action.skill.type);
            // 可拼点防御/反击: enhanced guard/counter 也能参与拼点
            const isClashableDef = defSkill && (defSkill.type === 'guard' || defSkill.type === 'counter') && defSkill.subtype === 'enhanced';
            const isDefAtk = defSkill && (['attack','ego'].includes(defSkill.type) || ['enhanced','awakening','corrosion'].includes(defSkill.subtype));

            if (multi) { action.unit._incomingSlotSkill = action.skill; primaryTarget._incomingSlotSkill = defSkill; }
            const mayClash = clashEnabled() && isAtk && mutual && (isDefAtk || isClashableDef) && !primaryTarget.isStaggered;
            // Multi-slot clashes prepare BOTH independent actions once before rolling.
            const responseReady = !mayClash || !multi || prepareAction(response, action.unit);
            if (mayClash && responseReady && isAlive(action.unit) && isAlive(primaryTarget) && !primaryTarget.isStaggered) {
                defSkill = response.skill;
                action.uiClash={unit:response.unit,slot:response.slot};
                response.uiClash={unit:action.unit,slot:action.slot};
                response.uiTarget=action.unit;
                response.uiUsedSkill=defSkill;
                window.renderBattleStage?.();
                await resolveClash(action.skill, action.unit, defSkill, primaryTarget);
                // ★★★ 拼点去重: 双方本回合的技能都已在这次拼点里裁决 → 标记, 后续行动不再重复裁决 ★★★
                _clashResolved.add(action);
                _clashResolved.add(response);
                action.uiResolved=response.uiResolved=true;
            } else {
                // ★★★ 单方面攻击触发器 ★★★
                triggerAllEvents('on_one_sided', action.unit, primaryTarget);
                processSkillEffects(action.skill, 'on_one_sided', action.unit, primaryTarget);
                // ★★★ 恐慌·暗算的"单方面攻击"标记改由 resolveOneSided / resolveAttackVsEvade
                //     按**结算路径**推导 (N06-2 复查修复, 任务#11) —— 此处不再置位。★★★
                await resolveInteraction(action.skill, action.unit, (responseReady && defSkill) || {type:'none'}, primaryTarget);
            }
            
            action.finished = true;
            action.uiResolved=true;
            if(window.updateBattleUI) window.updateBattleUI();
            action.unit._chaosImmune = false; // ★★★ 清除混乱免疫 ★★★

            // ★★★ 群体技能: 攻击容量 > 1 → 对**次要目标**追加结算 (Wiki《攻击容量》pageid 7549) ★★★
            //   原文要点:
            //     · 「技能的1个可被选中的行动槽都代表1个行动槽容量」→ 本模拟器每单位 1 个行动槽,
            //        故"容量 W" = 至多命中 W 个单位;
            //     · 「玩家自行操作技能选中的行动槽将成为主要目标，其余被系统自动选中的行动槽为次要目标」
            //     · 「群体技能在使用时**只会与技能所选中的主要目标**的技能进行拼点」
            //     · 「若次要目标本回合使用了守备技能，则可应对群体技能的攻击」
            //     · 次要目标自动选择顺序: 同一目标/部位其余行动槽 → 被指向技能数少 → 站位与速度从低到高
            //       (本引擎每单位 1 槽、每槽 1 技能 → 实际等价于"速度从低到高, 同速按站位")
            //   ⚠ 次要目标是**独立的一次结算**(各自重新掷硬币), 不是"同一伤害打给多个人"。
            const _capacity = battleRules().multiTarget ? attackCapacityOf(action.unit, action.skill) : 1;
            if (isAtk && _capacity > 1) {
                const _foeTeam = (action.side === 'ally') ? (window.enemyTeam || []) : (window.allyTeam || []);
                const _secondaries = _foeTeam
                    .map((e, idx) => ({ e: e, idx: idx }))
                    .filter((x) => x.e && x.e !== action.unit && x.e !== primaryTarget && isAlive(x.e))
                    .sort((a, b) => {
                        const d = Number(a.e.currentSpeed || 0) - Number(b.e.currentSpeed || 0);
                        return d !== 0 ? d : a.idx - b.idx;
                    })
                    .slice(0, _capacity - 1)
                    .map((x) => x.e);
                for (const sec of _secondaries) {
                    if (!isAlive(sec)) continue;
                    log(`[群体技能] ${action.unit.displayName||action.unit.name} [${action.skill.displayName||action.skill.name}] → 次要目标 ${sec.name}`, 'info');
                    const secSkill = chooseResponse(sec, action, attackerSideTeam)?.skill;
                    // 只有次要目标用**守备技能**时才让它"应对"这次群体攻击; 攻击技能不参与拼点。
                    const secCanRespond = secSkill && ['guard', 'counter', 'evade'].includes(secSkill.type);
                    if (multi) sec._incomingSlotSkill = secSkill || null;
                    await resolveInteraction(action.skill, action.unit, secCanRespond ? secSkill : { type: 'none' }, sec);
                    if (window.updateBattleUI) window.updateBattleUI();
                }
            }
            
            // ★★★ 援护攻击: 攻击后携带者发动追击 ★★★
            const coverAllies = (action.side === 'ally' ? (window.allyTeam||[]) : (window.enemyTeam||[]));
            for (const ca of coverAllies) {
                if (ca !== action.unit && isAlive(ca) && !ca.isStaggered && window.getStatusVal(ca, 'cover_attack') > 0) {
                    const s1 = ca.skills[0];
                    if (s1) {
                        log(`[Clash] ${ca.name} [援护攻击] 追击!`, 'info');
                        await resolveOneSided(s1, ca, primaryTarget, s1.coinCount, 0);
                        if (ca.statuses && ca.statuses.cover_attack) {
                            ca.statuses.cover_attack.count--;
                            if (ca.statuses.cover_attack.count <= 0) ca.statuses.cover_attack.potency = 0;
                        }
                    }
                }
            }
            if (multi) { action.unit.tempModifiers = {...(roundModifiers.get(action.unit)||{})}; if (response && _clashResolved.has(response)) response.unit.tempModifiers = {...(roundModifiers.get(response.unit)||{})}; }
        }

        processTurnEndAll();

    } catch (err) { console.error(err); log(`回合流程异常：${err.message}`, 'warn'); }
    finally { activeBattleRules = null; if (window.refreshBattleRuleUI) window.refreshBattleRuleUI(); if (window.renderTeamPanels) window.renderTeamPanels(); }
};


function processTurnEndAll() {
    log("回合结算", 'turn');
    (window.allyTeam || []).forEach(u => processTurnEnd(u, null));
    (window.enemyTeam || []).forEach(u => processTurnEnd(u, null));
    if(window.updateBattleUI) window.updateBattleUI();
}

// ===============================================
// ★★★ 拼点面板 (边狱巴士风格): 实时显示双方技能/硬币/每轮数值对比 ★★★
// ===============================================
function sideLabelOf(u) { return (u && u.side === 'enemy') ? '敌方' : '我方'; }
window.clashPanelStart = function(u1, s1, u2, s2) {
    const panel = document.getElementById('clash-panel'); if (!panel) return;
    panel.style.display = 'block';
    const an = document.getElementById('clash-atk-name'), dn = document.getElementById('clash-def-name');
    if (an) { an.textContent = `[${sideLabelOf(u1)}] ${u1.displayName||u1.name}`; an.style.color = u1.side === 'enemy' ? 'var(--enemy)' : 'var(--ally)'; }
    if (dn) { dn.textContent = `[${sideLabelOf(u2)}] ${u2.displayName||u2.name}`; dn.style.color = u2.side === 'enemy' ? 'var(--enemy)' : 'var(--ally)'; }
    if (an && dn) {
        const odds = window.estimateClashOdds(s1,u1,s2,u2);
        if (odds) {
            for (const [el,chance] of [[an,odds],[dn,oddsBadge(odds.lose,odds.win,odds.conditional)]]) {
                const badge=document.createElement('span');
                badge.className='clash-chance '+chance.cls;
                badge.textContent=(chance.conditional?'条件胜率 ':'胜率 ')+chance.label;
                badge.title=chance.title;
                el.appendChild(badge);
            }
        }
    }
    const as = document.getElementById('clash-atk-skill'), ds = document.getElementById('clash-def-skill');
    const aIsDef = s1 && ['guard','counter'].includes(s1.type);
    const aLvlTxt = aIsDef ? `防${u1.defenseLevel || 0}` : `攻${u1.offenseLevel || 0}`;
    const dIsDef = s2 && ['guard','counter'].includes(s2.type);
    const dLvlTxt = dIsDef ? `防${u2.defenseLevel || 0}` : `攻${u2.offenseLevel || 0}`;
    // ★★★ 修正(2026-09-15): 减算硬币原先一律显示 "+" —— 与 Wiki「变动值-4」不符, 玩家会误以为写成了加算 ★★★
    //   coinSignOf: 技能硬币是否为减算 (取首枚硬币的 coinType, 缺省为加算)
    const s1sign = coinSignOf(s1), s2sign = coinSignOf(s2);
    if (as) as.textContent = `${s1.displayName||s1.name} · 基础${s1.basePower}${s1sign}硬币${s1.coinPower}×${s1.coinCount}${s1sign === '-' ? ' (减算)' : ''} · ${aLvlTxt}`;
    if (ds) ds.textContent = `${s2.coinCount}×硬币${s2.coinPower}${s2sign}基础${s2.basePower}${s2sign === '-' ? ' (减算)' : ''} · ${dLvlTxt} · ${s2.displayName||s2.name}`;
    const box = document.getElementById('clash-rounds'); if (box) { box.innerHTML = ''; }
    const res = document.getElementById('clash-result'); if (res) { res.className = 'clash-result'; res.textContent = ''; }
    window._clashCoins = { c1: s1.coinCount, c2: s2.coinCount, n1: s1.coinCount, n2: s2.coinCount };
    window._clashPanelCoins();
};
window._clashPanelCoins = function() {
    const w = window._clashCoins; if (!w) return;
    const draw = (cur, total) => Array.from({ length: total }, (_, i) => `<span class="${i < cur ? '' : 'coin-lost'}">●</span>`).join('');
    const a = document.getElementById('clash-atk-coins'), d = document.getElementById('clash-def-coins');
    if (a) a.innerHTML = draw(w.c1, w.n1);
    if (d) d.innerHTML = draw(w.c2, w.n2);
};
window.clashPanelRound = function(no, v1, v2, outcome) {
    const box = document.getElementById('clash-rounds'); if (!box) return;
    const mark = outcome === 'u1' ? '⚔ 左胜' : outcome === 'u2' ? '右胜 ⚔' : '平局';
    const row = document.createElement('div');
    row.className = 'clash-round' + (outcome === 'u1' ? ' winner-atk' : outcome === 'u2' ? ' winner-def' : ' tie');
    row.innerHTML = `<span class="cr-no">第${no}轮</span><span class="cr-val atk-v">${v1}</span><span class="cr-mark">${mark}</span><span class="cr-val def-v">${v2}</span>`;
    box.appendChild(row);
    box.scrollTop = box.scrollHeight;
    window._clashPanelCoins();
};
window.clashPanelCoinLoss = function(side) {
    const w = window._clashCoins; if (!w) return;
    if (side === 'u1') w.c1 = Math.max(0, w.c1 - 1); else w.c2 = Math.max(0, w.c2 - 1);
    window._clashPanelCoins();
};
window.clashPanelEnd = function(text) {
    const res = document.getElementById('clash-result'); if (!res) return;
    res.textContent = text; res.classList.add('show');
};
window.clashPanelHide = function() {
    const p = document.getElementById('clash-panel'); if (p) p.style.display = 'none';
    window._clashCoins = null;
};

async function resolveClash(s1, u1, s2, u2) {
    log(`[Clash] 拼点: ${s1.displayName||s1.name} vs ${s2.displayName||s2.name}`, 'warn');
    // ★★★ #21 词表补齐 T-02: on_clash_start「拼点开始时」★★★
    //   整个拼点一次 (非每轮硬币), 双方各自派发。库表依据: 瓦吉特之眼【先锋】
    //   「拼点开始时，首次拼点目标所有硬币朝向正面的概率减半」。
    triggerAllEvents('on_clash_start', u1, u2);
    triggerAllEvents('on_clash_start', u2, u1);
    window.clashPanelStart(u1, s1, u2, s2);
    const tag1 = sideLabelOf(u1), tag2 = sideLabelOf(u2);
    let c1 = s1.coinCount, c2 = s2.coinCount;
    let clashCnt = 0;
    let winner = null;
    let safetyCounter = 0; 
    let aborted = false;      // 拼点中途因外伤死亡而取消
    let lastR1 = 0, lastR2 = 0;
    // ★ P5: 拼点硬币条 —— 记录双方每轮的硬币（正/反、被摧毁、碎币）。
    //   原先 resolveClash **完全没有**硬币条记录 ⇒ 拼点期间看不到任何硬币。
    const _barGroups = [{ unit: u1.name, coins: [] }, { unit: u2.name, coins: [] }];
    const _coinTypeOf = (sk, idx) => {
        const c = sk && sk.coins && sk.coins[idx];
        return (c && c.isIndestructible) ? 'indestructible'
             : (c && c.severed) ? 'severed'
             : (c && c.coinType === 'minus') ? 'red' : 'normal';
    };

    while (c1 > 0 && c2 > 0 && clashCnt < 99) {
        clashCnt++;
        safetyCounter++;
        if (safetyCounter > 150) { log(`${window.icon('warn')} 拼点循环异常中断`, 'warn'); break; }
        let noDestruction = false;   // ★★★ 本轮失败方硬币未被摧毁 (不可摧毁/截除保留) ★★★

        checkBleed(u1); checkBleed(u2);
        // ★★★ 恐慌·分裂 (Wiki 原文): 「每次拼点使自身失去2点体力」★★★
        for (const _cu of [u1, u2]) {
            const _cfx = window.panicFxOf ? window.panicFxOf(_cu) : null;
            if (_cfx && _cfx.clashHpCost) {
                _cu.currentHp = Math.max(0, _cu.currentHp - _cfx.clashHpCost);
                log(`${_cu.name} [分裂] 拼点失去 ${_cfx.clashHpCost} 点体力`, 'warn');
            }
        }
        // ★★★ 原著: 任一方在拼点结束前死亡 → 直接取消本次拼点, 无胜负 ★★★
        if (!isAlive(u1) || !isAlive(u2)) { aborted = true; log("拼点因外伤中断 (无胜负)", 'warn'); window.clashPanelEnd('◆ 拼点因阵亡中断 · 无胜负 ◆'); break; }

        const idx1 = s1.coinCount - c1;
        const idx2 = s2.coinCount - c2;

        const r1 = rollSkill(s1, u1, u2, c1, isDef(s1), idx1);
        const r2 = rollSkill(s2, u2, u1, c2, isDef(s2), idx2);
        lastR1 = r1.val; lastR2 = r2.val;
        
        const msg = `Clash ${clashCnt}: <span class="iu2-c-8cf">${r1.val}</span> vs <span class="iu2-c-f88">${r2.val}</span>`;
        
        if (r1.val > r2.val) {
            processClashWinEffects(s1, idx1, u1, u2);
            // ★★★ Wiki《理智值》"基础理智值减少条件"仅有一条: 友方单位阵亡。
            //     拼点失败**不掉理智** —— 原实现在每一轮拼点给失败方 -2,
            //     会让镜像对战滚成单方面碾压, 故移除。★★★
            window.clashPanelRound(clashCnt, r1.val, r2.val, 'u1');
            // ★★★ 原著: 不可摧毁硬币不被普通硬币摧毁, 但会被[截除硬币]摧毁 ★★★
            const oppSevered = coinIsSevered(s1, idx1);
            if (checkIndestructible(s2, idx2, u2) && !oppSevered) {
                log(`${msg} -> ${tag1}·${u1.displayName||u1.name} 胜 (U2硬币[不可摧毁]→碎币, 威力固定为1; 伤害阶段仍会打出)`, 'ally');
                markCoinLost(s2, idx2);   // 碎币: 伤害阶段威力固定为1
                c2--;                     // 拼点口径: 该硬币已被"拼掉", 拼点继续推进
                window.clashPanelCoinLoss('u2');
            } else if (coinIsSevered(s2, idx2)) {
                log(`${msg} -> ${tag1}·${u1.displayName||u1.name} 胜 (U2[截除硬币]→碎币, 威力固定为1)`, 'ally');
                markCoinLost(s2, idx2);
                c2--;
                window.clashPanelCoinLoss('u2');
            } else {
                log(`${msg} -> ${tag1}·${u1.displayName||u1.name} 胜 (U2硬币#${idx2+1}被摧毁${oppSevered?' [截除]':''})`, 'ally');
                c2--;
                window.clashPanelCoinLoss('u2');
            }
        } else if (r2.val > r1.val) {
            processClashWinEffects(s2, idx2, u2, u1);
            // ★★★ 同上: 拼点失败不掉理智 (Wiki 减少条件只有"友方单位阵亡") ★★★
            window.clashPanelRound(clashCnt, r1.val, r2.val, 'u2');
            const oppSevered2 = coinIsSevered(s2, idx2);
            if (checkIndestructible(s1, idx1, u1) && !oppSevered2) {
                log(`${msg} -> ${tag2}·${u2.displayName||u2.name} 胜 (U1硬币[不可摧毁]→碎币, 威力固定为1; 伤害阶段仍会打出)`, 'enemy');
                markCoinLost(s1, idx1);
                c1--;
                window.clashPanelCoinLoss('u1');
            } else if (coinIsSevered(s1, idx1)) {
                log(`${msg} -> ${tag2}·${u2.displayName||u2.name} 胜 (U1[截除硬币]→碎币, 威力固定为1)`, 'enemy');
                markCoinLost(s1, idx1);
                c1--;
                window.clashPanelCoinLoss('u1');
            } else {
                log(`${msg} -> ${tag2}·${u2.displayName||u2.name} 胜 (U1硬币#${idx1+1}被摧毁${oppSevered2?' [截除]':''})`, 'enemy');
                c1--;
                window.clashPanelCoinLoss('u1');
            }
        } else {
            // ★★★ 原著: 平局不摧毁硬币、不改变理智, 拼点次数+1 ★★★
            log(`${msg} -> 平局 (不摧毁硬币)`, 'warn');
            window.clashPanelRound(clashCnt, r1.val, r2.val, 'tie');
            if (coinMode() === 'fixed' && !window.getStatusVal(u1, 'paralyze') && !window.getStatusVal(u2, 'paralyze')) {
                log('固定判定平局：结束本次对抗，双方无伤害', 'warn');
                window.clashPanelEnd('◆ 固定判定平局 ◆');
                return;
            }
        }

        // ★★★ 碎币模型 (作者确认定案) ★★★
        //   不可摧毁 / 截除硬币在拼点中被"拼掉"后 → 变成**碎币**, 硬币威力固定为 1:
        //     · 拼点口径: 算作已消耗 (上面各分支已 c1--/c2--), 拼点照常推进到一方硬币耗尽
        //       —— 因此不再需要"本轮没摧毁硬币就立刻结束拼点"的提前收工, 也不会 99 轮空转
        //     · 伤害阶段: 碎币**仍会打出** (不会少一个硬币的伤害), 硬币效果保留, 只是威力按 1 计
        //       —— 由 getEffectiveCoins() 把碎币加回来实现
        //     · 胜负判定: 一方硬币**全部变成碎币** = 该方拼点失败
        //   典型: 神谕代行者李箱的 Furious 有 9 枚不可摧毁硬币, 即便拼点全输,
        //   伤害阶段仍是"基础威力起步 + 9 枚 1 点碎币", 伤害依旧可观。
        //   注: 拼点与伤害是**两次独立骰点** —— 拼点全正面不代表伤害阶段也全正面;
        //       碎币在伤害阶段若掷出反面, 那 1 点威力同样不计入。
        // ★ P5: 记录本轮双方硬币（胜负已判定；`lostInClash` 由 markCoinLost 在分支里置位）
        {
            const _u1Shatter = !!(s1.coins && s1.coins[idx1] && s1.coins[idx1].lostInClash);
            const _u2Shatter = !!(s2.coins && s2.coins[idx2] && s2.coins[idx2].lostInClash);
            _barGroups[0].coins.push({
                side: (r1.sides && r1.sides[0]) || 'heads',
                type: _coinTypeOf(s1, idx1),
                destroyed: (r2.val > r1.val) && !_u1Shatter,
                shatter: _u1Shatter
            });
            _barGroups[1].coins.push({
                side: (r2.sides && r2.sides[0]) || 'heads',
                type: _coinTypeOf(s2, idx2),
                destroyed: (r1.val > r2.val) && !_u2Shatter,
                shatter: _u2Shatter
            });
            if (window.coinVisualRecord) {
                window.coinVisualRecord({
                    mode: 'clash', round: clashCnt,
                    groups: _barGroups.map(g => ({ unit: g.unit, coins: g.coins.slice() }))
                });
            }
        }
        await sleep(50);
        if(window.updateBattleUI) window.updateBattleUI(); // 实时更新护盾等
    }

    if (aborted) return;   // 拼点被取消, 双方均不攻击

    if (!winner) {
        if (c1 > 0 && c2 === 0) winner = u1;
        else if (c2 > 0 && c1 === 0) winner = u2;
        else if (c1 > 0 && c2 > 0) { log("拼点达99次上限, 双方无胜负之分", 'warn'); window.clashPanelEnd('◆ 拼点达次数上限 · 无胜负 ◆'); return; }
    }
    if (!winner) { log('双方力竭，拼点无胜负', 'warn'); window.clashPanelEnd('◆ 无胜负 ◆'); return; }
    window.clashPanelEnd(`◆ ${sideLabelOf(winner)}·${winner.name} 拼点胜利 ◆`);

    // ★★★ 修复死触发器: 《TRIGGERS》里登记了 on_clash_lose("拼点失败"), 但引擎从不 fire,
    //     导致任何挂在"拼点失败"时点的效果静默失效。这里在胜负确定后补 fire,
    //     并顺带消费恐慌的 onClashLoseDefUp (憎恶「拼点失败时，使自身获得1层防御等级提升」)。★★★
    if (winner) {
        const loser = (winner === u1) ? u2 : u1;
        // ★ #34: 带 clash_count(拼点回合数) —— 罗佳「拼点失败时按次数比例减少(基础5,每次+10%)」用
        triggerAllEvents('on_clash_lose', loser, winner, { clash_count: clashCnt });
        // ★★★ Wiki[加护]/[绝望]: 「**拼点结束时**，使目标增加2级[沉沦]强度(每回合最多1次)」
        //   / 「拼点结束时，对目标施加1层[沉沦](每回合最多1次)」
        //   → 这是**不分胜负**的时点, 双方都要结算 (胜者的"目标"= 败者, 败者的"目标"= 胜者),
        //     所以两边各 fire 一次; 用 per_turn_max 限次由各效果自己处理。★★★
        triggerAllEvents('on_clash_end', winner, loser);
        triggerAllEvents('on_clash_end', loser, winner);
        const _lfx = window.panicFxOf ? window.panicFxOf(loser) : null;
        if (_lfx && _lfx.onClashLoseDefUp && window.addStatus) {
            window.addStatus(loser, 'defense_up', _lfx.onClashLoseDefUp, 0);
            log(`${loser.name} [憎恶] 拼点失败 → 防御等级提升 +${_lfx.onClashLoseDefUp}`, 'info');
        }
        // ★★★ 恐慌·不洁 (Wiki 原文): 「该单位拼点失败时，使目标失去2点理智值」★★★
        if (_lfx && _lfx.onClashLoseTargetSpLoss) {
            window.adjustSP(winner, -_lfx.onClashLoseTargetSpLoss);
            log(`${loser.name} [不洁] 拼点失败 → ${winner.name} 失去 ${_lfx.onClashLoseTargetSpLoss} 点理智`, 'warn');
        }
    }

    const getEffectiveCoins = (skill, remaining) => {
        let revived = 0;
        if (skill.coins) {
            skill.coins.forEach(c => { if(c.isIndestructible && c.lostInClash) revived++; });
        }
        return Math.min(skill.coinCount, remaining + revived);
    };

    // ★★★ 强化防御拼点失败: 以其最终拼点威力削减进攻方技能最终威力 ★★★
    const applyGuardReduce = (atkSide, defSide, defSideSkill, guardFinalPower) => {
        if (isDef(defSideSkill) && defSideSkill.type === 'guard' && defSideSkill.subtype === 'enhanced') {
            const reduce = Math.max(0, Math.round(guardFinalPower));
            if (!atkSide.tempModifiers) atkSide.tempModifiers = {};
            atkSide.tempModifiers.mod_final_power = (atkSide.tempModifiers.mod_final_power || 0) - reduce;
            log(`${defSide.name} [强化防御] 削减对方最终威力 -${reduce}`, 'warn');
        }
    };

    if (winner === u1) {
        handleClashWin(u1, u2, clashCnt);
        if (isDef(s1) && s1.type === 'guard') {
            log(`${u1.displayName||u1.name} [强化防御] 拼点胜利! 对方攻击被完全化解`, 'ally');
            // 原著: 依据最终拼点威力使目标混乱阈值前移
            const shift = Math.max(1, Math.round(lastR1 * 0.5));
            u2.thresholdShift = (u2.thresholdShift || 0) + shift;
            log(`[混乱阈值前移] ${u2.displayName||u2.name} +${shift}`, 'warn');
            checkStaggerThresholds(u2);
            c2 = 0; // 对方剩余硬币全部作废
        } else if(s1.type === 'attack' || s1.type === 'ego') {
            applyGuardReduce(u1, u2, s2, lastR2);
            await resolveOneSided(s1, u1, u2, getEffectiveCoins(s1, c1), clashCnt);
        }
        if (isDef(s1) && s1.type === 'counter') {
            log(`${u1.displayName||u1.name} [强化反击] 回击!`, 'warn');
            await resolveOneSided(s1, u1, u2, getEffectiveCoins(s1, c1), clashCnt, true);
        }
        // ★★★ 碎币模型 (作者确认): 拼点**失败方**若仍有硬币 —— 只可能是被拼掉的
        //     不可摧毁/截除硬币变成的碎币 —— 同样把剩下的碎币打出去。
        //     普通硬币被拼掉即消失(c=0), 因此这条规则天然只对特殊硬币生效。★★★
        if (!isDef(s2) && (s2.type === 'attack' || s2.type === 'ego') && isAlive(u2)) {
            const _lostCoins = getEffectiveCoins(s2, c2);
            if (_lostCoins > 0) {
                log(`${u2.displayName||u2.name} 拼点失败但仍有碎币 → 打出剩余 ${_lostCoins} 枚`, 'warn');
                await resolveOneSided(s2, u2, u1, _lostCoins, clashCnt);
            }
        }
    } else if (winner === u2) {
        handleClashWin(u2, u1, clashCnt);
        if (isDef(s2) && s2.type === 'guard') {
            log(`${u2.displayName||u2.name} [强化防御] 拼点胜利! 对方攻击被完全化解`, 'enemy');
            const shift = Math.max(1, Math.round(lastR2 * 0.5));
            u1.thresholdShift = (u1.thresholdShift || 0) + shift;
            log(`[混乱阈值前移] ${u1.displayName||u1.name} +${shift}`, 'warn');
            checkStaggerThresholds(u1);
            c1 = 0;
        } else if(s2.type === 'attack' || s2.type === 'ego') {
            applyGuardReduce(u2, u1, s1, lastR1);
            await resolveOneSided(s2, u2, u1, getEffectiveCoins(s2, c2), clashCnt);
        }
        if (isDef(s2) && s2.type === 'counter') {
            log(`${u2.displayName||u2.name} [强化反击] 回击!`, 'warn');
            await resolveOneSided(s2, u2, u1, getEffectiveCoins(s2, c2), clashCnt, true);
        }
        // ★★★ 碎币模型: 拼点失败方(u1)仍有碎币时同样打出 (对称处理) ★★★
        if (!isDef(s1) && (s1.type === 'attack' || s1.type === 'ego') && isAlive(u1)) {
            const _lostCoins1 = getEffectiveCoins(s1, c1);
            if (_lostCoins1 > 0) {
                log(`${u1.displayName||u1.name} 拼点失败但仍有碎币 → 打出剩余 ${_lostCoins1} 枚`, 'warn');
                await resolveOneSided(s1, u1, u2, _lostCoins1, clashCnt);
            }
        }
    } else {
        log("双方力竭", 'warn');
    }
}

async function resolveInteraction(atkSkill, attacker, defSkill, defender) {
    if (!['attack', 'ego'].includes(atkSkill.type)) return;
    if (!isAlive(attacker) || attacker.isStaggered) return;

    // ★★★ 援护防御拦截 ★★★
    let interceptor = null;
    const defenderSide = (window.allyTeam||[]).includes(defender) ? 'ally' : 'enemy';
    const allies = defenderSide === 'ally' ? (window.allyTeam||[]) : (window.enemyTeam||[]);
    // 仅当原防御者未装备守备技能时才可援护
    if (defSkill.type !== 'guard' && defSkill.type !== 'evade') {
        for (const ally of allies) {
            if (ally !== defender && isAlive(ally) && !ally.isStaggered) {
                const cv = window.getStatusVal(ally, 'cover_defense');
                if (cv > 0 && (!interceptor || cv > window.getStatusVal(interceptor, 'cover_defense'))) {
                    interceptor = ally;
                }
            }
        }
    }
    if (interceptor) {
        // 消耗1层援护防御
        if (interceptor.statuses && interceptor.statuses.cover_defense) {
            interceptor.statuses.cover_defense.count--;
            if (interceptor.statuses.cover_defense.count <= 0) interceptor.statuses.cover_defense.potency = 0;
        }
        log(`[援护拦截] ${interceptor.name} [援护防御] 替 ${defender.displayName||defender.name} 拦截!`, 'info');
        defender = interceptor;
        // 使用拦截者的守备技能
        const guardSkill = interceptor.skills.find(s => s.type === 'guard' && (s.subtype === 'enhanced'));
        defSkill = guardSkill || defSkill;
    }

    log(`>>> <strong>${attacker.displayName||attacker.name}</strong> 攻击 (${atkSkill.name})`, 'ally');
    if (defSkill.type === 'evade' && !defender.isStaggered) {
        if (coinMode() === 'single') {
            const attack = rollSkill(atkSkill, attacker, defender, 0, false).val;
            const defense = rollSkill(defSkill, defender, attacker, 0, true).val;
            log(`闪避判定: ${attack} vs ${defense}`, 'warn');
            if (defense >= attack) window.triggerEvents('on_evade_success', defender, attacker);
            else await resolveOneSided(atkSkill, attacker, defender, 1, 0);
        } else resolveAttackVsEvade(atkSkill, attacker, defSkill, defender);
    } else {
        await resolveOneSided(atkSkill, attacker, defender, atkSkill.coinCount, 0);
        if (defSkill.type === 'counter' && (defSkill.subtype !== 'enhanced' || !clashEnabled()) && isAlive(defender) && !defender.isStaggered) {
            log(`${defender.displayName||defender.name} [普通反击]`, 'warn');
            await resolveOneSided(defSkill, defender, attacker, defSkill.coinCount, 0, true);
        }
    }
}

// ★★★ 核心修改：异步单方面攻击 (动画播放) ★★★
// ★★★ 特殊弹药清单 (2026-09-29 用户裁决:「虎标弹不是弹药」—— 两套资源描述不同) ★★★
//   · 通用弹药 (ammoType 不在此清单): 适用 Wiki《弹药》pageid 603「缺少弹药时这些攻击将不会发动」
//   · 特殊弹 (虎标弹/猛虎标弹等): 缺弹**不取消攻击**, 后果按各自原文 (插翅虎=仅烧伤作废 / 其它=硬币效果跳过)
//   ⚠ 未来新增特殊弹种 (如加速弹) 必须在此登记, 否则会被当通用弹药处理 (缺弹即不发动)。
const SPECIAL_AMMO_TYPES = ['tiger_bullet', 'fierce_bullet'];
const isGenericAmmoType = (t) => !t || !SPECIAL_AMMO_TYPES.includes(t);

async function resolveOneSided(skill, attacker, defender, activeCoins, clashCount, isCounter = false) {    if (!defender || !isAlive(defender)) return;
    // ★★★ N06-2 复查修复 (任务#11): 「本次伤害是否来自**单方面攻击**」由**结算路径**推导, 不再依赖
    //   外部一次性标记。恐慌·暗算 secondMultBonus 读它 (`_oneSidedAction`)。
    //   语义 = 既非拼点追击 (clashCount > 0) 也非反击/回击 (isCounter)。
    //   原实现在行动循环里置位、在 rollSkill 里清除 —— 但 rollSkill 同时服务于"闪避应对"
    //   (resolveAttackVsEvade, 亦是单方面攻击), 会把标记提前清掉 ⇒ 暗算 +10% 在打闪避时静默丢失。
    //   改为在此处按路径推导后, 三个来源各自正确: 单方面攻击/群体次要目标/援护追击 = true;
    //   拼点追击 / 普通·强化反击 = false。
    attacker._oneSidedAction = (clashCount === 0 && !isCounter);
    const singleHit = coinMode() === 'single';
    // 单段模式只使用技能基础威力；保留技能级通用时点，不改写原始技能或硬币数组。
    if (singleHit) {
        skill = {...skill, coinCount: 1, coinPower: 0, coins: []};
        activeCoins = 1;
    }
    activeCoins = Math.min(activeCoins, skill.coinCount);
    const startIndex = skill.coinCount - activeCoins; 

    attacker.currentCoinState = { shouldReuse: false, reusedTimes: 0, nextHitIsReuse: false };
    // ★★★ 快照"技能级"临时修正 (如[使用时]的伤害+/威力+), 每枚硬币在此基础上叠加硬币级修正 ★★★
    const skillLevelMods = Object.assign({}, attacker.tempModifiers || {});
    let i = 0;
    let triggerRetaliate = false;
    let safetyCounter = 0; 

    while (i < activeCoins) {
        safetyCounter++;
        if (safetyCounter > 50) { log(`${window.icon('warn')} 攻击循环异常中断`, 'warn'); break; }

        if (!isAlive(defender) || !isAlive(attacker)) break;
        const currentCoinIdx = startIndex + i;
        const coinData = skill.coins ? skill.coins[currentCoinIdx] : null;

        // ★★★ 每硬币弹药消耗 ★★★
        attacker._ammoInsufficient = false;
        attacker._coinAmmoUsed = false;
        attacker._fierceBurnBoost = false;   // N14②: 猛虎标弹烧伤×2 标记
        attacker._coinAmmoShort = false;
        attacker._coinAmmoBurnVoid = false;  // 2026-09-29: 插翅虎豁免——仅[烧伤]作废标记
        attacker._genericAmmoShort = false;  // 2026-09-29: 通用弹药缺弹→攻击不发动标记
        // ★★★ 本枚硬币是否**打出了[破裂]伤害** (Wiki 浮士德支援「快刀」用的判定口) ★★★
        attacker._coinRuptureDealt = false;
        if (coinData && coinData.ammoCost && coinData.ammoCost > 0) {
            const ammoType = skill.ammoType || 'ammo';
            // ★★★ 弹药分级 (2026-09-29 用户裁决: 「虎标弹不是弹药」—— 两套资源描述不同) ★★★
            //   · 通用弹药 (skill.ammoType 未指定 / 'ammo'): 适用 Wiki《弹药》pageid 603
            //     「缺少弹药时这些攻击将不会发动」→ 缺弹 → **整个攻击不发动**。
            //   · 特殊弹 (tiger_bullet / fierce_bullet / 加速弹等): **不适用**该规则 —— 缺弹时攻击
            //     继续, 仅缺弹的那枚硬币受影响 (各自原文定义后果)。
            const isGenericAmmo = isGenericAmmoType(skill.ammoType);
            let useType = ammoType;
            let ammoCount = window.getStatusVal ? window.getStatusVal(attacker, ammoType) : 0;
            // ★★★ 弹种 fallback (2026-09-29 用户实测: 「没有虎标弹的话那两个技能会转而消耗猛虎标弹」) ★★★
            //   Wiki 明文没有此条款, 但间接证据链完整: ①插翅虎豁免条款写「消耗[虎标弹]**或[猛虎标弹]**的硬币」;
            //   ②插翅虎换弹(desc2)「解除所有剩余虎标弹」+ 装填 8 发**猛虎**弹 —— 换弹后虎弹恒 0,
            //   若 1/2/3 技能不能吃猛虎弹则全部废掉, 设计上不成立; ③用户游戏实测。
            //   ⇒ 两种特殊弹是同一弹药池的两段: 指定弹种不足时 **1:1 转耗另一种**。
            //   方向: 仅 虎→猛 (用户实测方向); 猛→虎反向无证据, 不实现。
            if (ammoType === 'tiger_bullet' && ammoCount < coinData.ammoCost) {
                const fb = window.getStatusVal ? window.getStatusVal(attacker, 'fierce_bullet') : 0;
                if (fb >= coinData.ammoCost) {
                    useType = 'fierce_bullet';
                    ammoCount = fb;
                    log(`${attacker.displayName||attacker.name} [虎标弹]不足 → 转耗 ${coinData.ammoCost} 发[猛虎标弹]`, 'warn');
                }
            }
            if (ammoCount < coinData.ammoCost) {
                attacker._ammoInsufficient = true;
                if (isGenericAmmo) {
                    // 通用弹药: 缺弹 → 攻击不发动 (见下方 break)
                    attacker._coinAmmoShort = true;
                    attacker._genericAmmoShort = true;
                } else if (attacker.flags && attacker.flags.ammoNoCancel) {
                    // ★★★ Wiki《默尔索 插翅虎》(被动 id 1051202) 原文:
                    //   「掷出消耗[虎标弹]或[猛虎标弹]的硬币时，即使自身未带有该特殊[弹药]，
                    //     攻击也**不会取消**，但该硬币的命中时增加[烧伤]强度与施加[烧伤]层数效果
                    //     **不会生效**」→ 效果照常结算, 仅烧伤部分作废 (见 apply_status 的 _coinAmmoBurnVoid)。
                    attacker._coinAmmoBurnVoid = true;
                    log(`${attacker.displayName||attacker.name} [${window.statusName(ammoType)}]不足! 攻击不取消, 仅[烧伤]效果作废`, 'warn');
                } else {
                    // 其它特殊弹持有者: 该硬币效果整体跳过 (含伤害修正), 攻击继续。
                    attacker._coinAmmoShort = true;
                    log(`${attacker.displayName||attacker.name} [${window.statusName(ammoType)}]不足! 该硬币效果跳过`, 'warn');
                }
            } else if (attacker.statuses && attacker.statuses[useType]) {
                attacker.statuses[useType].count = Math.max(0, attacker.statuses[useType].count - coinData.ammoCost);
                if (attacker.statuses[useType].count <= 0) {
                    attacker.statuses[useType].potency = 0;
                    // ★ 注: 「消耗最后的[猛虎标弹]→攻击容量+2」**不在此处实现** ——
                    //   数据侧「插翅虎」已用 on_use + 条件 ammo_is_last + 动作 mod_attack_weight 正确接线
                    //   (on_use 时点即原文的"攻击前", 弹药尚未扣除)。此处再写一份会**重复计 +2**。
                }
                if (window.battleGlobals) window.battleGlobals.totalAmmoConsumed = (window.battleGlobals.totalAmmoConsumed || 0) + coinData.ammoCost;
                // ★★★ 监工修复(09-14): 单位**累计**消耗量 (Wiki《虎标弹（我方）》《猛虎标弹（我方）》原文:
                //   「若自身消耗的[虎标弹]与[猛虎标弹]之和不低于8发，则使自身的被动效果改为获得[心-天退星]」；
                //   插翅虎 4阶同句)。battleGlobals 每回合重建 → 原来的总数只统计单回合(最多3~5发),
                //   ≥8 永不成立。改为按单位累计(单位对象每场战斗克隆一次, 天然按场重置)。★★★
                attacker._ammoConsumedTotal = (attacker._ammoConsumedTotal || 0) + coinData.ammoCost;
                // ★★★ Wiki:「若本硬币效果消耗了<弹药>，则…」—— 记录"本硬币确实消耗掉了弹药" ★★★
                attacker._coinAmmoUsed = true;
                // N14②: 实际消耗的是猛虎标弹 (含 fallback 转耗) → 本硬币的烧伤效果 ×2
                if (useType === 'fierce_bullet') attacker._fierceBurnBoost = true;
            }
        }

        // ★★★ 通用「弹药」规则 (Wiki《弹药》pageid 603 原文:
        //   「部分技能进行攻击时消耗的资源。**缺少弹药时这些攻击将不会发动**」) ★★★
        //   仅通用弹药适用; 特殊弹(虎标弹/猛虎标弹/加速弹等)缺弹**不打断**攻击 ——
        //   后果由上面按持有者分流 (插翅虎=仅烧伤作废 / 其它=该硬币效果跳过)。
        if (attacker._genericAmmoShort) {
            break;
        }

        // ★★★ 弹药检查 (技能级) ★★★
        if (skill.ammoCost && skill.ammoCost > 0) {
            const ammoType = skill.ammoType || 'ammo';
            const isGenericAmmo = isGenericAmmoType(skill.ammoType);
            const ammoCount = window.getStatusVal ? window.getStatusVal(attacker, ammoType) : 0;
            if (ammoCount < skill.ammoCost) {
                // ★ 2026-09-29 用户裁决: 「缺弹不发动」只适用通用弹药; 特殊弹(虎标弹/猛虎标弹/
                //   加速弹等)缺弹**不取消攻击**, 由各硬币自行判定后果 (插翅虎=仅烧伤作废, 其它=效果跳过)。
                if (!isGenericAmmo || (attacker.flags && attacker.flags.ammoNoCancel)) {
                    log(`${attacker.displayName||attacker.name} [${window.statusName(ammoType)}]不足! 攻击不取消`, 'warn');
                } else {
                    log(`${attacker.displayName||attacker.name} [${window.statusName(ammoType)}]不足! 技能取消`, 'warn');
                    window.triggerEvents('on_skill_cancel', attacker, defender);
                    break;
                }
            } else if (attacker.statuses && attacker.statuses[ammoType]) {
                attacker.statuses[ammoType].count = Math.max(0, attacker.statuses[ammoType].count - skill.ammoCost);
                if (attacker.statuses[ammoType].count <= 0) attacker.statuses[ammoType].potency = 0;
                // ★★★ 累计弹药消耗 ★★★
                if (window.battleGlobals) window.battleGlobals.totalAmmoConsumed = (window.battleGlobals.totalAmmoConsumed || 0) + skill.ammoCost;
                attacker._ammoConsumedTotal = (attacker._ammoConsumedTotal || 0) + skill.ammoCost;   // 单位累计(见硬币级注释)
            }
        }

        if(attacker.tempModifiers) {
            // ★★★ 每枚硬币: 从技能级快照恢复, 再叠加本硬币的临时修正 ★★★
            attacker.tempModifiers = Object.assign({}, skillLevelMods);
        } else {
            attacker.tempModifiers = Object.assign({}, skillLevelMods);
        }

        // ★★★ 硬币投掷 (先于[投掷时]词条, 便于词条读取正/反面) ★★★
        const prob0 = 50 + coinBias(attacker) + window.getStatusPotency(attacker, 'mod_heads_prob');
        // ★★★ 恐慌: 苍白恐慌 / 噪音恐慌 = 所有硬币朝向必定是反面 ★★★
        const prob = (window.panicAllCoinsTails && window.panicAllCoinsTails(attacker)) ? -1 : prob0;
        // 麻痹：硬币强制反面
        const parCnt = window.getStatusVal(attacker, 'paralyze');
        const isHeads = !singleHit && parCnt <= 0 && (coinMode() === 'fixed' ? prob >= 0 : Math.random() * 100 < prob);
        if (!singleHit && parCnt > 0 && attacker.statuses && attacker.statuses.paralyze) {
            attacker.statuses.paralyze.count--;
            if (attacker.statuses.paralyze.count <= 0) attacker.statuses.paralyze.potency = 0;
        }
        const isCrit = battleRules().criticalHits && checkPoiseCrit(attacker);

        // ★★★ 本枚硬币共用的 context: 消耗量/剩余硬币数等在词条之间传递 ★★★
        const coinCtx = {
            coin_index: currentCoinIdx,
            // ★★★ 本轮结算的**首枚硬币**的绝对下标 ★★★
            //   用于 coin_is_first 条件 —— 重复使用硬币时 coin_index 会继续往后走,
            //   直接判 === 0 会把"重复使用的第一枚"漏掉。出处: Wiki《绝望》第 3 条。
            first_coin_index: startIndex,
            coin_count: skill.coinCount,
            remaining_coins: activeCoins - i,
            coin_result: isHeads ? 1 : 0,
            damage: 0,
            // ★★★ 供「消耗弹药时额外触发N次该效果」与「本硬币是否消耗了弹药」使用 ★★★
            ammo_used: !!attacker._coinAmmoUsed,
            coin_effects: (coinData && coinData.effects) ? coinData.effects : null,
            // ★★★ 供 coin_is_last / skill_type 条件使用 ★★★
            //   `remaining_coins === 1` 即"本枚是最后一枚" (activeCoins - i, i 为 0 基下标)。
            //   `skill` 一并放进 context: 反击/援护防御时 attacker._currentSkill 并不可靠
            //   (它仍是该单位自己上次出手的技能), 只有 context 里的这份才是"正在结算的技能"。
            skill: skill,
            skill_type: skill.type || '',
            // ★★★ `consumedAmount` 必须**每枚硬币归零** ★★★
            //   它是"紧跟其前的那一次消耗量"的载体 (如 1091304 段2「增加相当于消耗量的沉沦强度」)。
            //   若跨硬币残留, 上一枚硬币消耗过 1 层就会让本枚硬币"没消耗也照加"。
            consumedAmount: 0,
            // ★★★ 监工新增(09-14·目标轮 57): 暴露"本硬币威力"给效果/表达式 ★★★
            //   出处: 橘雪莉 mod 记录 §四·①「自身的基础攻击技能与守备技能命中时，
            //   追加(当前技能威力/2)的固定伤害」—— 引擎原先的 context 只有 damage/coin_result 等,
            //   **没有任何"威力"字段**, 该效果无法表达。此处按伤害路径同一口径取硬币威力
            //   (skill.coins[i].coinPower ?? skill.coinPower), 供 `expression` 用 `coin_power` 读取。
            coin_power: (coinData && coinData.coinPower !== undefined) ? coinData.coinPower : (skill.coinPower || 0)
        };

        if (!singleHit) window.triggerEvents('on_coin_toss', attacker, defender, coinCtx);
        // ★★★ 处理硬币级伤害修正 ★★★
        // [投掷时]/[命中时]/[暴击命中时]/[重复使用-命中时] 的"本硬币伤害+X%"类效果
        // 必须在伤害计算前生效, 才能作用于当前这枚硬币
        attacker._coinDmgMod = 0;
        // 本次命中是否为"重复使用的硬币" (由上一击的 shouldReuse 标记)
        const isReusedCoin = !!attacker.currentCoinState.nextHitIsReuse;
        attacker.currentCoinState.nextHitIsReuse = false;
        // ★★★ N06-1 口径统一 (2026-09-13) ★★★
        //   原先这个"硬币级伤害修正"循环**不受** _coinAmmoShort 门控，而 processCoinEffects 受——
        //   同一枚"弹药不足的硬币"，它的 mod_coin_dmg 会生效、其它效果却被跳过，口径打架。
        //   语义(以 插翅虎 1051202 为准)：无 ammoNoCancel 的单位 → 弹药不足的硬币效果**整体跳过**
        //   (含伤害修正)；有 ammoNoCancel 的单位 → 只作废[烧伤]，其余(含伤害修正)照常。
        //   ⇒ 与 processCoinEffects 用同一个门(_coinAmmoShort)，两种情形各自成立。
        if (attacker._fierceBurnBoost && attacker._coinAmmoUsed) { /* keep */ }
        else { attacker._fierceBurnBoost = false; }
        if (coinData && coinData.effects && !attacker._coinAmmoShort) {
            coinData.effects.forEach(e => {
                const dmgModTrigger = ['on_coin_toss','on_hit','on_heads_hit','on_tails_hit','on_crit_hit','on_reuse_hit'].includes(e.trigger);
                if (e.trigger === 'on_reuse_hit' && !isReusedCoin) return;
                if (!dmgModTrigger) return;
                if (!window.checkCondition(e.condition, 0, 0, attacker, defender, coinCtx)) return;
                if (e.action === 'mod_coin_dmg') {
                    // 与消耗类词条共用 context → "每消耗1层+X%"可直接读取消耗量
                    attacker._coinDmgMod += window.calculateDynamicValue('value', e.params||{}, attacker, defender, coinCtx);
                } else if (e.trigger === 'on_coin_toss') {
                    window.executeAction(e, attacker, defender, coinCtx);
                }
            });
        }
        
        checkBleed(attacker);
        if (!isAlive(attacker)) break;

        // ★★★ 命中前触发 (消耗穿刺之剑等) ★★★
        window.triggerEvents('on_before_hit', attacker, defender, coinCtx);
        processSkillEffects(skill, 'on_before_hit', attacker, defender, coinCtx);
        if (coinData) {
            coinData.effects.forEach(e => {
                if (e.trigger === 'on_before_hit' && window.checkCondition(e.condition, 0, 0, attacker, defender, coinCtx)) {
                    window.executeAction(e, attacker, defender, coinCtx);
                }
            });
        }

        // ★★★ 最后一枚硬币触发 ★★★
        if (!singleHit && i === activeCoins - 1) {
            window.triggerEvents('on_last_coin', attacker, defender, coinCtx);
            processSkillEffects(skill, 'on_last_coin', attacker, defender, coinCtx);
        }

        // ★★★ #21 词表补齐 T-03: on_defend_before_hit「受到攻击前」(受击方视角) ★★★
        //   引擎 on_before_hit 只在攻击方派发; 库表 3 行受击方语义:
        //   野兽派-狼面/染血狼面「受到攻击前，若目标未带有[流血]，则对目标施加2层[流血]」、
        //   次元漂流「受到攻击前，使自身获得自身体力上限(本效果层数)%的护盾」。
        //   派发点在 applyDamage 之前 → 狼面的流血层能吃到本次攻击的破裂/受击结算, 次元漂流的
        //   护盾能在挨打前生效。拼点胜方追击/碎币也走 resolveOneSided → 全命中路径覆盖。
        window.triggerEvents('on_defend_before_hit', defender, attacker, coinCtx);

        // 伤害计算
        const dmgDealt = applyDamage(skill, attacker, defender, i, isHeads, clashCount, isCrit, currentCoinIdx);
        // ★★★ 恐慌·呈血 (Wiki 原文): 「攻击命中时使自身恢复相当于目标流血强度的体力」★★★
        {
            const _bhFx = window.panicFxOf ? window.panicFxOf(attacker) : null;
            if (_bhFx && _bhFx.healOnHitFromBleed) {
                const _bp = (window.getStatusPotency ? window.getStatusPotency(defender, 'bleed') : 0) || 0;
                if (_bp > 0) {
                    const _heal = Math.round(_bp * _bhFx.healOnHitFromBleed);
                    attacker.currentHp = Math.min(attacker.hp, attacker.currentHp + _heal);
                    log(`${attacker.displayName||attacker.name} [呈血] 命中回复 ${_heal} 点体力 (目标流血强度 ${_bp})`, 'ally');
                }
            }
        }

        // ★★★ 修复：单方面攻击成功造成伤害获得 SP ★★★
        //   ★ #34: 标注 kind:'hit' —— spRules 拦截口(on_sp_gain)与 sp_change_kind 条件可识别
        //   「攻击命中」来源 (如未来人格「无法通过命中恢复理智」类条款)。
        if (dmgDealt > 0 && clashCount === 0 && !isCounter) {
            window.adjustSP(attacker, 2, { kind: 'hit' });
        }

        // ★★★ 触发命中事件 (包含 Skill 和 Coin) — 全部共用本枚硬币的 context ★★★
        const hitTrigger = isHeads ? 'on_heads_hit' : 'on_tails_hit';
        coinCtx.damage = dmgDealt;

        // 1. 通用 On Hit
        window.triggerEvents('on_hit', attacker, defender, coinCtx);
        processSkillEffects(skill, 'on_hit', attacker, defender, coinCtx); // Skill 级
        
        // 2. 具体正反面 Hit
        if (!singleHit) {
            window.triggerEvents(hitTrigger, attacker, defender, coinCtx);
            processSkillEffects(skill, hitTrigger, attacker, defender, coinCtx);
        }

        // 3. 暴击命中
        if (isCrit) {
            window.triggerEvents('on_crit_hit', attacker, defender, coinCtx);
            processSkillEffects(skill, 'on_crit_hit', attacker, defender, coinCtx);
        }

        // 4. Coin 级效果 (弹药不足时跳过命中效果)
        // ★★★ 硬币条可视化记录 (任务#13, 纯渲染钩子; coin-bar.js 缺席时为空操作) ★★★
        // ★ P5: shatter 接真实状态 —— 原先 destroyed/shatter 硬编码 false，导致 .shatter 在真实战局里**从不出现**。
        //   拼点中被拼掉的不可摧毁/截除硬币会以"碎币"形态打出（威力固定 1）⇒ 显示裂纹。
        //   单方面攻击不会摧毁硬币，故 destroyed 恒 false（普通硬币的"消失"由 resolveClash 记录）。
        const _barShatter = !!(coinData && coinData.lostInClash);
        (attacker._coinBarCoins = attacker._coinBarCoins || []).push({
            side: isHeads ? 'heads' : 'tails',
            type: (coinData && coinData.isIndestructible) ? 'indestructible'
                : (coinData && coinData.severed) ? 'severed'
                : (coinData && coinData.coinType === 'minus') ? 'red' : 'normal',
            destroyed: false, shatter: _barShatter
        });
        if (!singleHit && window.coinVisualRecord) window.coinVisualRecord({ unit: attacker.name, coins: attacker._coinBarCoins });
        if (coinData && !attacker._coinAmmoShort) processCoinEffects(coinData, isHeads, attacker, defender, isCrit, dmgDealt, currentCoinIdx, null, coinCtx);

        // 5. ★★★ [重复使用 - 命中时] 词条 ★★★
        if (isReusedCoin) {
            window.triggerEvents('on_reuse_hit', attacker, defender, coinCtx);
            processSkillEffects(skill, 'on_reuse_hit', attacker, defender, coinCtx);
            if (coinData && !attacker._coinAmmoShort) processCoinEffects(coinData, isHeads, attacker, defender, isCrit, dmgDealt, currentCoinIdx, 'on_reuse_hit', coinCtx);
        }

        // 4. 刷新UI并等待 (让用户看到这一击的结果)
        if(window.updateBattleUI) window.updateBattleUI();
        await sleep(200); // 攻击间隔

        if (!singleHit && !isCounter && !attacker.isStaggered && isAlive(defender) && !defender.isStaggered) {
            const defSkill = battleRules().multipleActions ? defender._incomingSlotSkill : getTeamSkill(defender);
            if (defSkill && defSkill.type === 'attack' && hasIndestructibleCoin(defSkill)) {
                triggerRetaliate = true;
            }
        }

        if (!singleHit && attacker.currentCoinState.shouldReuse) {
            attacker.currentCoinState.shouldReuse = false; 
            attacker.currentCoinState.reusedTimes++;
            attacker.currentCoinState.nextHitIsReuse = true;   // 下一击标记为"重复使用"
            log(`>> 硬币重投 (x${attacker.currentCoinState.reusedTimes})`, 'info');
            await sleep(200);
        } else {
            attacker.currentCoinState.reusedTimes = 0;
            attacker.currentCoinState.nextHitIsReuse = false;
            i++; 
        }
        
        if(defender.pendingStagger) { applyStagger(defender); defender.pendingStagger=false; }
    }

    // ★★★ after_attack: 所有硬币结算完后触发 ★★★
    window.triggerEvents('after_attack', attacker, defender);
    processSkillEffects(skill, 'after_attack', attacker, defender);

    if (triggerRetaliate && isAlive(defender) && !defender.isStaggered && !isCounter) {
        log(`[反击] <strong>${defender.displayName||defender.name}</strong> 触发[不可摧毁]反击!`, 'warn');
        await sleep(300);
        const defSkill = battleRules().multipleActions ? defender._incomingSlotSkill : getTeamSkill(defender);
        if(defSkill) await resolveOneSided(defSkill, defender, attacker, defSkill.coinCount, 0, true);
    }
}

// ... applyDamage, resolveAttackVsEvade, rollSkill ...

// ============================================================
// 原著规则辅助函数
// ============================================================

// 技能攻击/守备等级修正 (技能自带的 攻击等级修正 / 守备等级修正)
function skillOffense(u, s) { return (u.offenseLevel || 0) + ((s && s.offenseOffset) || 0); }
function skillDefense(u, s) { return (u.defenseLevel || 0) + ((s && s.defenseOffset) || 0); }
// 守备技能使用后, 本回合防御等级被该技能覆盖
function defSkillOf(u) { return u._turnDefenseSkill || u._currentSkill || null; }

// 抗性增伤换算 (原著: >1 → v-1; >0 → (v-1)*0.5; <=0 → -0.5)
function resistBonus(v) {
    if (v > 1) return v - 1;
    if (v > 0) return (v - 1) * 0.5;
    return -0.5;
}

// 物理增伤数值 (优先级: 混乱 > 抗性覆盖 > 基础抗性×(1+乘算)+加算)
function physicalDamageValue(defender, dmgType) {
    if (defender.isStaggered && !defender.pendingStagger) {
        // ★★★ Wiki《伤害计算》: 陷入混乱时 = 2 + (混乱等级-1)×0.5 + 加算增伤 ★★★
        const staggerAdd = (window.getStatusPotency(defender, dmgType + '_res_add') || 0) / 100;
        return 2 + ((defender.staggerLevel || 1) - 1) * 0.5 + staggerAdd;
    }
    if (defender.resOverride && defender.resOverride[dmgType] !== undefined) return defender.resOverride[dmgType];
    const rv = (defender.resistances && defender.resistances[dmgType] !== undefined) ? defender.resistances[dmgType] : 1.0;
    const mult = (window.getStatusPotency(defender, dmgType + '_res_up') || 0) / 100;
    const add = (window.getStatusPotency(defender, dmgType + '_res_add') || 0) / 100;
    // ★★★ 抗性弱化接线: STATUS_TYPES 里定义了 slash/pierce/blunt_res_down 等, 但引擎此前从不读取 ★★★
    const down = (window.getStatusPotency(defender, dmgType + '_res_down') || 0) / 100;
    return rv * (1 + mult - down) + add;
}

// ★★★ 状态驱动的"受到指定罪孽伤害+N%" (监工补, 09-14) ★★★
//   状态定义里写 `sinDmgTaken: { gluttony: 0.10 }` 即表示:
//     「持有者受到[暴食]罪孽伤害时 +10%」
//   首个使用者: 《崩坏印记》(break_mark, Wiki Buff.tabx:
//     「受到暴食技能的伤害+10% / 受到咒杀效果的伤害+10%」——咒杀伤害本身即暴食罪孽伤害)。
//   说明: 不挪用 gluttony_res_down —— 该状态在库里**从未定义**, 且 res_up/res_down 的
//   符号语义与自己状态名相反(「抗性弱化」却按减伤计算), 方向存疑, 故不复用。
function statusSinDmgUp(unit, affinity) {
    if (!unit || !unit.statuses || !affinity) return 0;
    let up = 0;
    for (const id in unit.statuses) {
        if (!unit.statuses[id]) continue;
        const def = window.getStatusDef ? window.getStatusDef(id) : null;
        const m = def && def.sinDmgTaken;
        if (m && m[affinity]) up += Number(m[affinity]) || 0;
    }
    return up;
}

// 罪孽增伤数值 (无罪孽抗性数据时按 1.0 处理)
function sinDamageValue(defender, affinity) {
    if (!affinity) return 1.0;
    let base = 1.0;
    if (defender.sinResistances && defender.sinResistances[affinity] !== undefined) base = defender.sinResistances[affinity];
    // ★★★ 罪孽抗性调整接线: Wiki 写明「罪孽抗性增伤逻辑同物理抗性增伤」——
    //   wrath/gloom/envy_res_down 以及 *_res_up / *_res_add 此前同样是僵尸状态, 现在一并生效。★★★
    const up = (window.getStatusPotency(defender, affinity + '_res_up') || 0) / 100;
    const add = (window.getStatusPotency(defender, affinity + '_res_add') || 0) / 100;
    const down = (window.getStatusPotency(defender, affinity + '_res_down') || 0) / 100;
    const markUp = statusSinDmgUp(defender, affinity);          // ★ 状态定义的 sinDmgTaken
    return base * (1 + up - down + markUp) + add;
}

// 状态自带的"每N点强度/层数 → 伤害+X%" (力/怪力/魔女因子等)
function statusPowerBonus(unit) {
    if (!unit || !unit.statuses) return 0;
    let frac = 0;
    for (const id in unit.statuses) {
        const st = unit.statuses[id];
        if (!st) continue;
        const rt = window.getStatusRuntime ? window.getStatusRuntime(id) : null;
        if (!rt) continue;
        if (rt.powerFromPotency && st.potency) {
            const c = rt.powerFromPotency;
            frac += Math.min(Math.floor((st.potency || 0) / (c.per || 1)) * (c.mult || 0), c.cap || 999) / 100;
        }
        if (rt.powerFromCount && st.count) {
            const c = rt.powerFromCount;
            frac += Math.min(Math.floor((st.count || 0) / (c.per || 1)) * (c.mult || 0), c.cap || 999) / 100;
        }
    }
    return frac;
}

// 第二类乘算增伤: 1 + Σ(受击方 + 进攻方 伤害乘算增伤%)
function secondMultBonus(attacker, defender, skill, isCrit) {
    const P = window.getStatusPotency;
    const pct = (n) => (n || 0) / 10;   // 状态强度按每级10%
    // ★★★ 官方上限: 同族状态合计最多 ±10点(=±100%) ★★★
    const fam = (unit, ...ids) => Math.max(-10, Math.min(10, ids.reduce((s, id) => s + (P(unit, id) || 0), 0))) / 10;
    const t = skill.dmgType || '', a = skill.affinity || '';
    let v = 0;
    // 进攻方
    v += fam(attacker, 'dmg_up', t + '_dmg_up', a + '_dmg_up');
    v -= fam(attacker, 'dmg_down', t + '_dmg_down', a + '_dmg_down');
    if (isCrit) v += fam(attacker, 'crit_dmg_up');  // "暴击伤害+XX%"计入第二乘区
    // 技能/硬币级临时伤害修正
    const tm = attacker.tempModifiers || {};
    v += (tm.mod_damage_mult || 0) / 100;
    v += (tm.mod_coin_dmg || 0) / 100;
    v += (attacker._coinDmgMod || 0) / 100;
    // 受击方
    v += fam(defender, 'fragile', t + '_fragile', a + '_fragile');
    v -= fam(defender, 'protection', t + '_protection', a + '_protection');
    // ★★★ 状态自带的每级强度/层数增伤 (力/怪力/魔女因子) ★★★
    v += statusPowerBonus(attacker);
    // ★★★ 恐慌·贾丘 (Wiki 原文): 「对除鸿璐以外的目标造成的伤害+20%」★★★
    const _pfx2 = window.panicFxOf ? window.panicFxOf(attacker) : null;
    if (_pfx2 && _pfx2.dmgVsNonHonglu) {
        // ★★★ 单位标签优先: 目标带 '鸿璐' 标签则不加成; 未打标签时回落到名称包含判断 (向后兼容) ★★★
        const _isHonglu = (Array.isArray(defender.traits) && defender.traits.includes('鸿璐'))
                       || String(defender.name || '').includes('鸿璐');
        if (!_isHonglu) v += _pfx2.dmgVsNonHonglu / 100;
    }
    // ★★★ 恐慌·暗算 (Wiki 原文): 「自身的速度值高于目标或进行单方面攻击时，对目标造成的伤害+10%」
    //     此处覆盖前半个条件(速度更高); 单方面攻击那一半需要调用方传入上下文, 暂未覆盖。★★★
    if (_pfx2 && _pfx2.dmgVsSlower && (Number(attacker.currentSpeed || 0) > Number(defender.currentSpeed || 0) || attacker._oneSidedAction)) {
        v += _pfx2.dmgVsSlower / 100;
    }
    // ★★★ Wiki《心-天退星》: 「若自身的速度值高于目标至少3点，则使自身造成的伤害+(速度差×5)%(最多+20%)」★★★
    if (attacker.statuses && attacker.statuses.heart_heaven) {
        const _sd = Number(attacker.currentSpeed || 0) - Number(defender.currentSpeed || 0);
        if (_sd >= 3) v += Math.min(_sd * 0.05, 0.20);
    }
    // ★★★ 2026-10-12 复核(任务#4) 接线: Wiki《天退星（我方）》原文 ——
    //   「若自身的速度值高于目标至少3点，则使自身造成的伤害+(与目标的速度差×2.5)%(最多+20%)」
    //   此前该状态只有描述文本, 四条机制全是空壳 (装了天退星速度不加/伤害不加/震颤不加成)。★★★
    if (attacker.statuses && attacker.statuses.heaven_retreat) {
        const _sd2 = Number(attacker.currentSpeed || 0) - Number(defender.currentSpeed || 0);
        if (_sd2 >= 3) v += Math.min(_sd2 * 0.025, 0.20);
    }
    return v;
}

function applyDamage(skill, attacker, defender, coinSeqIdx, isHeads, clashCount, isCrit, absCoinIdx) {
    const tm = attacker.tempModifiers || {};
    const modCoin = (tm.mod_coin_power || 0) + (tm.mod_final_power || 0);
    const modBase = (tm.mod_base_power || 0);

    const coinData = skill.coins && skill.coins[absCoinIdx] ? skill.coins[absCoinIdx] : null;
    let effectiveCoinPower = (coinData && coinData.coinPower !== undefined) ? coinData.coinPower : skill.coinPower;
    // ★★★ 通用增益减益接线: 硬币威力提升/降低 (与拼点路径同一套词条) ★★★
    const _dmgBasePowMod = (window.getStatusPotency(attacker, 'base_power_up') || 0) - (window.getStatusPotency(attacker, 'base_power_down') || 0);
    const _dmgCoinPowMod = (window.getStatusPotency(attacker, 'coin_power_up') || 0) - (window.getStatusPotency(attacker, 'coin_power_down') || 0);
    const isMinusCoin = coinData && coinData.coinType === 'minus';
    // ★★★ 加/减算硬币的强化与弱化 (按硬币类型分别生效) — 拼点路径(rollSkill)早已接线，
    //      伤害路径 2026-09-25 补齐：库表《加算硬币强化/减算硬币强化/加算硬币弱化/减算硬币弱化》四条均有 desc，
    //      词表 plus/minus_coin_boost·drop 已在 constants.js，此前伤害路径从不读取（半边空壳） ★★★
    effectiveCoinPower = Math.max(0, effectiveCoinPower + coinTypePowerMod(attacker, isMinusCoin) + _dmgCoinPowMod);
    if (coinData && coinData.lostInClash) {
        effectiveCoinPower = 1;   // 拼点失败后, 特殊硬币(不可摧毁)威力固定为1
    }

    // ★★★ 官方通用增减益: 最终威力类状态 (威力提升/虚弱 + 类型/罪孽威力 + 忍耐/破绽) ★★★
    const statusPow = statusFinalPowerMod(attacker, skill, ['guard','counter'].includes(skill.type));

    // 当前硬币数值 (含加算/减算硬币与威力修正)
    // ★★★ 累计式伤害 (作者确认「方案 B」) ★★★
    //   第 n 枚硬币的伤害 = 基础威力 + 前 n 枚**累计**的正面贡献（含本枚）。
    //   · 碎币按其固定威力 1 计入累计；反面贡献 0；减算硬币按负值计入。
    //   · 例: 基础3 / 硬币+3 / 3枚, 2正1碎 → 6、9、10。
    //   · 每枚硬币以 coinSeqIdx === 0 重新起算，累积值挂在 attacker._coinAccum 上。
    const _basePower = skill.basePower + _dmgBasePowMod + modBase + statusPow;
    if (!coinSeqIdx || attacker._coinAccum === undefined) attacker._coinAccum = _basePower;
    attacker._coinAccum += isHeads ? ((isMinusCoin ? -effectiveCoinPower : effectiveCoinPower) + modCoin) : 0;
    let coinValue = attacker._coinAccum;
    if (coinValue < 0) coinValue = 0;

    // ---- 第一类乘算增伤 = 1 + 拼点胜利增伤 + 暴击增伤 + 攻防等级增伤 + 物理抗性增伤 + 罪孽抗性增伤 ----
    const clashBonus = clashCount * 0.03;
    const critBonus = isCrit ? (BattleConfig.CRIT_MULT - 1) : 0;
    // ★★★ Wiki《技能与拼点》④:「强化反击技能在进行攻击时，最终威力**不使用**双方攻击等级差值进行修正补点」
    //   ⇒ 强化反击(counter/enhanced)拼点胜利后的**攻击**不吃等级差加成（拼点阶段照吃，见 rollSkill N04 块）。
    const _noLvlForEnhCounter = skill && skill.type === 'counter' && skill.subtype === 'enhanced';
    const lvlDiff = (_noLvlForEnhCounter || !battleRules().levelScaling) ? 0
        : skillOffense(attacker, skill) - skillDefense(defender, defSkillOf(defender));
    const levelBonus = lvlDiff / (Math.abs(lvlDiff) + 25);
    const physVal = battleRules().physicalResistance ? physicalDamageValue(defender, skill.dmgType) : 1;
    const sinVal = battleRules().affinityResistance ? sinDamageValue(defender, skill.affinity) : 1;
    const firstMult = 1 + clashBonus + critBonus + levelBonus + resistBonus(physVal) + resistBonus(sinVal);

    // ---- 第二类乘算增伤 ----
    const secondMult = 1 + secondMultBonus(attacker, defender, skill, isCrit);

    // ---- 加算增伤 (第二类: 固定值, 不受加成) ----
    const flatAdd = (tm.mod_flat_damage || 0) + ((attacker._coinFlatMod || 0));

    let finalDmg = coinValue * firstMult * secondMult + flatAdd;
    // 至少为 1 或 当前硬币数值×5%
    const minDmg = Math.max(1, coinValue * 0.05);
    if (finalDmg < minDmg) finalDmg = minDmg;
    // ★★★ 单位级的"受到的伤害-X%" (如残缺的感知-50%, 不含固定伤害) ★★★
    let takenMult = (defender.flags && Number(defender.flags.dmgTakenMult) > 0) ? Number(defender.flags.dmgTakenMult) : 1;
    // ★★★ 动态"受伤-X%": 由 set_dmg_taken_reduction 登记的公式 + 条件, **在挨打这一刻实时求值** ★★★
    //   Wiki《罗佳 泪锋之剑》1091301:「处于[加护]状态时: 受到来自攻击的体力伤害-(自身理智值/2)%(最多-20%)」
    //   条件实时重判的理由同登记处 —— SP 与状态在回合内都会变。
    {
        const r = defender.flags && defender.flags.dmgTakenReduction;
        if (r) {
            // ⚠⚠ 原实现把参数位写错了两处, 导致这条机制**永远不生效**且不报错:
            //   ① checkCondition(cond, count, potency, self, target, context) —— 原写成
            //      checkCondition(r.condition, defender, attacker, null) → self/target 全是 null,
            //      任何 target:'self' 的条件都会在 `if (!subject && condObj.target) return false`
            //      处直接判负 → 减伤永不生效。
            //   ② calculateDynamicValue(..., context) 传 null → expression 模式里
            //      `context.damage` 抛 TypeError 被 evaluateFormula 的 try/catch 吞掉 → 公式恒返回 0。
            //   现按正确签名传入 self=defender / target=attacker / context={}。
            const ok = !r.condition || window.checkCondition(r.condition, 0, 0, defender, attacker, {});
            if (ok) {
                const raw = Number(window.calculateDynamicValue('value', r.params || {}, defender, attacker, {})) || 0;
                const cap = Number((r.params || {}).value_max_limit || 0);
                const pct = cap > 0 ? Math.min(raw, cap) : raw;
                if (pct > 0) takenMult = takenMult * Math.max(0, 1 - pct / 100);
            }
        }
    }
    if (takenMult !== 1) finalDmg = finalDmg * takenMult;
    finalDmg = Math.round(finalDmg);   // 原著: 伤害结果四舍五入

    log(`[伤害计算] ${attacker.displayName||attacker.name} → ${defender.displayName||defender.name}：${coinMode() === 'single' ? '基础威力' : '硬币值'} ${coinValue} × ${firstMult.toFixed(2)} × ${secondMult.toFixed(2)}，固定加值 ${flatAdd}，保底 ${minDmg}，承伤倍率 ${takenMult.toFixed(2)}，基础结算 ${finalDmg}`);
    let rupDmg = 0;
    if (window.getStatusVal(defender, 'rupture') > 0 && finalDmg > 0) {
        rupDmg = window.getStatusPotency(defender, 'rupture');
        // ★★★ 官方: 破裂守护/破裂易损 直接±{0}点 (非百分比) ★★★
        rupDmg += (window.getStatusPotency(defender, 'rupture_fragile') || 0) - (window.getStatusPotency(defender, 'rupture_protection') || 0);
        rupDmg = Math.max(0, rupDmg);
        if (takenMult !== 1) rupDmg = Math.round(rupDmg * takenMult);   // 状态伤害同样受"受伤-X%"影响
        defender.statuses.rupture.count--;
        if (defender.statuses.rupture.count <= 0) defender.statuses.rupture.potency = 0;
        if (rupDmg > 0) log(`[破裂] +${rupDmg}`, 'ally');
        // ★★★ 记录"本枚硬币打出了破裂伤害" ★★★
        //   供 Wiki 浮士德支援被动「快刀」:「造成[破裂]伤害时…」使用 (判定口 rupture_dealt)。
        //   必须在这里记, 不能靠"目标还有没有破裂层数" —— 上面刚把层数 -1,
        //   只剩 1 层时的那次命中会被误判为"没造成破裂伤害"。
        if (rupDmg > 0) attacker._coinRuptureDealt = true;

        // ★★★ Wiki 接线: 咒杀【迅捷】/ 咒杀【破】 ★★★
        //   两者形状相同: 触发自身破裂时把层数**减为1层**, 并施加各自的附带效果。
        //   层数归零时的"暴食伤害"由状态自身的 onExpire 事件处理 (见 createDefaultStatusDB)。
        const _atkSpd = Number(attacker.currentSpeed || 0);
        for (const _cid of ['curse_haste', 'curse_break']) {
            const _cst = defender.statuses && defender.statuses[_cid];
            if (!_cst || (_cst.count || 0) <= 0) continue;
            // 《咒杀【迅捷】》限定: 必须是**速度值不低于10**的目标的攻击技能
            if (_cid === 'curse_haste' && _atkSpd < 10) continue;
            _cst.count = 1;
            if (_cid === 'curse_haste') {
                window.addStatus(defender, 'rupture', 1, 0);
                log(`[咒杀【迅捷】] 触发破裂 → 层数减为1, 并对自身施加1层破裂`, 'warn');
            } else {
                // 《咒杀【破】》特例: 若下回合将对自身施加不低于3层束缚, 则不施加束缚, 改为层数减为2层
                const _pendingBind = (defender.nextTurnStatuses && defender.nextTurnStatuses.bind)
                    ? (defender.nextTurnStatuses.bind.count || 0) : 0;
                if (_pendingBind + 1 >= 3) {
                    _cst.count = 2;
                    log(`[咒杀【破】] 下回合束缚将达${_pendingBind + 1}层(≥3) → 不施加束缚, 层数改为2`, 'warn');
                } else {
                    window.addStatusNext(defender, 'bind', 1, 0);
                    log(`[咒杀【破】] 触发破裂 → 层数减为1, 下回合对自身施加1层束缚`, 'warn');
                }
            }
        }
    }

    let hpLoss = finalDmg;
    let shieldLost = 0;
    if (defender.shield > 0) {
        if(defender.shield >= finalDmg) {
            defender.shield -= finalDmg;
            shieldLost = finalDmg;
            hpLoss = 0;
            log(`护盾吸收 ${finalDmg}`, 'info');
        } else {
            shieldLost = defender.shield;
            hpLoss -= defender.shield;
            defender.shield = 0;
            log(`护盾破碎`, 'warn');
        }
    }
    // ★★★ [充能力场]: 失去护盾 → 消耗1层 ★★★
    if (shieldLost > 0 && window.getStatusVal(defender, 'charge_field') > 0) {
        const cf = defender.statuses.charge_field;
        cf.count = Math.max(0, cf.count - 1);
        log(`[充能力场] 护盾受损, 消耗1层 (剩${cf.count})`, 'warn');
    }
    // ★★★ 失去护盾触发 ★★★
    if (shieldLost > 0) window.triggerEvents('on_shield_loss', defender, attacker, { shieldLost });
    
    if ((hpLoss > 0 || finalDmg > 0) && window.getStatusVal(defender, 'sinking') > 0) {
        // ★★★ 官方: 沉沦易损 直接+{0}点 ★★★
        let pot = window.getStatusPotency(defender, 'sinking') + (window.getStatusPotency(defender, 'sinking_fragile') || 0);
        pot = Math.max(0, pot);
        if (pot > 0) {
            if(defender.type === 'ABNO') hpLoss += pot;
            // ★★★ 来源标注: [沉沦]造成的是**理智伤害** ——
            //   与"失去理智值效果"是两类不同的东西 (Wiki 1091303 的 -40 下限只覆盖后者,
            //   而"降至-45时该回合维持-44"只覆盖前者)。不标注来源会让罗佳永远无法恐慌。★★★
            else window.adjustSP(defender, -pot, { kind: 'damage' });
        }
        defender.statuses.sinking.count--;
        if (defender.statuses.sinking.count <= 0) defender.statuses.sinking.potency = 0;
    }

    // ★★★ P0裁决②(2026-09-15): 移除「任意受击自动引爆」★★★
    //   Data:Buff.tabx 震颤行 desc 逐字:「在{1}回合内，受到造成[[震颤引爆]]的攻击时，混乱阈值前移{0}。」
    //   ⇒ 只有**造成引爆的攻击**(技能带 burst_tremor)才触发；原先"任意受伤自动引爆"无原文支持。
    //   引爆链路: burst_tremor → triggerTremorBurst(阈值前移+变体处理+层数-1)。

    let totalLoss = hpLoss + rupDmg;
    if (totalLoss > 0) {
        // ★★★ prevent_death: 锁1血 ★★★
        if (defender.currentHp - totalLoss <= 0) {
            window.triggerEvents('prevent_death', defender, attacker, { lethalDamage: totalLoss });
        }
        defender.currentHp -= totalLoss;
        // ★★★ 累计失去体力 (本场战斗) —— 供 Wiki「本场战斗自身每累计失去体力上限10%的体力，
        //   使本技能的攻击/防御等级+1(最多+6，以触发时的体力上限为基准)」这类词条使用 ★★★
        defender._hpLostTotal = (defender._hpLostTotal || 0) + totalLoss;
        if(defender.currentHp <= 0) {
            window.triggerEvents('prevent_death', defender, attacker, { lethalDamage: totalLoss, hp: defender.currentHp });
            // ★★★ [痛觉阻断]: 受到致命伤害时不会使生命值低于1 ★★★
            if (window.getStatusVal(defender, 'pain_block') > 0) {
                defender.currentHp = 1;
                log(`[痛觉阻断] ${defender.displayName||defender.name} 生命值锁定为1`, 'warn');
            } else if (defender.currentHp <= 0) defender.currentHp = 0;
        }
        
        const style = isCrit ? "color:#ff0; font-size:1.1em;" : (isHeads ? "color:#fe8;" : "color:#f66;");
        log(`${coinMode() === 'single' ? '命中' : isHeads?"正面":"反面"} <span style="${style}">${finalDmg}</span> 伤害${clashCount>0?` (拼点增伤+${Math.round(clashBonus*100)}%)`:''}`, 'ally');
        window.triggerEvents('on_hit_taken', defender, attacker);
        checkStaggerThresholds(defender);
    }
    
    if (defender.currentHp <= 0) handleKill(attacker, defender);
    return totalLoss;
}

function resolveAttackVsEvade(atkSkill, attacker, evSkill, evader) {
    // ★★★ N06-2 复查修复 (任务#11): "攻击 vs 闪避" 仍是**单方面攻击** (目标未与攻击者拼点,
    //   只是用守备技能应对) —— 但下面的 rollSkill() 会清掉 _oneSidedAction (那是为真拼点设计的)。
    //   此处按路径显式置位, 保证恐慌·暗算的"单方面攻击 +10%"不丢失。★★★
    attacker._oneSidedAction = true;
    // ★ P5: 闪避路径原先**完全没有**硬币条记录 ⇒「攻击 vs 闪避」时界面看不到硬币。
    attacker._coinBarCoins = [];
    const _evType = (sk, idx) => {
        const c = sk && sk.coins && sk.coins[idx];
        return (c && c.isIndestructible) ? 'indestructible'
             : (c && c.severed) ? 'severed'
             : (c && c.coinType === 'minus') ? 'red' : 'normal';
    };
    const _evRecord = (idx, side) => {
        (attacker._coinBarCoins = attacker._coinBarCoins || []).push({
            side: side || 'heads', type: _evType(atkSkill, idx), destroyed: false, shatter: false
        });
        if (window.coinVisualRecord) window.coinVisualRecord({ unit: attacker.name, coins: attacker._coinBarCoins });
    };
    let evCoins = evSkill.coinCount;
    for (let i = 0; i < atkSkill.coinCount; i++) {
        if (!isAlive(evader)) break;
        const cIdx = i; 
        const coinData = atkSkill.coins ? atkSkill.coins[cIdx] : null;
        checkBleed(attacker);

        if (evCoins <= 0) {
            applyDamage(atkSkill, attacker, evader, i, false, 0, false, cIdx); 
            if(coinData) processCoinEffects(coinData, false, attacker, evader, false, 0, cIdx); 
            _evRecord(cIdx, 'heads');
            continue;
        }

        const atkRes = rollSkill(atkSkill, attacker, evader, 1, false, cIdx);
        const evRes = rollSkill(evSkill, evader, attacker, 1, true, 0); 
        log(`闪避判定: ${atkRes.val} vs ${evRes.val}`, 'warn');

        if (evRes.val >= atkRes.val) {
            log(`${evader.name} 闪避成功`, 'info');
            window.triggerEvents('on_evade_success', evader, attacker);
        } else {
            log(`闪避失败`, 'warn');
            evCoins--;
            applyDamage(atkSkill, attacker, evader, i, false, 0, false, cIdx);
            if(coinData) processCoinEffects(coinData, false, attacker, evader, false, 0, cIdx);
        }
        _evRecord(cIdx, (atkRes.sides && atkRes.sides[0]) || 'heads');
    }
}

// ★★★ 官方通用增减益: 最终威力修正 (本回合内, 威力提升/虚弱 + 按伤害类型/罪孽 + 守备类) ★★★
function statusFinalPowerMod(unit, skill, isDefSkill) {
    const P = window.getStatusPotency;
    const t = (skill && skill.dmgType) || '', a = (skill && skill.affinity) || '';
    let m = 0;
    m += P(unit, 'power_up') - P(unit, 'power_down');                       // 威力提升/威力降低(虚弱)
    m += P(unit, t + '_power_up') - P(unit, t + '_power_down');             // 斩/突/打威力提升/降低
    m += P(unit, a + '_power_up') - P(unit, a + '_power_down');             // 七罪孽威力提升/降低
    if (isDefSkill) m += P(unit, 'endurance') - P(unit, 'breach');          // 忍耐/破绽 (守备技能威力)
    return m;
}
// 拼点威力修正 (仅拼点时生效: 拼点威力提升/降低)
function statusClashPowerMod(unit) {
    const P = window.getStatusPotency;
    return P(unit, 'clash_power_up') - P(unit, 'clash_power_down');
}
// 硬币威力按加减算类型的增减 (加算硬币强化/弱化, 减算硬币强化/弱化)
function coinTypePowerMod(unit, isMinusCoin) {
    const P = window.getStatusPotency;
    return isMinusCoin
        ? P(unit, 'minus_coin_boost') - P(unit, 'minus_coin_drop')
        : P(unit, 'plus_coin_boost') - P(unit, 'plus_coin_drop');
}

// ★ 技能硬币的加算/减算符号 (Wiki: 变动值 +N / -N); 任一枚为 minus 即视为减算技能
function coinSignOf(skill) {
    if (!skill || !skill.coins || !skill.coins.length) return '+';
    return skill.coins.some(c => c && c.coinType === 'minus') ? '-' : '+';
}

// Distribution of the actual roll, preserving whether any tails occurred.
function addMass(map, key, p) {
    if (p) map.set(key, (map.get(key) || 0) + p);
}
function clashDistribution(base, powers, p, penalty, budget) {
    let allHeads = base, headMass = 1, tails = new Map();
    for (const power of powers) {
        if ((budget.left -= tails.size + 1) < 0) return null;
        const next = new Map();
        for (const [v, mass] of tails) {
            addMass(next, v + power, mass * p);
            addMass(next, v, mass * (1-p));
        }
        addMass(next, allHeads, headMass * (1-p));
        headMass *= p;
        allHeads += power;
        tails = next;
    }
    const result = new Map();
    for (const [v, mass] of tails) addMass(result, Math.max(0,v-penalty), mass);
    addMass(result, Math.max(0,allHeads), headMass);
    return [...result].sort((a,b)=>a[0]-b[0]);
}
function compareRolls(left, right) {
    let i=0, lower=0, win=0, tie=0;
    for (const [v,p] of left) {
        while (i<right.length && right[i][0]<v) lower+=right[i++][1];
        win+=p*lower;
        if (i<right.length && right[i][0]===v) tie+=p*right[i][1];
    }
    return [win, Math.max(0,1-win-tie), tie];
}
function oddsSnapshot(u,s) {
    const statuses={...u.statuses};
    for (const key of ['bleed','paralyze']) if (statuses[key]) statuses[key]={...statuses[key]};
    return {...u,statuses,currentHp:u.currentHp??Infinity,_currentSkill:s,_turnDefenseSkill:null,_panicTails:false};
}
function oddsCost(u) {
    const bleed=u.statuses.bleed;
    if (bleed?.potency>0) {
        const mult=Number(u.flags?.dmgTakenMult);
        u.currentHp-=mult>0 && mult!==1 ? Math.round(bleed.potency*mult) : bleed.potency;
        if (--bleed.count<=0) bleed.potency=0;
    }
    u.currentHp-=window.panicFxOf?.(u)?.clashHpCost||0;
}
function oddsText(p) {
    const v=Math.max(0,Math.min(100,p*100));
    if (v>1e-10 && v<0.005) return '<0.01%';
    if (v>99.995 && v<100-1e-10) return '>99.99%';
    return v.toFixed(2)+'%';
}
function oddsBadge(win,lose,conditional=false) {
    win=Math.min(1,Math.max(0,win));
    const draw=Math.max(0,1-win-lose);
    const tone=win<0.5 ? 'risk-'+Math.min(9,Math.floor(win*20)) : win>0.50000000001?'favoured':'even';
    return {win,lose,draw,conditional,label:oddsText(win),cls:'chance-'+tone,
        title:'按当前技能和状态计算 · 胜 '+oddsText(win)+' · 负 '+oddsText(lose)+' · 无胜负 '+oddsText(draw)+
        (conditional?' · 未预演额外联动或自定义条件':'')};
}
// Complete clash at the current snapshot. Each loss advances one coin even for
// indestructible/severed coins. A tie consumes one of the engine's 99 attempts.
window.estimateClashOdds = function(sa,ua,sb,ub) {
    if (!sa || !sb || !ua || !ub || !clashEnabled() || coinMode()==='single') return null;
    const na=sa.coinCount, nb=sb.coinCount;
    if (![na,nb].every(n=>Number.isInteger(n)&&n>=1&&n<=100)) return null;
    const a=oddsSnapshot(ua,sa),b=oddsSnapshot(ub,sb);
    const budget={left:180000}, cacheA=new Map(),cacheB=new Map();
    const tracked=new Set(['paralyze','bleed']);
    let conditional=false;
    // Only deterministic local status changes can be advanced without firing
    // the live event bus (which can spend resources, log and mutate allies).
    function effects(s) {
        const read=list=>(list||[]).filter(e=>e?.trigger==='on_clash_win').filter(e=>{
            const p=e.params||{};
            if (['gain_status_next_turn','mod_damage_mult'].includes(e.action)) return false;
            if (['gain_status','apply_status'].includes(e.action) && p.status_id &&
                (!e.condition || e.condition.type==='none') &&
                (!p.potency_mode || p.potency_mode==='fixed') && (!p.count_mode || p.count_mode==='fixed') &&
                ![p,e].some(o=>o.per_skill_max || o.per_turn_max)) {
                tracked.add(p.status_id);
                if (p.count_base) conditional=true;
                return true;
            }
            conditional=true;
            return false;
        });
        const base=read(s.effects);
        return Array.from({length:s.coinCount},(_,i)=>base.concat(read(s.coins?.[i]?.effects)));
    }
    const ea=effects(sa),eb=effects(sb);
    const copy=u=>{
        const statuses={...u.statuses};
        for(const id of tracked) if(statuses[id]) statuses[id]={...statuses[id]};
        return {...u,statuses};
    };
    function advance(list,winner,loser) {
        for (const e of list) {
            const p=e.params;
            window.addStatus(e.action==='gain_status'?winner:loser,p.status_id,p.potency_base||0,p.count_base||0,true);
        }
    }
    const signature=u=>Array.from(tracked,id=>{
        const st=u.statuses[id];
        return st ? st.potency+':'+st.count : '';
    }).join('/');
    const roll=(cache,s,u,t,n,key)=>{
        if (!cache.has(key)) cache.set(key,rollSkill(s,u,t,n,isDef(s),s.coinCount-n,budget));
        return cache.get(key);
    };
    function consume(u,n) {
        if (window.getStatusPotency(u,'paralyze')>0 && window.getStatusVal(u,'paralyze')>0) {
            if ((u.statuses.paralyze.count-=n)<=0) u.statuses.paralyze.potency=0;
        }
    }
    let win=0,lose=0,states=[{x:na,y:nb,l:a,r:b,mass:1}];
    for (let round=0;round<99 && states.length;round++) {
        const next=new Map();
        for (const {x,y,l,r,mass} of states) {
            if ((budget.left-=10)<0) return null;
            oddsCost(l); oddsCost(r);
            if (l.currentHp<=0 || r.currentHp<=0) continue;
            const sig=signature(l)+'|'+signature(r);
            const left=roll(cacheA,sa,l,r,x,x+'|'+sig),right=roll(cacheB,sb,r,l,y,y+'|'+sig);
            if (!left || !right) return null;
            const [w,loss,tie]=compareRolls(left,right);
            consume(l,x); consume(r,y);
            function step(i,j,p) {
                if (!p) return;
                if (!j) {win+=mass*p; return;}
                if (!i) {lose+=mass*p; return;}
                const one=copy(l),two=copy(r);
                if (i<x) advance(eb[nb-y],two,one);
                if (j<y) advance(ea[na-x],one,two);
                const key=[i,j,one.currentHp,two.currentHp,signature(one),signature(two)].join('|');
                const prior=next.get(key);
                if (prior) prior.mass+=mass*p;
                else next.set(key,{x:i,y:j,l:one,r:two,mass:mass*p});
            }
            step(x,y-1,w); step(x-1,y,loss);
            if (coinMode()!=='fixed' || window.getStatusVal(l,'paralyze') || window.getStatusVal(r,'paralyze')) step(x,y,tie);
        }
        states=Array.from(next.values());
    }
    return oddsBadge(win,lose,conditional);

};

function rollSkill(skill, unit, target, coins, isDef, startCoinIdx = 0, preview = null) {
    let modClash = (unit.tempModifiers && unit.tempModifiers.mod_clash_power) || 0;
    // ★ 2026-10-12 复核(任务#4): Wiki《过热（我方）》原文 ——
    //   「基础攻击技能的拼点威力-(总计消耗的[虎标弹]与[猛虎标弹]数之和/2)(最多-10)」
    //   (unit._ammoConsumedTotal = 本场该单位累计消耗的弹药数, 消耗点已有累计)
    if (unit.statuses && unit.statuses.overheat && unit.statuses.overheat.count > 0
        && skill && skill.type === 'attack') {
        modClash -= Math.min(10, Math.floor((unit._ammoConsumedTotal || 0) / 2));
    }

    // ★★★ 修复：攻击/防御等级差影响拼点值 (含技能自带等级修正) ★★★
    // ★★★ Wiki《攻击等级》: 拼点时, 攻击等级更高一方的拼点点数获得
    //     "双方攻击等级差值 / 3" 的追加值(向下取整); 较低一方不因此被扣点。★★★
    // ★★★ N04 修正 (Wiki《技能与拼点》pageid「技能与拼点」, 见 wiki-cache/技能与拼点-counter修正值.md):
    //     「防御/闪避/强化防御类型守备技能…受双方技能**防攻等级差值**的修正补点，
    //       而**反击和强化反击**类型守备技能的最终点数则**使用双方攻击等级差值**进行修正补点」
    //     「反击技能在进行回击时，其最终威力使用双方的攻击等级差值进行修正补点」
    //   ⇒ 等级差按"正在拼点的技能类型"分流：
    //        counter  → 攻击等级 对 攻击等级（修正值在 offenseOffset 上，原本被 skillDefense 丢掉）
    //        guard 等 → 防御等级 对 攻击等级（维持原状）
    let levelContrib = 0;
    if (target && battleRules().levelScaling) {
        const _defSkill = defSkillOf(target);
        const _selfIsCounter = skill && skill.type === 'counter';
        const _defIsCounter = _defSkill && _defSkill.type === 'counter';
        const lvDiff = isDef
            ? (_selfIsCounter
                ? skillOffense(unit, skill) - skillOffense(target, target._currentSkill || getTeamSkill(target))
                : skillDefense(unit, skill) - skillOffense(target, target._currentSkill || getTeamSkill(target)))
            : skillOffense(unit, skill) - (_defIsCounter ? skillOffense(target, _defSkill) : skillDefense(target, _defSkill));
        levelContrib = Math.max(0, Math.floor(lvDiff / 3));
    }

    // ★★★ 官方通用增减益: 拼点威力提升/降低 + 最终威力类状态 ★★★
    // ★★★ 通用增益减益接线 (Wiki 常见词条) ★★★
    //   base_power_up/down = 基础威力提升/降低; coin_power_up/down = 硬币威力提升/降低。
    //   这两族此前只定义在 STATUS_TYPES 里, 引擎从不读取 (僵尸状态), 现在接进拼点与伤害两条路径。
    const _basePowMod = (window.getStatusPotency(unit, 'base_power_up') || 0) - (window.getStatusPotency(unit, 'base_power_down') || 0);
    const _coinPowMod = (window.getStatusPotency(unit, 'coin_power_up') || 0) - (window.getStatusPotency(unit, 'coin_power_down') || 0);
    let val = skill.basePower + _basePowMod + modClash + statusClashPowerMod(unit) + statusFinalPowerMod(unit, skill, isDef) + levelContrib
              + ((window.panicFxOf && window.panicFxOf(unit) && window.panicFxOf(unit).clashPowerFlat) || 0);
    // ★★★ 恐慌·呈血 (Wiki 原文): 「若目标带有流血，则使自身的拼点威力+2；
    //     若目标未带有流血，则使自身的拼点威力-2」(命中回血那一半需改命中流程, 暂未覆盖) ★★★
    const _bsFx = (window.panicFxOf && window.panicFxOf(unit) && window.panicFxOf(unit).clashVsBleed) || 0;
    if (_bsFx && target) {
        const _bleed = Math.max(window.getStatusVal ? (window.getStatusVal(target, 'bleed') || 0) : 0,
                                window.getStatusPotency ? (window.getStatusPotency(target, 'bleed') || 0) : 0);
        val += _bleed > 0 ? _bsFx : -_bsFx;
    }
    let prob = 50 + coinBias(unit) + (window.getStatusPotency(unit, 'mod_heads_prob') || 0);
    // ★★★ N06-2 复查修复 (任务#11): 原先在此清除 _oneSidedAction —— 但 rollSkill 同时被
    //   "闪避应对"(resolveAttackVsEvade) 调用, 而"攻击 vs 闪避"仍是单方面攻击, 会被误清。
    //   现改由 resolveOneSided / resolveAttackVsEvade 在结算入口按路径显式推导, 此处不再清除。★★★
    // ★★★ 恐慌: 苍白恐慌 / 噪音恐慌 = 所有硬币朝向必定是反面 ★★★
    if (window.panicAllCoinsTails && window.panicAllCoinsTails(unit)) prob = -1;
    
    // ★★★ 麻痹(Paralyze)检测：强制反面 ★★★
    const paralyzePot = window.getStatusPotency ? window.getStatusPotency(unit, 'paralyze') : 0;
    const paralyzeCnt = window.getStatusVal ? window.getStatusVal(unit, 'paralyze') : 0;
    const forceTails = paralyzePot > 0 && paralyzeCnt > 0;
    
    // ★ P5: 记录每枚硬币的正/反 (供硬币条可视化, 不改变掷点逻辑)
    const sides = [];
    for(let i=0; i<coins; i++) {
        const currentIdx = startCoinIdx + i;
        const coinData = (skill.coins && skill.coins[currentIdx]) ? skill.coins[currentIdx] : null;
        const isMinusCoin = coinData && coinData.coinType === 'minus';
        let power = (coinData && coinData.coinPower !== undefined) ? coinData.coinPower : skill.coinPower;

        // ★★★ 加/减算硬币的强化与弱化 (按硬币类型分别生效) ★★★
        power = Math.max(0, power + coinTypePowerMod(unit, isMinusCoin) + _coinPowMod);
        
        if (coinData && coinData.lostInClash) {
            power = 1;
        }

        if (preview) { sides.push(isMinusCoin ? -power : power); continue; }
        // 麻痹状态下硬币强制反面（消耗1层麻痹），否则正常投掷
        if (forceTails) {
            if (unit.statuses && unit.statuses.paralyze) {
                unit.statuses.paralyze.count--;
                if (unit.statuses.paralyze.count <= 0) unit.statuses.paralyze.potency = 0;
            }
            // 反面: 不贡献硬币威力
            unit._panicTails = true;
            sides.push('tails');
        } else if (coinMode() === 'fixed' ? prob >= 0 : Math.random() * 100 < prob) {
            // ★★★ Wiki《技能与拼点》: 最终威力 = 基础威力 + (正面硬币数 × 硬币威力)。
            //     减算硬币的硬币威力是负值, 正面时按负值计入; 反面一律不计入。★★★
            val += isMinusCoin ? -power : power;
            sides.push('heads');
        } else {
            unit._panicTails = true;   // 该枚硬币为反面
            sides.push('tails');
        }
    }
    // ★★★ 恐慌·抑郁 (Wiki 原文): 「若拼点时硬币掷出过反面，则本次拼点威力-1」/ 陷入恐慌 -3 ★★★
    const _depPen = (window.panicFxOf && window.panicFxOf(unit) && window.panicFxOf(unit).clashPenaltyOnTails) || 0;
    if (preview) {
        const p=forceTails ? 0 : coinMode()==='fixed' ? Number(prob>=0) : Math.max(0,Math.min(1,prob/100));
        return clashDistribution(val,sides,p,_depPen,preview);
    }
    if (_depPen && unit._panicTails) val -= _depPen;
    unit._panicTails = false;
    return { val: Math.max(0, val), sides };
}

// 辅助函数
function processClashWinEffects(skill, coinIdx, winner, loser) {
    if (skill.effects) {
        skill.effects.forEach(e => {
            if (e.trigger === 'on_clash_win' && window.checkCondition(e.condition, 0, 0, winner, loser)) {
                window.executeAction(e, winner, loser);
            }
        });
    }
    if (skill.coins && skill.coins[coinIdx] && skill.coins[coinIdx].effects) {
        skill.coins[coinIdx].effects.forEach(e => {
            if (e.trigger === 'on_clash_win' && window.checkCondition(e.condition, 0, 0, winner, loser)) {
                window.executeAction(e, winner, loser);
            }
        });
    }
}

function processSkillEffects(skill, trigger, u, t, baseCtx) {
    if (!skill.effects) return;
    // ★★★ 同一批效果共用 context: 消耗量/剩余硬币数等可在词条间传递 ★★★
    const ctx = baseCtx || {};
    skill.effects.forEach(e => {
        // ★★★ 必须把 ctx 传进 checkCondition —— 否则"读取本次消耗量/刚获得的状态"这类
        //   依赖上下文的条件下永远不成立 (consumed_amount / gained_status 等)。★★★
        if (e.trigger === trigger && window.checkCondition(e.condition, 0, 0, u, t, ctx)) {
            window.executeAction(e, u, t, ctx);
        }
    });
}

function checkIndestructible(skill, idx, unit) {
    if (skill && skill.coins && skill.coins[idx] && skill.coins[idx].isIndestructible) return true;
    // ★★★ Wiki《心-天退星》(pageid 52920) 原文:
    //   「"二连斩-爆"与"三连击-爆"的最后一枚硬币转化为[不可摧毁的硬币]」
    //   注: `unit` 是可选参数 —— 该规则依单位身上的状态判定, 而"不可摧毁"本身是硬币属性,
    //       因此把单位上下文作为第三参数传入 (调用点均已补上)。
    if (unit && unit.statuses && unit.statuses.heart_heaven && skill && skill.coins && skill.coins.length > 0
        && idx === skill.coins.length - 1) {
        const _nm = String(skill.name || '');
        if (_nm.includes('二连斩') || _nm.includes('三连击')) return true;
    }
    return false;
}
function coinIsSevered(skill, idx) { return !!(skill && skill.coins && skill.coins[idx] && skill.coins[idx].severed); }
// ★★★ 攻击容量 (Wiki《攻击容量》pageid 7549) ★★★
//   原文: 「技能的**初始**攻击容量与**最终**攻击容量不同，后者代表技能在获得其他效果加成后的
//          最终攻击容量」「1个可被选中的行动槽都代表1个行动槽容量」——
//          本模拟器每单位只有 1 个行动槽，所以"容量 W"等价于"至多命中 W 个单位"。
//   初始容量 = skill.attackWeight；最终容量 = 初始 + 本次行动中 mod_attack_weight 的加成。
function attackCapacityOf(unit, skill) {
    const base = Number(skill && skill.attackWeight);
    const bonus = Number(unit && unit._finalAttackWeight) || 0;
    return Math.max(1, Math.round((base > 0 ? base : 1) + bonus));
}
window.attackCapacityOf = attackCapacityOf;
function markCoinLost(skill, idx) { if (skill.coins && skill.coins[idx]) skill.coins[idx].lostInClash = true; }
function resetIndestructibleState(skill) { if (skill && skill.coins) skill.coins.forEach(c => c.lostInClash = false); }
function hasIndestructibleCoin(skill) { return skill && skill.coins && skill.coins.some(c => c.isIndestructible); }
function triggerTremorBurst(target, factor) { 
    if (!isAlive(target)) return;
    const tremPot = window.getStatusPotency(target, 'tremor');
    const tremCnt = window.getStatusVal(target, 'tremor');
    if (tremPot <= 0 || tremCnt <= 0) return;
    
    // 检查震颤变体
    const variants = ['tremor_reverb','tremor_decay','tremor_fracture','tremor_sear'];
    let activeVariant = null;
    for (const vid of variants) {
        if (window.getStatusVal(target, vid) > 0) { activeVariant = vid; break; }
    }
    
    const shiftAmount = Math.floor(tremPot * factor);
    target.thresholdShift = (target.thresholdShift || 0) + shiftAmount;
    
    if (activeVariant === 'tremor_reverb') {
        const vPot = window.getStatusPotency(target, 'tremor_reverb');
        target.currentHp -= vPot;
        if(target.currentHp < 0) target.currentHp = 0;
        log(`[${window.statusName('tremor_reverb')}] ${vPot}怠惰伤害 + 阈值前移${shiftAmount}`, 'warn');
        target.statuses.tremor_reverb.count--;
    } else if (activeVariant === 'tremor_decay') {
        log(`[${window.statusName('tremor_decay')}] 阈值前移${shiftAmount}`, 'warn');
        target.statuses.tremor_decay.count--;
    } else if (activeVariant === 'tremor_fracture') {
        log(`[${window.statusName('tremor_fracture')}] 阈值前移${shiftAmount}`, 'warn');
        target.statuses.tremor_fracture.count--;
        if (tremPot + tremCnt >= 20 && target.staggerLevel) {
            target.staggerLevel++;
            log(`[${window.statusName('tremor_fracture')}] 加深混乱 → 混乱+${target.staggerLevel}`, 'warn');
        }
    } else if (activeVariant === 'tremor_sear') {
        const burnPot = window.getStatusPotency(target, 'burn');
        const searDmg = Math.floor((tremPot + burnPot) / 2);
        target.currentHp -= searDmg;
        if(target.currentHp < 0) target.currentHp = 0;
        if (target.statuses && target.statuses.burn && target.statuses.burn.count > 0) {
            target.statuses.burn.count--;
        }
        log(`[${window.statusName('tremor_sear')}] ${searDmg}暴怒伤害 + 阈值前移${shiftAmount}`, 'warn');
        target.statuses.tremor_sear.count--;
    } else {
        log(`[${window.statusName('tremor')}] 混乱阈值前移 ${shiftAmount}`, 'warn');
    }
    
    window.triggerEvents('on_burst_tremor', target, null);
    checkStaggerThresholds(target);
    
    // ★★★ 更正(2026-09-14): Wiki《默尔索拇指东部指挥官IIII》原文逐字为
    //   「使其[震颤]引爆，并使其[震颤]层数**减少1层**」——是"减少1层"，不是"减为1层"。
    //   原实现写 count = 1（任何层数都直接改成1），属**误引原文**，会让层数莫名暴跌。★★★
    if (target.statuses && target.statuses.tremor) {
        target.statuses.tremor.count = Math.max(0, target.statuses.tremor.count - 1);
        if (target.statuses.tremor.count <= 0) target.statuses.tremor.potency = 0;
    }
    // 变体层数归零时清除
    for (const vid of variants) {
        if (target.statuses && target.statuses[vid] && target.statuses[vid].count <= 0) {
            target.statuses[vid].potency = 0;
        }
    }
}
function rollSpeed(unit) { unit.currentSpeed = Math.max(1, Math.floor(Math.random() * ((unit.speedMax||5) - (unit.speedMin||2) + 1)) + (unit.speedMin||2)); }
function checkStaggerSkip(unit) {
    if (unit.isStaggered) { log(`${unit.displayName||unit.name} 混乱跳过`, 'warn'); return true; }
    // ★★★ 恐慌 (Wiki《理智值》默认恐慌): 陷入恐慌的单位该回合**无法行动** ★★★
    //   2026-09-29 用户实测裁决: 原实现只认 helpless/selfharm 两个类型 → 其余类型(含未配置)
    //   恐慌状态挂着但照样行动, 体感「恐慌=无」。改为**通用拦截** —— 默认恐慌=无法行动;
    //   类型特定的附加行为 (PANIC_FX[type].panic) 由 applyPanicTurnStart 等处另行结算。
    if (battleRules().moraleSystem && unit.type !== 'ABNO' && unit.statuses && unit.statuses.panic_full) {
        log(`${unit.displayName||unit.name} 陷入恐慌，本回合无法行动`, 'warn');
        return true;
    }
    return false;
}
// ★ 2026-09-29: 挂 window 供验证器直接测试恐慌「无法行动」通用拦截
window.checkStaggerSkip = checkStaggerSkip;
function processTurnStart(unit, target) { unit._turnDefenseSkill = null; unit._coinDmgMod = 0;
    unit._cancelledThisTurn = false;   // ★ 轮 76: 每回合开始清除"本回合已取消"标记
    // ★★★ Wiki 1091303:「…**该回合期间**使自身的理智值维持为-44点」→ 每回合开始时解除保命锚点 ★★★
    unit._spHoldActive = false;
    triggerAllEvents('turn_start', unit, target); if (window.applyPanicTurnStart) window.applyPanicTurnStart(unit); if (unit.nextTurnStatuses) { for (let id in unit.nextTurnStatuses) { const s = unit.nextTurnStatuses[id]; window.addStatus(unit, id, s.potency, s.count); } unit.nextTurnStatuses = {}; } }
function processTurnEnd(unit, target) { 
    // ★★★ 周期结算: 由状态自身的 settle 轴决定 (如烧伤 = 回合结束按强度造成伤害) ★★★
    settlePeriodic(unit, target);
    triggerAllEvents('turn_end', unit, target); 
    unit.shield = 0; 
    unit._perTurnCounters = {}; // ★★★ 重置每回合计数器 ★★★
    // ★★★ 援护防御回合结束强制清除 ★★★
    if (unit.statuses && unit.statuses.cover_defense) {
        unit.statuses.cover_defense.count = 0;
        unit.statuses.cover_defense.potency = 0;
    }
    // ★★★ 弹药自动换弹: 仅对"具备弹药机制"的单位生效 ★★★
    //   Wiki《默尔索 插翅虎》原文的触发条件三选一:
    //     ① 本场战斗中自身**首次装备了守备技能**  ② **消耗了自身所有[虎标弹]**  ③ **自身陷入混乱**
    //   (原实现漏了 ③ —— 补: 由插翅虎被动在 on_stagger 时置标记 staggeredThisBattle)
    if (hasAmmoSkill(unit) && ((unit._firstGuardUsed && unit.statuses && unit.statuses.tiger_bullet !== undefined)
            || (unit.statuses && unit.statuses.tiger_bullet && unit.statuses.tiger_bullet.count <= 0)
            || (unit.flags && unit.flags.staggeredThisBattle)) && !unit._reloaded) {
        unit._reloaded = true;
        unit._autoReloaded = true;
        if (unit.statuses.tiger_bullet) { unit.statuses.tiger_bullet.count = 0; unit.statuses.tiger_bullet.potency = 0; }
        // ★ 2026-10-12 复核(任务#4): Wiki《过热（我方）》原文「自身获得[猛虎标弹]时，解除本效果」
        //   —— 换弹是当前唯一获得猛虎标弹的路径, 在此解除过热。
        if (unit.statuses.overheat) { unit.statuses.overheat.count = 0; unit.statuses.overheat.potency = 0; }
        window.addStatus(unit, 'fierce_bullet', 0, 8);
        window.addStatus(unit, 'heaven_retreat', 0, 1);
        log(`${unit.displayName||unit.name} 装填8猛虎标弹+天退星${unit._overheated ? ' (过热解除)' : ''}`, 'info');
    }
    // ★★★ 混乱解除: 通用逻辑 (下方统一处理), 此处不再与弹药装填耦合 ★★★
    // (原 984-992 行将"混乱解除"硬绑弹药装填, 导致任何混乱单位被错误套上弹药 → 已移除)
    // 猛虎标弹耗尽→过热: 仅弹药单位
    // ★★★ 监工修复(09-14): 原判定要求 statuses.fierce_bullet **对象存在**且 count<=0 ——
    //   但消耗到 0 时该状态对象已被清除, 条件永不成立 → 过热从未触发。
    //   改为"已被换弹(_reloaded) 且当前没有猛虎标弹"即视为耗尽。★★★
    if (hasAmmoSkill(unit) && unit._reloaded && !unit._overheated
        && (!unit.statuses || !unit.statuses.fierce_bullet || unit.statuses.fierce_bullet.count <= 0)) {
        unit._overheated = true;
        // ★ 2026-10-12 复核(任务#4): Wiki desc2 原文是「**下回合**使自身获得[过热（我方）]」——
        //   原实现当回合末直接 addStatus, 早了一个回合。改为 nextTurnStatuses (下回合开始时落地)。
        //   能消耗[猛虎标弹]的只有攻击技能(超绝), 原文"使用基础攻击技能消耗"限定自然满足。
        if (!unit.nextTurnStatuses) unit.nextTurnStatuses = {};
        unit.nextTurnStatuses.overheat = { potency: 0, count: 1 };
        log(`${unit.displayName||unit.name} 猛虎标弹耗尽 → 下回合获得[过热]`, 'warn');
    }
    // 天退星→心-天退星: 累计消耗≥8, 仅弹药单位
    //   ★ 监工修复(09-14): 判据由 battleGlobals.totalAmmoConsumed(每回合重建, 只统计单回合)
    //     改为 unit._ammoConsumedTotal(单位累计, 每场战斗克隆时归零) —— 原文要求"自身累计消耗"。
    if (unit.statuses && unit.statuses.heaven_retreat && unit.statuses.heaven_retreat.count > 0
        && (Number(unit._ammoConsumedTotal) || 0) >= 8 && hasAmmoSkill(unit)) {
        unit.statuses.heaven_retreat.count = 0;
        window.addStatus(unit, 'heart_heaven', 0, 1);
        log(`${unit.displayName||unit.name} 天退星 → 心-天退星!`, 'info');
    }
    decayStatus(unit);
    unit.turnStatusDamageTaken = 0; 
    if (unit.isStaggered) {
        unit.isStaggered = false; unit.staggerLevel = 0; unit.thresholdShift = 0;
        log(`${unit.displayName||unit.name} 从混乱中恢复`, 'info');
        // ★★★ 修复: 混乱解除此前只重置标记, 从未 fire 事件 ——
        //     《TRIGGERS》里登记的 on_stagger_recover / on_stagger_end 因此永久失效
        //     (例: 橘雪莉「大魔女的诅咒」的 [混乱恢复时 +10 魔女因子] 从不触发)。★★★
        triggerAllEvents('on_stagger_recover', unit, null);
        triggerAllEvents('on_stagger_end', unit, null);
    }
    // ★★★ 恐慌时限 (Wiki《理智值》): 未携带其他 E.G.O 的罪人进入的是「默认恐慌」,
    //     *进入默认恐慌状态一回合后* 解除该状态, 且 理智值变为初始值 0 点。
    //     缺了这一步会让 -45 理智的单位永久无法行动(整场锁死)。★★★
    if (window.applyPanicTurnEnd) window.applyPanicTurnEnd(unit);
    if (battleRules().moraleSystem && unit.statuses && unit.statuses.panic_full) {
        unit._panicTurns = (unit._panicTurns || 1) - 1;
        if (unit._panicTurns <= 0) {
            delete unit.statuses.panic_full;
            if (unit.statuses.panic_low) delete unit.statuses.panic_low;
            unit.currentSp = 0;
            unit._panicTurns = 0;
            log(`${unit.displayName||unit.name} 解除恐慌（默认恐慌持续一回合），理智值重置为 0`, 'warn');
        }
    }
}
// ★★★ 周期结算 (settle.trigger === 'periodic'): 目前烧伤属于此类 ★★★
function settlePeriodic(unit, target) {
    for (const id in unit.statuses) {
        const rt = window.getStatusRuntime ? window.getStatusRuntime(id) : null;
        if (!rt || rt.settle.trigger !== 'periodic') continue;
        const st = unit.statuses[id];
        const f = rt.settle.formula || { source: 'potency' };
        const raw = (f.source === 'count') ? (st.count || 0) : (st.potency || 0);
        let amount = Math.floor(raw * (Number(f.multiplier) || 1));
        // 状态伤害同样受"受到的伤害-X%"影响 (不含固定伤害)
        const tm2 = (unit.flags && Number(unit.flags.dmgTakenMult) > 0) ? Number(unit.flags.dmgTakenMult) : 1;
        if (tm2 !== 1) amount = Math.round(amount * tm2);
        if (amount <= 0) continue;
        unit.currentHp -= amount;
        if (unit.currentHp < 0) unit.currentHp = 0;
        unit.turnStatusDamageTaken += amount;
        triggerAllEvents('on_status_damage_taken', unit, target);
        log(`[${window.statusName(rt.id)}]受到 ${amount} 伤害`, 'warn');
    }
}

// ★★★ 衰减: 由状态自身的 decay 轴决定, 不再按 category 写死 ★★★
function decayStatus(unit) {
    for (let id in unit.statuses) {
        const st = unit.statuses[id];
        const rt = window.getStatusRuntime ? window.getStatusRuntime(id) : null;
        const mode = rt ? rt.decay.mode : 'count_per_turn';
        const amount = rt ? (rt.decay.amount === undefined ? 1 : rt.decay.amount) : 1;
        const potencyOn = rt ? rt.dims.potency.on : true;
        const countOn = rt ? rt.dims.count.on : true;
        const prevCount = st.count;
        const prevPotency = st.potency;
        const expire = () => {
            const ended = countOn ? prevCount > 0 && st.count <= 0 : potencyOn && prevPotency > 0 && st.potency <= 0;
            if (!ended || !rt) return;
            const events = (window.getStatusDef(id)?.events || []).filter(e => e.trigger === 'onExpire');
            if (!rt.onExpire && !events.length) return;
            log(`[${window.statusName(rt.id)}] ${unit.displayName||unit.name} 的效果解除`, 'warn');
            const context = {status_id:id, previousCount:prevCount, previousPotency:prevPotency, reason:'turn_end'};
            if (rt.onExpire) window.executeAction(rt.onExpire, unit, null, context);
            // Only the status that expired fires; other active statuses must not receive its expiration.
            for (const ev of events) if (window.checkCondition(ev.condition, prevCount, prevPotency, unit, null, context)) window.executeAction(ev, unit, null, context);
        };

        // ★★★ 回合结束的特殊结算 (如[充能力场]→转化为[充能]并解除) ★★★
        if (rt && rt.turnEnd && st.count > 0) {
            const te = rt.turnEnd;
            if (te.to) {
                const gain = Math.floor(st.count * (te.perCount || 1));
                window.addStatus(unit, te.to, 0, gain);
                log(`[${window.statusName(rt.id)}] ${unit.displayName||unit.name} 获得 ${gain} 层 [${window.statusName(te.to)}]`, 'info');
            }
            if (te.removeShield) {
                const granted = (unit._statusShield && unit._statusShield[id]) || 0;
                unit.shield = Math.max(0, (unit.shield || 0) - granted);
                if (unit._statusShield) unit._statusShield[id] = 0;
            }
            if (te.removeSelf) { st.count = 0; if (potencyOn) st.potency = 0; expire(); continue; }
        }

        if (mode === 'clear_turn_end') {
            if (potencyOn) st.potency = 0;
            if (countOn) st.count = 0;
        } else if (mode === 'clear_potency') {
            st.potency = 0;
            if (countOn && st.count <= 0) st.count = 0;
        } else if (mode === 'count_per_turn') {
            if (countOn && st.count > 0) {
                st.count -= amount;
                if (st.count <= 0) { st.count = 0; if (potencyOn) st.potency = 0; }
            }
        }
        // mode === 'none' → 不衰减 (储备资源/标记)

        // ★★★ 状态解除时触发 (如[痛觉阻断]: 解除时使该单位立刻阵亡) ★★★
        expire();
        // ★★★ 清理 0/0 空壳状态 (防止残留与"看似未消去"的观感) ★★★
        // ★★★ 修复: normalizeStatusDef 不透传 isGlobal, 导致 rt.isGlobal 恒为 undefined,
        //     「全局资源(血宴)不会因 0/0 被当作空壳删除」这条规则从不生效。
        //     这里直接回落到原始定义兜底, 不动归一化管线以免影响其它状态。★★★
        const _rawDef = window.getStatusDef ? window.getStatusDef(id) : null;
        if ((st.potency || 0) <= 0 && (st.count || 0) <= 0 && !(rt && rt.isGlobal) && !(_rawDef && _rawDef.isGlobal)) {
            delete unit.statuses[id];
        }
    }
}
function handleKill(k,v) { log(`<span class="log-icon iu2-c-enemy">${window.icon('skull')}</span><strong>${v.name} 阵亡!</strong>`, 'warn');
    triggerAllEvents('on_kill', k, v);
    if (k) triggerAllEvents('on_target_killed', k, v);
    // ★★★ #34 SP 经济数据驱动化 (2026-09-29) ★★★
    //   ① 击杀+10 不再硬编码 —— on_kill 已在上面派发(k=击杀者, t=受害者), 由击杀者 spRules 的
    //     「击杀敌方单位时，若击杀的敌方单位等级不低于自身，则增加10」规则结算 (等级门槛用
    //     formula 条件 target.level >= self.level, Wiki《理智值》基础增加条件第2条)。
    //   ② 友方击杀+5: 对击杀者的**其他幸存友方**各派发一次 on_ally_kill
    //     (u=旁观友方, t=受害者; Wiki 基础增加条件第3条「若友方单位击杀的敌方单位
    //     等级不低于自身等级，则增加5」)。k 为 null(自杀)时跳过。
    if (k) {
        const _kTeam = (window.allyTeam || []).includes(k) ? (window.allyTeam || []) : (window.enemyTeam || []);
        _kTeam.forEach((a) => { if (a && a !== k && isAlive(a)) window.triggerEvents('on_ally_kill', a, v, { killer: k }); });
    }
    // ★★★ #34 on_ally_death 重定义 ★★★
    //   旧实现只 fire 在**阵亡者本人**身上(u=v)且全库零消费方 —— 等于死触发器。
    //   Wiki《理智值》基础减少条件「友方单位阵亡时，若该友方单位等级不低于自身等级，
    //   根据等级差相应减少(基础值为10, 根据等级差相应增加10)」的承担者是**幸存友方**:
    //   改为对 v 的每个幸存队友各派发一次 (u=幸存者, t=阵亡者 —— 表达式读 target.level 算等级差)。
    const _vTeam = (window.allyTeam || []).includes(v) ? (window.allyTeam || [])
                 : ((window.enemyTeam || []).includes(v) ? (window.enemyTeam || []) : []);
    _vTeam.forEach((a) => { if (a && a !== v && isAlive(a)) window.triggerEvents('on_ally_death', a, v); });
    // ★★★ #21 词表补齐 T-01: on_death「阵亡时」(自身/载体) ★★★
    //   死亡单位自身派发 (k=击杀者, 可为 null——kill_self 自杀路径 handleKill(null,u))。
    //   覆盖库表 10+ 行: 泄愤对象/罪孽缠身/视线（良秀）/遗留的意志「自身阵亡时…」、
    //   葬花针/超亚光蓄能「带有本效果的单位阵亡时…」。kill_self 也走 handleKill → 全死亡路径覆盖。
    triggerAllEvents('on_death', v, k); }
function initUnitState(u) { if (typeof u.staggerThresholds === 'string') { u.currentThresholds = u.staggerThresholds.split(/[,，\s]+/).map(s => parseInt(s.trim())).filter(n => !isNaN(n)).sort((a,b) => b-a); } else if (Array.isArray(u.staggerThresholds)) { u.currentThresholds = [...u.staggerThresholds].map(Number).sort((a,b)=>b-a); } else { u.currentThresholds = []; } u.shield=0; u.tempModifiers={}; u.thresholdShift=0; u._perSkillCounters = {}; u._perTurnCounters = {}; u._perBattleCounters = {}; u._reloaded = false; u._autoReloaded = false; u._overheated = false; u._firstGuardUsed = false; u._chaosImmune = false; u._spHoldUsed = false; u._spHoldActive = false; }
function checkBleed(u) { if (!isAlive(u)) return; const pot = window.getStatusPotency(u, 'bleed'); if (pot > 0) { let dmg = pot; const tm=(u.flags&&Number(u.flags.dmgTakenMult)>0)?Number(u.flags.dmgTakenMult):1; if(tm!==1) dmg=Math.round(dmg*tm); u.currentHp -= dmg; u.statuses.bleed.count--; if (u.statuses.bleed.count <= 0) u.statuses.bleed.potency = 0; log(`[流血] ${u.displayName||u.name} -${dmg}`, 'warn'); } }
function checkPoiseCrit(u) { const pot = window.getStatusPotency(u, 'poise'); const cnt = window.getStatusVal(u, 'poise'); if (pot > 0 && cnt > 0 && Math.random()*100 < pot*5) { u.statuses.poise.count--; return true; } return false; }
function checkStaggerThresholds(u) { if (!battleRules().thresholdStagger || !u || !u.currentThresholds || !u.currentThresholds.length) return; const effectiveThresholds = u.currentThresholds.map(t => t + (u.thresholdShift || 0)); const crossed = effectiveThresholds.filter(t => u.currentHp <= t).length; if (crossed > (u.staggerLevel||0)) { u.staggerLevel = crossed; applyStagger(u); } }
function applyStagger(u) { if (!u.isStaggered && !u._chaosImmune) { u.isStaggered = true; log(`${u.displayName||u.name} 陷入混乱!`, 'warn'); window.triggerEvents('on_stagger', u); } }
function triggerAllEvents(t,u,tgt,ctx) { window.triggerEvents(t,u,tgt,ctx); }
function isDef(s) { return s.subtype === 'enhanced' && ['guard','counter'].includes(s.type); }
function isAlive(u) { return u.currentHp > 0; }
// ★★★ 单位是否具备弹药机制 (有弹药技能/弹药被动 或 已拥有弹药状态) ★★★
function hasAmmoSkill(u) {
    if (!u || !u.skills) return false;
    // 1) 任一技能带 ammoType / ammoCost>0
    const sHas = u.skills.some(s => s.ammoType || Number(s.ammoCost) > 0);
    if (sHas) return true;
    // 2) 被动里有战斗开始装填弹药 或 依赖弹药状态的被动
    const pHas = (u.passives || []).some(p => (p.effects || []).some(e =>
        (e.action === 'gain_status' && (e.params?.status_id === 'tiger_bullet' || e.params?.status_id === 'fierce_bullet')) ||
        (e.condition && (e.condition.status_id === 'tiger_bullet' || e.condition.status_id === 'fierce_bullet'))
    ));
    if (pHas) return true;
    // 3) 有弹药技能/弹药被动 且 当前已拥有弹药状态 (防止被错误装填的单位被误判为弹药单位)
    if (sHas && u.statuses && (u.statuses.tiger_bullet || u.statuses.fierce_bullet)) return true;
    return false;
}
function sleep(ms) { return playbackSpeed === 0 ? Promise.resolve() : new Promise(r=>setTimeout(r,ms/playbackSpeed)); }
function getSkill(u,id) { return u.skills[document.getElementById(id)?.value || 0]; }
// ★★★ 获取单位选择的技能 (优先用户选择，否则按"基础技能组"自动选择) ★★★
function getTeamSkill(u, selected = u._selectedSkill) { 
    if (!u.skills || u.skills.length === 0) return null;
    // ★★★ 显式「无技能」(_selectedSkill === -1) → 本回合真的不行动 ★★★
    //   不能再兜底到 skills[0]，否则"无技能"会被静默当成"用技能1"（用户实测的 bug）。
    //   注意与 null/undefined 区分：那两者是「自动选择」，走下面的兜底。
    if (selected === -1) return null;
    if (selected !== undefined && selected !== null && u.skills[selected]) {
        return u.skills[selected];
    }
    // 基础技能组切换 (如魔女化: 用减算组; 否则用加算组)
    if (u.baseSkillGroups) {
        const witch = window.getStatusVal(u, 'witch_yukari') > 0;
        const group = witch ? (u.baseSkillGroups.witch || u.baseSkillGroups.default) : (u.baseSkillGroups.default || u.baseSkillGroups.witch);
        if (group && group.length) {
            // 该组内按技能池随机 (原著为随机填充, 此处按技能数量加权)
            const pick = group[(u._baseSkillTick = ((u._baseSkillTick || 0) + 1)) % group.length];
            if (u.skills[pick]) return u.skills[pick];
        }
    }
    return u.skills[0]; 
}
// ★★★ 获取单位选择的目标 ★★★
function getUnitTarget(attacker, enemyTeam, selected = attacker._selectedTarget) {
    // ★★★ [反驳]: 带有反驳的单位, 技能目标被改为施加者 (可无视速度) ★★★
    if (attacker && attacker.statuses && attacker.statuses.refute && attacker.statuses.refute.count > 0) {
        const src = attacker.statuses.refute.source;
        if (src && isAlive(src)) return src;
    }
    if (selected !== undefined && selected !== null && enemyTeam[selected] && isAlive(enemyTeam[selected])) {
        return enemyTeam[selected];
    }
    // 默认：对方速度最高的存活单位
    const validTargets = enemyTeam.filter(u => isAlive(u));
    if (validTargets.length === 0) return null;
    // ★★★ 通用词条接线: 攻击欲望 (aggro_up / aggro_down) ★★★
    //   既有的目标选择是"对方速度最高的存活单位"。攻击欲望提升/降低此前是僵尸状态,
    //   这里把它折算成目标排序上的权重 (1 点攻击欲望 ≈ 1 点速度), 让"更想被打的单位"更容易被选中。
    const _aggroScore = (u) => (u.currentSpeed || 0)
        + (window.getStatusPotency(u, 'aggro_up') || 0)
        - (window.getStatusPotency(u, 'aggro_down') || 0);
    return validTargets.reduce((a,b) => _aggroScore(a) > _aggroScore(b) ? a : b);
}
function handleClashWin(w, l, n) { log(`<span class="log-icon iu2-c-gold">${window.icon('trophy')}</span>${w.name} 拼点胜利`, 'ally');
    // ★★★ #34 SP 经济数据驱动化 (2026-09-29) ★★★
    //   拼点胜利+SP 不再硬编码 —— on_clash_win 带 {clash_count:n}(拼点回合数)派发,
    //   由胜者 spRules 的「拼点胜利后根据拼点次数按比例增加(基础值为10, 从第二次拼点起,
    //   每次拼点增加20%)」规则结算 —— 表达式 10+(n-1)*2 与原硬编码数值**完全一致**, 行为不变。
    //   (Wiki《理智值》基础增加条件第1条, seedSpBaseRules 预置; clamps/阈值仍在 adjustSP。)
    triggerAllEvents('on_clash_win', w, l, { clash_count: n || 1 });
    // ★★★ 恐慌·拼点触发型 (Wiki 原文): 荆棘「拼点胜利时，使自身获得1层伤害强化」★★★
    const _pfx = window.panicFxOf ? window.panicFxOf(w) : null;
    if (_pfx && _pfx.onClashWinDmgUp && window.addStatus) {
        window.addStatus(w, 'dmg_up', _pfx.onClashWinDmgUp, 0);
        if (window.log) window.log(`${w.name} [荆棘] 拼点胜利 → 伤害强化 +${_pfx.onClashWinDmgUp}`, 'info');
    }
    // ★★★ 恐慌·拼点触发型: 憎恶「拼点胜利时，下回合使自身获得1层攻击等级提升」★★★
    if (_pfx && _pfx.onClashWinUp && window.addStatusNext) {
        window.addStatusNext(w, 'attack_up', _pfx.onClashWinUp, 0);
        if (window.log) window.log(`${w.name} [憎恶] 拼点胜利 → 下回合攻击等级提升 +${_pfx.onClashWinUp}`, 'info');
    } }
function doRetaliate(skill, u, t, coins) { log(`<span class="log-icon iu2-c-d8963c">${window.icon('swap')}</span>反击`, 'warn'); resolveOneSided(skill, u, t, coins, 0, false, true); }
function handleStandardGuard(s, u, t) { if(s.type==='guard' && (s.subtype!=='enhanced' || !clashEnabled()) && !u.isStaggered) { u._chaosImmune = true; const defContrib = battleRules().levelScaling ? (u.defenseLevel || 0) - (t ? (t.offenseLevel || 0) : 0) : 0; const roll = s.basePower + defContrib; u.shield = (u.shield||0) + Math.max(0, roll); log(`${u.displayName||u.name} [普通防御] 获得护盾: ${Math.max(0, roll)}`, 'info'); } }
function processCoinEffects(c, h, u, t, isCrit, damage, coinIdx, onlyTrigger, baseCtx) {
    if (!c.effects) return;
    // ★★★ 同一枚硬币的效果共用 context ★★★
    const ctx = baseCtx || { damage: damage || 0, coin_index: coinIdx };
    if (baseCtx) ctx.damage = damage || 0;
    c.effects.forEach(e => {
        // 伤害修正类已在伤害计算前处理, 此处跳过避免重复
        if (e.action === 'mod_coin_dmg') return;
        if (onlyTrigger && e.trigger !== onlyTrigger) return;
        let m = false;
        if (e.trigger === 'on_hit') m = true;
        else if (e.trigger === 'on_heads_hit' && h) m = true;
        else if (e.trigger === 'on_tails_hit' && !h) m = true;
        else if (e.trigger === 'on_crit_hit' && isCrit) m = true;
        else if (e.trigger === 'on_reuse_hit') m = (onlyTrigger === 'on_reuse_hit');
        if (m && window.checkCondition(e.condition, 0, 0, u, t, ctx)) window.executeAction(e, u, t, ctx);
    });
}
// ★★★ 播报文本美化: 关键词高亮 (伤害/护盾/理智/状态/拼点) ★★★
function prettifyLog(m) {
    if (typeof m !== 'string') return m;
    let s = m;
    // 拼点标记
    s = s.replace(/\[Clash\]\s*拼点:/g, '<span class="lg-clash">⚔ 拼点:</span>');
    s = s.replace(/\[Clash\]/g, '<span class="lg-clash">⚔</span>');
    s = s.replace(/Clash (\d+):/g, '<span class="lg-clash-num">第$1轮</span>');
    // 伤害数字
    s = s.replace(/(-?\d+) 伤害/g, '<span class="lg-dmg">$1 伤害</span>');
    s = s.replace(/追加(\d+)点固定伤害/g, '追加<span class="lg-dmg">$1</span>点固定伤害');
    // 护盾
    s = s.replace(/护盾吸收 (\d+)/g, '护盾吸收 <span class="lg-shield">$1</span>');
    s = s.replace(/获得护盾: (\d+)/g, '获得护盾: <span class="lg-shield">$1</span>');
    s = s.replace(/获得护盾 (\d+)/g, '获得护盾 <span class="lg-shield">$1</span>');
    // 理智
    s = s.replace(/恢复 (\d+) 理智/g, '恢复 <span class="lg-heal">$1</span> 理智');
    s = s.replace(/失去 (\d+) 理智/g, '失去 <span class="lg-sploss">$1</span> 理智');
    // 状态名 [xxx] 高亮 (跳过已有标签内容)
    s = s.replace(/\[([^\][<>]{1,10})\]/g, function(_, name) {        if (/^(Clash|Retal|重复使用)$/.test(name)) return '<span class="lg-clash">[' + name + ']</span>';
        return '<span class="lg-status">[' + name + ']</span>';
    });
    // ★★★ 英文/占位符兜底 (2026-09-28) ★★★
    //   目的: 即使将来新代码又拼了英文 id 或 wiki 编号占位符, 也不会出现在玩家眼前。
    s = s.replace(/\{\d+\}/g, '');                  // 库表 desc 的 {0}/{1} 编号占位符残留
    s = s.replace(/\bundefined\b/g, '未知');         // 状态缺 name 等导致的 undefined
    const _EN_LABEL = { 'Tremor': '震颤', 'Tremor-Reverb': '震颤-回响', 'Tremor-Decay': '震颤-崩坏',
                        'Tremor-Fracture': '震颤-裂痕', 'Tremor-Sear': '震颤-灼热',
                        'Cover': '援护拦截', 'Retal': '反击' };
    s = s.replace(/\b(Tremor(?:-[A-Za-z]+)?|Cover|Retal)\b/g, (mm) => _EN_LABEL[mm] || mm);
    // 回归哨兵: 仍有裸露的英文 id (如 [tiger_bullet]) → 告警便于定位 (不阻断)
    const _leak = s.match(/\[[a-z][a-z0-9_]*(?:-[A-Za-z]+)?\]/);
    if (_leak) console.warn('[log-i18n] 疑似英文 id 泄漏到战斗日志:', _leak[0], '←', m);
    return s;
}
function log(m,t) { if (window.appendBattleLog) { window.appendBattleLog(prettifyLog(m), t); return; } const d=document.getElementById('combat-log'); if(d) { const cls = t==='ally'?'log-ally':t==='enemy'?'log-enemy':t==='warn'?'log-warn':t==='turn'?'log-turn':'log-info'; d.insertAdjacentHTML('beforeend', `<div class="log-entry ${cls}"><span class="log-text">${prettifyLog(m)}</span></div>`); d.scrollTop = d.scrollHeight; } }
window.clearCombatLog = function() { if (window.resetBattleLog) window.resetBattleLog(false); const d = document.getElementById('combat-log'); if (d) d.innerHTML = ''; if (window.resetCoinBar) window.resetCoinBar(); }
function clearLog() { const d=document.getElementById('combat-log'); if(d) d.innerHTML=''; }