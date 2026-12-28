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
            el.value = String(rules[k]);
            el.disabled = running || (k === 'clash' && rules.hitMode === 'single') ||
                (k === 'moraleCoinBias' && (rules.hitMode !== 'coins' || !rules.moraleSystem));
        });
        document.getElementById('rule-summary').textContent = orderNames[rules.order]+' · '+hitNames[rules.hitMode]+' · '+(rules.clash?'拼点':'独立结算')+(rules.multipleActions?' · 多行动槽':'')+(rules.outfits?' · 时装':'');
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
        window.renderBattleStage?.();
    }
    document.getElementById('rule-reset').addEventListener('click', () => apply(window.getDefaultBattleRules()));
    controls.forEach(el => el.addEventListener('change', () => {
        const rules = window.getBattleRules();
        rules[el.dataset.rule] = typeof rules[el.dataset.rule] === 'boolean' ? el.value === 'true' : el.value;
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
    for (const side of ['ally','enemy']) {
        document.getElementById(`${side}-sinner-filter`)?.addEventListener('change', () => window.refreshUnitPicker(side));
        document.getElementById(`${side}-unit-sort`)?.addEventListener('change', () => window.refreshUnitPicker(side));
    }
    window.refreshUnitPicker?.('ally');
    window.refreshUnitPicker?.('enemy');
    window.loadExistingRoster = function (silent = false) {
        if (window.isBattleRoundRunning()) return;
        if ((window.allyTeam.length || window.enemyTeam.length) && !silent && !confirm('恢复默认编队？单位库内容不会删除。')) return;
        window.clearTeams();
        window.populateExistingTeams();
        window.renderTeamPanels();
        if (window.resetCoinBar) window.resetCoinBar();
        if (window.allyTeam.length && window.enemyTeam.length) {
            window.log(window.isEnemyRosterUnit(window.enemyTeam[0]) ? '已从单位库选用已标记的敌人。' : '已载入既有单位进行双方对战。','turn');
        } else {
            window.log('请从现有单位库选择双方单位。','turn');
        }
    };
    document.getElementById('rule-demo').addEventListener('click', () => window.loadExistingRoster());
    window.refreshBattleRuleUI();
})();
