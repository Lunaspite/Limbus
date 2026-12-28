/* 首页规则配置：独立开关 + 互斥选项；不替换原战斗界面。 */
(function () {
    'use strict';
    const panel = document.getElementById('battle-rules');
    if (!panel || !window.getBattleRules) return;
    const key = 'limbus_battle_rules_v1';
    const controls = Array.from(panel.querySelectorAll('[data-rule]'));
    const hitNames = {coins:'随机硬币',fixed:'固定多段',single:'单次命中'};
    const orderNames = {randomSpeed:'随机速度',fixedSpeed:'均值速度',allyFirst:'我方先行',enemyFirst:'敌方先行'};
    try { const saved = localStorage.getItem(key); if (saved) window.setBattleRules(JSON.parse(saved)); } catch (_) { /* storage unavailable */ }
    function save() { try { localStorage.setItem(key, JSON.stringify(window.getBattleRules())); } catch (_) { /* storage unavailable */ } }
    window.refreshBattleRuleUI = function () {
        const rules = window.getBattleRules();
        const running = window.isBattleRoundRunning();
        controls.forEach(el => {
            const k = el.dataset.rule;
            el.checked = el.type === 'checkbox' ? rules[k] : rules[k] === el.value;
            el.disabled = running || (k === 'clash' && rules.hitMode === 'single') ||
                (k === 'moraleCoinBias' && (rules.hitMode !== 'coins' || !rules.moraleSystem));
        });
        document.getElementById('rule-summary').textContent = orderNames[rules.order]+' · '+hitNames[rules.hitMode]+' · '+(rules.clash?'拼点':'独立结算');
        document.getElementById('rule-clash-note').textContent = rules.hitMode === 'single' ? '单次命中不支持硬币拼点。' : '可独立关闭，不影响多段攻击。';
        document.getElementById('rule-morale-note').textContent = !rules.moraleSystem ? '需先启用理智系统。' : rules.hitMode !== 'coins' ? '仅随机硬币可受理智概率影响。' : '';
        document.getElementById('rule-description').textContent = running ? '当前回合已锁定规则。' : (rules.manualSpeed ? '已指定速度的单位优先使用手动值；其他单位仍按所选顺序规则结算。' : '速度由行动顺序规则决定，可在单位编辑器调整上下限。') + (rules.hitMode === 'single' ? ' 单次命中停用硬币专属事件。' : '');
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
        document.getElementById('rule-reset').disabled = running;
    };
    function apply(rules) {
        if (window.setBattleRules(rules)) { save(); if (window.resetCoinBar) window.resetCoinBar(); }
        window.refreshBattleRuleUI();
        if (window.renderTeamPanels) window.renderTeamPanels();
    }
    document.getElementById('rule-reset').addEventListener('click', () => apply(window.getDefaultBattleRules()));
    controls.forEach(el => el.addEventListener('change', () => {
        if (el.type === 'radio' && !el.checked) return;
        const rules = window.getBattleRules();
        rules[el.dataset.rule] = el.type === 'checkbox' ? el.checked : el.value;
        apply(rules);
    }));
    document.getElementById('rule-nav').addEventListener('click', () => { panel.open = true; });
    if (location.hash === '#battle-rules') panel.open = true;
    const speed = document.getElementById('playback-speed');
    try { const value = localStorage.getItem('limbus_playback_speed'); if (value !== null && ['0','0.5','1','2','4'].includes(value)) speed.value = value; } catch (_) {}
    window.setBattlePlaybackSpeed(Number(speed.value));
    speed.addEventListener('change', () => {
        window.setBattlePlaybackSpeed(Number(speed.value));
        try { localStorage.setItem('limbus_playback_speed',speed.value); } catch (_) {}
    });
    document.getElementById('enemy-only').addEventListener('change', () => window.renderTeamPanels());
    // 只复用用户已有单位库的敌人；未导入时用既有原创测试数据，不假称官方数值。
    window.loadRuleDemo = function (silent = false) {
        if (window.isBattleRoundRunning()) return;
        if ((window.allyTeam.length || window.enemyTeam.length) && !silent && !confirm('替换当前编队？单位库内容不会删除。')) return;
        const skill = (name, basePower, coinPower, coinCount) => ({
            name, type:'attack', subtype:'normal', dmgType:'blunt', affinity:'wrath',
            basePower, coinPower, coinCount, attackWeight:1, effects:[],
            coins:Array.from({length:coinCount},()=>({coinType:'plus', effects:[]}))
        });
        const unit = (name, baseHp, speed, power, hit, enemy) => ({
            name, type:'ABNO', level:1, baseHp, hpGrowth:1, speedMinBase:speed, speedMaxBase:speed,
            offenseOffset:0, defenseVar:0, staggerThresholds:[], resistances:{slash:1,pierce:1,blunt:1},
            sinResistances:{}, passives:[], isEnemy:enemy, demoUnit:true, skills:[skill('基础攻击', power,2,hit),skill('强力攻击',power+3,3,hit)]
        });
        const pick = window.unitDatabase.findIndex(u => window.isEnemyRosterUnit(u) && !u.demoUnit && !u.name.startsWith('演示 ·'));
        const data = [unit('演示 · 哨站守卫',100,5,10,3,false),unit('演示 · 巡逻机关',120,3,8,2,true)];
        function ensure(u) {
            const i = window.unitDatabase.findIndex(x => x.name === u.name);
            if (i >= 0) return i;
            window.calculateStats(u); window.unitDatabase.push(u);
            return window.unitDatabase.length-1;
        }
        const indices = [ensure(data[0]), pick >= 0 ? pick : ensure(data[1])];
        if (window.saveData) window.saveData();
        window.clearTeams();
        window.addToTeam('ally', indices[0]); window.addToTeam('enemy', indices[1]);
        window.renderTeamPanels();
        if (window.resetCoinBar) window.resetCoinBar();
        window.log(pick >= 0 ? '已使用单位库中已标记的敌人。' : '单位库暂无已标记的敌人，使用原创测试敌人；可通过数据管理导入自己的敌人数据。','turn');
    };
    document.getElementById('rule-demo').addEventListener('click', () => window.loadRuleDemo());
    window.refreshBattleRuleUI();
})();
