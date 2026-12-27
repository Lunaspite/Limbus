/* 首页面板：只配置战斗流程。完整模式就是旧战斗，不创建另一套简化界面。 */
(function () {
    'use strict';
    const panel = document.getElementById('battle-rules');
    if (!panel || !window.getBattleRules) return;
    const key = 'limbus_battle_rules_v1';
    const preset = document.getElementById('rule-preset');
    const controls = Array.from(panel.querySelectorAll('[data-rule]'));
    const presets = window.getBattleRulePresets();
    const names = {full:'完整规则',sequential:'独立行动',classic:'经典回合制',team:'阵营轮替',custom:'自定义规则'};
    const modeNames = {coins:'随机硬币多段',fixed:'固定多段',single:'单次命中'};
    const orderNames = {randomSpeed:'随机先手',fixedSpeed:'固定先手',allyFirst:'我方先行',enemyFirst:'敌方先行'};
    const descriptions = {
        full:'完整机制全部开启，与你熟悉的原战斗一致。',
        sequential:'每个单位按固定速度独立行动，保留多段攻击、状态、抗性和守备。',
        classic:'按固定速度依次结算技能基础威力，保留技能级效果、物理抗性及守备。',
        team:'按编队顺序先结算我方，再结算敌方；无需互相拼点。',
        custom:'当前组合已经直接应用于原战斗内核；可随时恢复完整规则。'
    };
    try { const saved = localStorage.getItem(key); if (saved) window.setBattleRules(JSON.parse(saved)); } catch (_) { /* storage unavailable */ }
    function match(rules) {
        return Object.keys(presets).find(p => Object.keys(rules).every(k => rules[k] === presets[p][k])) || 'custom';
    }
    function save() { try { localStorage.setItem(key, JSON.stringify(window.getBattleRules())); } catch (_) { /* storage unavailable */ } }
    window.refreshBattleRuleUI = function () {
        const rules = window.getBattleRules();
        const running = window.isBattleRoundRunning();
        const name = match(rules);
        preset.value = name;
        preset.disabled = running;
        controls.forEach(el => {
            const k = el.dataset.rule;
            if (el.type === 'checkbox') el.checked = rules[k]; else el.value = rules[k];
            el.disabled = running || (k === 'clash' && rules.hitMode === 'single') ||
                (k === 'moraleCoinBias' && (rules.hitMode !== 'coins' || !rules.moraleSystem));
        });
        document.getElementById('rule-summary').textContent = names[name]+' · '+modeNames[rules.hitMode]+' · '+(rules.clash?'拼点':orderNames[rules.order]);
        document.getElementById('rule-description').textContent = descriptions[name] + (rules.hitMode === 'single' ? '（不执行硬币专属触发器。）' : '');
        const battlefield = document.getElementById('battlefield');
        battlefield.classList.toggle('rules-no-coins', rules.hitMode === 'single');
        battlefield.classList.toggle('rules-no-clash', !rules.clash);
        battlefield.classList.toggle('rules-no-morale', !rules.moraleSystem);
        battlefield.classList.toggle('rules-no-threshold', !rules.thresholdStagger);
        battlefield.classList.toggle('rules-no-affinity-resources', !rules.affinityResources);
        const start = document.getElementById('start-round-btn');
        start.disabled = running;
        start.textContent = running ? '回合结算中…' : rules.clash ? '开始拼点' : '执行回合';
        document.getElementById('rule-demo').disabled = running;
    };
    preset.addEventListener('change', () => {
        if (presets[preset.value]) { window.setBattleRules(presets[preset.value]); save(); if (window.resetCoinBar) window.resetCoinBar(); }
        window.refreshBattleRuleUI();
        if (window.renderTeamPanels) window.renderTeamPanels();
    });
    controls.forEach(el => el.addEventListener('change', () => {
        const rules = window.getBattleRules();
        rules[el.dataset.rule] = el.type === 'checkbox' ? el.checked : el.value;
        if (window.setBattleRules(rules)) { save(); if (window.resetCoinBar) window.resetCoinBar(); }
        window.refreshBattleRuleUI();
        if (window.renderTeamPanels) window.renderTeamPanels();
    }));
    document.getElementById('rule-nav').addEventListener('click', () => { panel.open = true; });
    if (location.hash === '#battle-rules') panel.open = true;
    // 原创、非商业角色的中立测试数据，沿用原编辑器字段；用户主动点击时写入新增记录。
    document.getElementById('rule-demo').addEventListener('click', () => {
        if (window.isBattleRoundRunning()) return;
        if ((window.allyTeam.length || window.enemyTeam.length) && !confirm('替换当前编队为原创示例？单位库及已有自定义内容不会删除。')) return;
        const skill = (name, basePower, coinPower, coinCount) => ({
            name, type:'attack', subtype:'normal', dmgType:'blunt', affinity:'wrath',
            basePower, coinPower, coinCount, attackWeight:1, effects:[],
            coins:Array.from({length:coinCount},()=>({coinType:'plus', effects:[]}))
        });
        const unit = (name, baseHp, speed, power, hit) => ({
            name, type:'ABNO', level:1, baseHp, hpGrowth:1, speedMin:speed, speedMax:speed,
            offenseOffset:0, defenseVar:0, staggerThresholds:[], resistances:{slash:1,pierce:1,blunt:1},
            sinResistances:{}, passives:[], skills:[skill('基础攻击', power,2,hit),skill('强力攻击',power+3,3,hit)]
        });
        const data = [unit('演示 · 哨站守卫',100,5,10,3),unit('演示 · 巡逻机关',120,3,8,2)];
        const indices = data.map(u => {
            const i = window.unitDatabase.findIndex(x => x.name === u.name);
            if (i >= 0) return i;
            window.calculateStats(u); window.unitDatabase.push(u);
            return window.unitDatabase.length-1;
        });
        if (window.saveData) window.saveData();
        window.clearTeams();
        window.addToTeam('ally', indices[0]); window.addToTeam('enemy', indices[1]);
        window.renderTeamPanels();
        if (window.resetCoinBar) window.resetCoinBar();
        window.log('已载入原创示例编队。可在单位编辑器修改数据，再切换不同规则对比结果。','turn');
    });
    window.refreshBattleRuleUI();
})();
