/**
 * js/editor_system.js - Ver 99.0 (Stability)
 * 保持编辑器逻辑稳定，支持最新的核心功能
 */

// ==========================================================
// 1. 战斗界面逻辑 (Battle UI) - v2.0 团队版
// ==========================================================

window.resetCombat = function() {
    if (window.isBattleRoundRunning?.()) return;
    const slotPlans = [window.allyTeam||[],window.enemyTeam||[]].map(team => team.map(u => ({
        _outfit:u._outfit,_actionSlotCount:u._actionSlotCount,_selectedSkill:u._selectedSkill,_selectedTarget:u._selectedTarget,
        _selectedTargetSlot:u._selectedTargetSlot,_actionSlots:JSON.parse(JSON.stringify(u._actionSlots||[]))
    })));
    const speedOverrides = [window.allyTeam||[],window.enemyTeam||[]].map(team => team.map(u => u._manualSpeed));
    // 保存当前编队中的单位索引
    const allyIndices = (window.allyTeam||[]).map(u => window.unitDatabase.indexOf(window.unitDatabase.find(db => db.name === u.name)));
    const enemyIndices = (window.enemyTeam||[]).map(u => window.unitDatabase.indexOf(window.unitDatabase.find(db => db.name === u.name)));
    // 清除并重新加载
    window.clearTeams();
    allyIndices.forEach(i => { if(i >= 0) window.addToTeam('ally', i); });
    enemyIndices.forEach(i => { if(i >= 0) window.addToTeam('enemy', i); });
    [window.allyTeam,window.enemyTeam].forEach((team,j) => team.forEach((u,i) => { Object.assign(u,slotPlans[j][i]); u._manualSpeed = speedOverrides[j][i]; if (window.getBattleRules?.().manualSpeed && Number.isInteger(u._manualSpeed)) u.currentSpeed = u._manualSpeed; }));
    if (window.saveTeamsState) window.saveTeamsState();
    renderTeamPanels();
    const d = document.getElementById('combat-log');
    if (window.resetBattleLog) { window.resetBattleLog(true); window.log("战斗已重置 · 全部单位恢复", "turn"); }
    else if(d) d.innerHTML = '<div class="log-entry log-turn">战斗已重置 · 全部单位恢复</div>';
    // ★ P5: 硬币条一并复位，避免上一场的硬币残留在界面上
    if (window.resetCoinBar) window.resetCoinBar();
}

window.clearAllTeams = function() {
    if (window.isBattleRoundRunning?.()) return;
    if (window.resetCoinBar) window.resetCoinBar();
    window.clearTeams();
    if (window.saveTeamsState) window.saveTeamsState();
    renderTeamPanels();
    const d = document.getElementById('combat-log');
    if (window.resetBattleLog) { window.resetBattleLog(true); window.log("编队已清空", "turn"); }
    else if(d) d.innerHTML = '<div class="log-entry log-turn">编队已清空</div>';
}

window.addToTeamFromSelect = function(side) {
    if (window.isBattleRoundRunning?.()) return;
    const sel = document.getElementById(`${side}-unit-select`);
    if (!sel || sel.value === '') return;
    const unit = window.addToTeam(side, parseInt(sel.value));
    if (unit && window.log) {
        const sideName = side === 'ally' ? '我方' : '敌方';
        window.log(`${sideName}加入: ${unit.displayName||unit.name}`, 'info');
    }
    renderTeamPanels();
    sel.value = '';
}

window.renderTeamPanels = function() {
    renderTeamSide('ally');
    renderTeamSide('enemy');
    window.refreshLogChoices?.();
    updateSinResourceDisplay();
}

// ============ 战斗UI辅助 (LC风格) ============

// SP 球体颜色: 0=深蓝, 越高越淡蓝, 越低越深红 (区间[-45,45])
window.spOrbColor = function(sp) {
    sp = Math.max(-45, Math.min(45, sp || 0));
    if (sp >= 0) {
        // 深蓝(#1d4e9e) → 淡蓝(#bfe3ff)
        const t = sp / 45;
        const r = Math.round(29 + (191 - 29) * t);
        const g = Math.round(78 + (227 - 78) * t);
        const b = Math.round(158 + (255 - 158) * t);
        return `rgb(${r},${g},${b})`;
    } else {
        // 深蓝(#1d4e9e) → 深红(#7a1414)
        const t = -sp / 45;
        const r = Math.round(29 + (122 - 29) * t);
        const g = Math.round(78 + (20 - 78) * t);
        const b = Math.round(158 + (20 - 158) * t);
        return `rgb(${r},${g},${b})`;
    }
}

// SP 球体 SVG (LC 理智量表风格)
window.spOrbSvg = function(sp) {
    const color = window.spOrbColor(sp);
    const pct = Math.max(0, Math.min(100, ((sp || 0) + 45) / 90 * 100));
    return `<svg class="sp-orb" viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="#0b0d14" stroke="#2a2a32" stroke-width="2.5"/>
        <circle cx="18" cy="18" r="15" fill="none" stroke="${color}" stroke-width="2.5"
            stroke-dasharray="${pct} 100" pathLength="100" transform="rotate(-90 18 18)" stroke-linecap="round"/>
        <circle cx="18" cy="18" r="11.5" fill="none" stroke="${color}" stroke-width="0.8" opacity="0.35"/>
        <text x="18" y="18.8" text-anchor="middle" dominant-baseline="middle" fill="${color}"
            font-size="10.5" font-weight="bold" font-family="ui-monospace,monospace">${sp>0?'+':''}${sp||0}</text>
    </svg>`;
}

// Preview and actual declarations use the same read-only interface as the battlefield.
function previewSlot(u,slot,foes) {
    return window.getBattleActionPlans(u,foes)[slot] || {};
}
function planName(x) { return x ? String(x.displayName || x.name || '未命名') : '无'; }
function planText(x) { return String(x).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
function autoPlanLabel(plan,kind) {
    if(kind==='skill'&&!plan.autoSkill)return '自动选择技能';
    if(kind==='target'&&!plan.autoTarget)return '指认: 自动';
    const value=kind==='skill'?plan.skill:plan.target;
    return (kind==='skill'?'自动技能':'自动目标')+' · '+(plan.locked?'':'预计 ')+planText(planName(value));
}
function planResult(plan) {
    const last=plan.last;
    if(!last || !(plan.autoSkill||plan.autoTarget))return '';
    const state=last.state==='cancelled'?'已取消':last.state==='skipped'?'未执行':'已结算';
    return '<small class="auto-plan-result">上轮'+state+'：'+planText(planName(last.skill))+
        (last.target?' → '+planText(planName(last.target)):'')+'</small>';
}
function slotChance(unit,slot,team,foes,rules) {
    if (!rules.clash || unit.currentHp<=0 || unit.isStaggered || !window.estimateClashOdds) return '';
    const mine=previewSlot(unit,slot,foes);
    if (!mine.skill) return '';
    const foe=mine.target;
    if (!foe || foe.isStaggered) return '';
    const count=rules.multipleActions?window.getUnitActionSlotCount(foe):1;
    for (let k=0;k<count;k++) {
        if (rules.multipleActions && Number.isInteger(mine.targetSlot) && mine.targetSlot!==k) continue;
        const opp=previewSlot(foe,k,team);
        if (!opp.skill || opp.target!==unit) continue;
        if (rules.multipleActions && Number.isInteger(opp.targetSlot) && opp.targetSlot!==slot) continue;
        const attack=s=>['attack','ego'].includes(s.type);
        if (!(attack(mine.skill) && (attack(opp.skill)||window.isDef(opp.skill)) ||
            attack(opp.skill) && window.isDef(mine.skill))) continue;
        const odds=window.estimateClashOdds(mine.skill,unit,opp.skill,foe);
        if (!odds) return '<span class="clash-chance">胜率待定</span>';
        const hint=(foe.displayName||foe.name)+(rules.multipleActions?' · 第'+(k+1)+'槽':'')+' · '+odds.title;
        return `<span class="clash-chance ${odds.cls}" title="${hint}">${odds.conditional?'条件胜率':'胜率'} ${odds.label}</span>`;
    }
    return '';
}

function renderActionSlotExtras(unit, side, idx, enemies, rules, plans=window.getBattleActionPlans(unit,enemies)) {
    if (!rules.multipleActions) return '';
    const count = window.getUnitActionSlotCount(unit);
    const disabled = window.isBattleRoundRunning?.() ? 'disabled' : '';
    function targetSlots(selection, targetIndex) {
        const max = Number.isInteger(targetIndex) && enemies[targetIndex] ? window.getUnitActionSlotCount(enemies[targetIndex]) : 6;
        return '<option value="">目标槽: 自动</option>' + Array.from({length:max},(_,i)=>`<option value="${i}" ${selection===i?'selected':''}>目标槽 ${i+1}</option>`).join('');
    }
    let html = `<label class="action-slot-count">行动槽 <select ${disabled} onchange="setUnitActionSlotCount('${side}',${idx},this.value)" aria-label="行动槽数量">${Array.from({length:6},(_,i)=>`<option value="${i+1}" ${count===i+1?'selected':''}>${i+1}</option>`).join('')}</select></label>
      <label class="action-slot-label">第 1 槽 <select ${disabled} aria-label="第1槽目标行动槽" onchange="setUnitSlotPlan('${side}',${idx},0,'targetSlot',this.value)">${targetSlots(unit._selectedTargetSlot,unit._selectedTarget)}</select></label>`;
    for (let slot=1;slot<count;slot++) {
        const plan=unit._actionSlots?.[slot-1] || {};
        const skills = '<option value="auto">'+autoPlanLabel(plans[slot],'skill')+'</option><option value="-1" '+(plan.skill===-1?'selected':'')+'>无技能</option>'+(unit.skills||[]).map((sk,i)=>`<option value="${i}" ${plan.skill===i?'selected':''}>${sk.displayName||sk.name}</option>`).join('');
        const targets = '<option value="">'+autoPlanLabel(plans[slot],'target')+'</option>'+enemies.map((enemy,i)=>`<option value="${i}" ${plan.target===i?'selected':''}>${enemy.displayName||enemy.name}</option>`).join('');
        html += `<div class="action-slot-plan"><span>第 ${slot+1} 槽 ${slotChance(unit,slot,side==='ally'?window.allyTeam:window.enemyTeam,enemies,rules)}</span>
          <select ${disabled} aria-label="第${slot+1}槽技能" onchange="setUnitSlotPlan('${side}',${idx},${slot},'skill',this.value)">${skills}</select>
          <select ${disabled} aria-label="第${slot+1}槽目标" onchange="setUnitSlotPlan('${side}',${idx},${slot},'target',this.value)">${targets}</select>
          <select ${disabled} aria-label="第${slot+1}槽目标行动槽" onchange="setUnitSlotPlan('${side}',${idx},${slot},'targetSlot',this.value)">${targetSlots(plan.targetSlot,plan.target)}</select>${planResult(plans[slot])}</div>`;
    }
    return html;
}
window.setUnitActionSlotCount = function(side, idx, value) {
    if (window.isBattleRoundRunning?.()) return;
    const u=(side==='ally'?window.allyTeam:window.enemyTeam)?.[idx];const n=Number(value);
    if (!u || !Number.isInteger(n) || n<1 || n>6) return;
    u._actionSlotCount=n;
    const foes = side==='ally'?window.enemyTeam:window.allyTeam;
    (foes||[]).forEach(f=>{
        if(f._selectedTarget===idx && f._selectedTargetSlot>=n) f._selectedTargetSlot=null;
        (f._actionSlots||[]).forEach(p=>{if(p&&p.target===idx&&p.targetSlot>=n)p.targetSlot=null;});
    });
    window.saveTeamsState?.();window.renderTeamPanels?.();
};
window.setUnitSlotPlan = function(side, idx, slot, field, value) {
    if (window.isBattleRoundRunning?.()) return;
    const team=side==='ally'?window.allyTeam:window.enemyTeam, foes=side==='ally'?window.enemyTeam:window.allyTeam;
    const u=team?.[idx];if(!u||!Number.isInteger(slot)||slot<0||slot>=window.getUnitActionSlotCount(u))return;
    if (!['skill','target','targetSlot'].includes(field) || (slot===0&&field!=='targetSlot')) return;
    const n=value===''||value==='auto'?null:Number(value);
    if(n!==null&&(!Number.isInteger(n)||(field==='skill'?(n< -1||n>=(u.skills||[]).length):field==='target'?(n<0||n>=(foes||[]).length):(n<0||n>=6))))return;
    if(slot===0)u._selectedTargetSlot=n;
    else {
        const slots=u._actionSlots||(u._actionSlots=[]);
        const p=slots[slot-1]||(slots[slot-1]={});
        p[field]=n;if(field==='target')p.targetSlot=null;
    }
    window.saveTeamsState?.();window.renderTeamPanels?.();
};

window.setStageSlotTarget = function(side,idx,slot,targetIndex,targetSlot=null) {
    if (window.isBattleRoundRunning?.() || !['ally','enemy'].includes(side)) return false;
    const team=side==='ally'?window.allyTeam:window.enemyTeam, foes=side==='ally'?window.enemyTeam:window.allyTeam;
    const u=team?.[idx], foe=foes?.[targetIndex], multi=window.getBattleRules().multipleActions;
    const count=multi?window.getUnitActionSlotCount(u):1, targetCount=multi?window.getUnitActionSlotCount(foe):1;
    if (!u || !foe || u.currentHp<=0 || foe.currentHp<=0 || !Number.isInteger(slot) || slot<0 || slot>=count ||
        !Number.isInteger(targetIndex) || targetIndex<0 || (targetSlot!==null && (!Number.isInteger(targetSlot)||targetSlot<0||targetSlot>=targetCount))) return false;
    if (slot===0) {u._selectedTarget=targetIndex;u._selectedTargetSlot=multi?targetSlot:null;}
    else {
        const slots=u._actionSlots||(u._actionSlots=[]);
        const p=slots[slot-1]||(slots[slot-1]={});
        p.target=targetIndex;p.targetSlot=targetSlot;
    }
    window.saveTeamsState?.();window.renderTeamPanels?.();
    return true;
};
window.renderTeamSide = function(side) {
    const container = document.getElementById(`${side}-team-units`);
    const team = side === 'ally' ? (window.allyTeam || []) : (window.enemyTeam || []);
    const enemyTeam = side === 'ally' ? (window.enemyTeam || []) : (window.allyTeam || []);
    if (!container) return;

    const rules = window.getBattleRules ? window.getBattleRules() : {clash:true,hitMode:'coins',multiTarget:true};
    let html = '';
    if (team.length === 0) {
        html += `<div class="empty-hint">${window.icon('users')}上方选择框添加单位</div>`;
    }

    team.forEach((unit, idx) => {
        const hpPct = unit.hp > 0 ? Math.max(0, Math.min(100, Math.round(unit.currentHp / unit.hp * 100))) : 0;
        const shieldPct = unit.hp > 0 ? Math.max(0, Math.min(100 - hpPct, Math.round((unit.shield || 0) / unit.hp * 100))) : 0;
        const staggeredClass = unit.isStaggered ? ' staggered' : '';
        const deadClass = unit.currentHp <= 0 ? ' dead' : '';
        const sideClass = side === 'ally' ? 'ally-side' : 'enemy-side';
        // ★ U2e: 无自定义头像时，官方人格改用 SD 小人（Q 版战斗形象）；素材缺失回退「?」
        const _sd = unit.chibi || window.officialSdOf?.(unit) || unit.portrait || window.officialPortraitOf?.(unit);
        const costume = window.battleOutfit?.(unit);
        const avatarHtml = costume || unit.avatar
            ? `<img src="${costume || unit.avatar}" class="unit-avatar" title="点击更换内置战斗小人" onerror="this.parentElement.querySelector('.unit-avatar').outerHTML='<div class=\\'unit-avatar avatar-absent\\'>?</div>'">`
            : (_sd
                ? `<img src="${_sd}" class="unit-avatar" title="点击更换内置战斗小人" onerror="this.outerHTML='<div class=\\'unit-avatar avatar-absent\\'>?</div>'">`
                : `<div class="unit-avatar avatar-absent" title="点击更换内置战斗小人">?</div>`);

        // 混乱阈值杠 (血条上的黄色刻度)
        let thresholds = unit.currentThresholds;
        if (!thresholds && unit.staggerThresholds) {
            thresholds = String(unit.staggerThresholds).split(/[,，\s]+/).map(s => parseInt(s)).filter(n => !isNaN(n)).sort((a,b)=>b-a);
        }
        const ticks = (thresholds || []).map(t => {
            const eff = Math.max(0, Math.min(unit.hp, t + (unit.thresholdShift || 0)));
            const pos = Math.max(0, Math.min(100, eff / unit.hp * 100));
            const crossed = unit.currentHp <= eff;
            return `<div class="hp-tick${crossed ? ' crossed' : ''}" style="left:${pos}%"></div>`;
        }).join('');

        // 技能选择下拉
        // ★ 三态：自动(null/undefined) / 无技能(-1, 真的不行动) / 指定技能(索引)
        //   原实现把「无技能」也存成 null ⇒ 与「自动」撞车 ⇒ 引擎兜底 skills[0]，"无技能"形同虚设。
        const plans=window.getBattleActionPlans(unit,enemyTeam);
        const _noSkill = unit._selectedSkill === -1;
        const _auto = (unit._selectedSkill === undefined || unit._selectedSkill === null);
        let skillOpts = '<option value="auto"' + (_auto ? ' selected' : '') + '>'+autoPlanLabel(plans[0],'skill')+'</option>'
            + '<option value="-1"' + (_noSkill ? ' selected' : '') + '>无技能 (本回合不行动)</option>';
        if (unit.skills && unit.skills.length > 0) {
            skillOpts += unit.skills.map((s, si) => {
                const egoMark = s.type==='ego' ? ' [EGO]' : '';
                const wMark = rules.multiTarget && (s.attackWeight||1) > 1 ? ` W${s.attackWeight}` : '';
                const powerText = rules.hitMode === 'single' ? `基础${s.basePower} · 单次` : `基础${s.basePower}${(s.coins||[]).some(c=>c&&c.coinType==='minus')?'-':'+'}硬币${s.coinPower}×${s.coinCount}`;
                return `<option value="${si}" ${unit._selectedSkill===si?'selected':''}>${s.displayName||s.name} (${powerText})${egoMark}${wMark}</option>`;
            }).join('');
        }

        // 指认目标下拉 (LC 集中遭遇战)
        let targetOpts = '<option value="">'+autoPlanLabel(plans[0],'target')+'</option>';
        enemyTeam.forEach((eu, ei) => {
            if (eu.currentHp > 0) {
                targetOpts += `<option value="${ei}" ${unit._selectedTarget===ei?'selected':''}>指认: ${eu.displayName||eu.name}</option>`;
            }
        });

        // 谁在指认我 + 互指拼点检测
        const attackersOnMe = [];
        const firstChance=slotChance(unit,0,team,enemyTeam,rules);
        const oppTeamArr = enemyTeam;
        oppTeamArr.forEach(eu => {
            const incoming=window.getBattleActionPlans(eu,team).filter(p=>p.skill && p.target===unit && !['cancelled','skipped','done'].includes(p.state));
            if (incoming.length) attackersOnMe.push(planText(planName(eu))+(incoming.length>1?' ×'+incoming.length:''));
        });

        html += `<div class="unit-card-mini ${sideClass}${staggeredClass}${deadClass}" id="unit-${side}-${idx}">
            ${firstChance && !rules.multipleActions ? `<div class="clash-ribbon">拼点${firstChance}</div>` : ''}
            ${avatarHtml}
            <div class="unit-info-mini">
                <div class="unit-name-row">
                    <span class="unit-speed-orb" title="速度值（基础区间：${unit.speedMin}–${unit.speedMax}；按行动顺序规则判定）">${unit.currentSpeed||0}</span>
                    <span class="unit-name-mini" title="${unit.displayName||unit.name}">${unit.displayName||unit.name}</span>
                    <span class="unit-lv">Lv.${unit.level||45}</span>
                </div>
                <div class="unit-bars-mini">
                    <div class="hp-bar" title="体力 / 混乱阈值杠">
                        <div class="hp-bar-fill" style="width:${hpPct}%"></div>
                        ${shieldPct>0?`<div class="shield-bar-fill" style="width:${shieldPct}%; left:${hpPct}%"></div>`:''}
                        ${ticks}
                    </div>
                    ${window.spOrbSvg(Math.round(unit.currentSp||0))}
                </div>
                <div class="unit-meta-mini">
                    <span class="unit-atkdef-mini">攻${unit.offenseLevel||0} / 防${unit.defenseLevel||0}</span>
                    ${attackersOnMe.length?`<span class="targeted-by" title="被对方指认">← ${attackersOnMe.join('、')}</span>`:''}
                </div>
                <div class="unit-selects">
                    ${rules.outfits ? outfitControl(unit,side,idx) : ''}
                    ${rules.manualSpeed ? `<label class="manual-speed-label">指定速度 <input class="manual-speed-input" type="number" min="1" max="999" step="1" placeholder="自动" value="${Number.isInteger(unit._manualSpeed) ? unit._manualSpeed : ''}" ${window.isBattleRoundRunning?.() ? 'disabled' : ''} onchange="setUnitManualSpeed('${side}',${idx},this.value)" title="留空按行动顺序规则计算"></label>` : ''}
                    ${rules.multipleActions ? `<span class="action-slot-label">第 1 槽 ${firstChance}</span>` : ''}
                    <select ${window.isBattleRoundRunning?.() ? 'disabled' : ''} onchange="setUnitSkill('${side}',${idx},this.value)" title="选择使用的技能">${skillOpts}</select>
                    <select ${window.isBattleRoundRunning?.() ? 'disabled' : ''} onchange="setUnitTarget('${side}',${idx},this.value)" title="${rules.clash ? '指认攻击目标: 双方互相指认时触发拼点' : '选择本次技能目标'}">${targetOpts}</select>
                    ${planResult(plans[0])}
                    ${renderActionSlotExtras(unit,side,idx,enemyTeam,rules,plans)}
                </div>
                <div class="unit-status-mini">${renderStatusChips(unit)}</div>
            </div>
            <button class="unit-remove-btn" title="移出编队" onclick="event.stopPropagation();removeFromTeam('${side}',${idx})">${window.icon('close')}</button>
        </div>`;
    });
    container.innerHTML = html;
    
    // 填充单位选择器（支持按角色筛选 + 排序）
    if (window.refreshUnitPicker) window.refreshUnitPicker(side);
}

// 原版口径：按「十二罪人」筛选（优先官方基线 officialName.sinner，其次名称匹配），其余归"其他"。
// 参照 LCT 终端主界面（左列十二罪人图标点选 → 中间显示该罪人人格）与灰机 Wiki 人格筛选首维度。
window.SINNER_ORDER = ['李箱','浮士德','堂吉诃德','良秀','默尔索','鸿璐','希斯克利夫','以实玛利','罗佳','辛克莱','奥提斯','格里高尔'];
window.unitSinnerOf = function(u) {
    if (!u) return '';
    if (u.officialName && u.officialName.sinner) return u.officialName.sinner;
    const nm = u.displayName || u.name || '';
    for (const s of window.SINNER_ORDER) if (nm.includes(s)) return s;
    if (nm.includes('鸿路')) return '鸿璐';
    return '其他';
}

// 填充某一侧的罪人筛选下拉（全部罪人 + 候选单位中出现过的罪人，按原版顺序）
window.refreshSinnerFilter = function(side) {
    const f = document.getElementById(`${side}-sinner-filter`);
    if (!f || !window.unitDatabase) return;
    const current = f.value;
    const present = new Set(window.unitDatabase.map(u => window.unitSinnerOf(u)).filter(Boolean));
    const list = window.SINNER_ORDER.filter(s => present.has(s))
        .concat(present.has('其他') ? ['其他'] : []);
    f.innerHTML = '<option value="">全部罪人</option>' + list.map(s => `<option value="${s}">${s}</option>`).join('');
    f.value = present.has(current) ? current : '';
}

// 按角色筛选 + 排序 + 按名字搜索后重建候选单位下拉，保留当前选中值
window.refreshUnitPicker = function(side) {
    const sel = document.getElementById(`${side}-unit-select`);
    if (!sel || !window.unitDatabase) return;
    if (window.refreshSinnerFilter) window.refreshSinnerFilter(side);
    const sinner = document.getElementById(`${side}-sinner-filter`)?.value || '';
    const sort = document.getElementById(`${side}-unit-sort`)?.value || 'default';
    const enemyOnly = side === 'enemy' && document.getElementById('enemy-only')?.value === 'true';
    const kw = (document.getElementById(`${side}-unit-search`)?.value || '').trim().toLowerCase();
    const current = sel.value;
    const matchKw = (u) => {
        if (!kw) return true;
        const hay = [(u.displayName || ''), (u.name || ''), String(u.officialId ?? '')].join(' ').toLowerCase();
        return hay.includes(kw);
    };
    let rows = window.unitDatabase.map((u,i) => ({u,i}))
        .filter(({u}) => !enemyOnly || window.isEnemyRosterUnit(u))
        .filter(({u}) => !sinner || window.unitSinnerOf(u) === sinner)
        .filter(({u}) => matchKw(u));
    if (sort === 'name') rows.sort((a,b) => (a.u.displayName||a.u.name||'').localeCompare(b.u.displayName||b.u.name||'', 'zh'));
    else if (sort === 'level-desc') rows.sort((a,b) => (b.u.level||0) - (a.u.level||0));
    else if (sort === 'level-asc') rows.sort((a,b) => (a.u.level||0) - (b.u.level||0));
    sel.innerHTML = (rows.length ? '<option value="">-- 添加单位 --</option>' : `<option value="">-- 没有匹配「${kw}」的单位 --</option>`) +
        rows.map(({u,i}) => `<option value="${i}">${u.displayName||u.name} (Lv.${u.level})</option>`).join('');
    sel.value = rows.some(({i}) => String(i) === current) ? current : '';
}

// ★★★ 设置单位选择的技能 ★★★
window.setUnitSkill = function(side, idx, skillIdx) {
    if (window.isBattleRoundRunning?.()) return;
    const team = side === 'ally' ? window.allyTeam : window.enemyTeam;
    if (team && team[idx]) {
        // 'auto'/'' → null(自动); '-1' → -1(无技能, 引擎返回 null 技能); 其它 → 技能索引
        team[idx]._selectedSkill = (skillIdx === 'auto' || skillIdx === '') ? null
            : (skillIdx === '-1' ? -1 : parseInt(skillIdx));
        if (window.saveTeamsState) window.saveTeamsState();
        window.renderTeamPanels?.();
    }
}

// ★★★ 设置单位选择的目标 ★★★
window.setUnitTarget = function(side, idx, targetIdx) {
    if (window.isBattleRoundRunning?.()) return;
    const team = side === 'ally' ? window.allyTeam : window.enemyTeam;
    if (team && team[idx]) {
        team[idx]._selectedTarget = targetIdx === '' ? null : parseInt(targetIdx);
        team[idx]._selectedTargetSlot = null;
        if (window.saveTeamsState) window.saveTeamsState();
        window.renderTeamPanels?.();
    }
}

// 修复: 原 wrapper 递归调用自身导致栈溢出, 这里保存核心实现后再包装
window._coreRemoveFromTeam = window.removeFromTeam;
window.removeFromTeam = function(side, idx) {
    if (window.isBattleRoundRunning?.()) return;
    window._coreRemoveFromTeam(side, idx);
    renderTeamPanels();
}

function renderStatusChips(unit) {
    if (!unit.statuses) return '';
    let chips = '';
    for (const id in unit.statuses) {
        const st = unit.statuses[id];
        if (st.count <= 0 && st.potency <= 0) continue;
        const def = window.getStatusDef(id);
        const rt = window.getStatusRuntime ? window.getStatusRuntime(id) : null;
        // ★ 2026-09-28: 内部结算用的中间标记状态 (knight_oath / tear_release 等) 不进玩家状态栏 ——
        //   它们是引擎实现细节, 显示出来只会让人困惑 (且会暴露英文 id)。
        if (rt && rt.internal) continue;
        // ★ 名称解析: 绝不回落英文 id (原 `def ? def.name : id` 会显示 deep_tear 这类英文)
        const name = (rt && rt.name) || (def && def.name) || (window.statusName ? window.statusName(id) : '未知状态');
        // 按四轴决定显示什么数值
        const showPot = rt ? rt.dims.potency.on : true;
        const showCnt = rt ? rt.dims.count.on : true;
        const valStr = showPot && showCnt ? `${Math.floor(st.potency)}/${st.count}`
            : showPot ? `${Math.floor(st.potency)}` : `${st.count}`;
        const cat = rt ? rt.category : (def && def.category) || 'status';
        if (cat === 'temporary') {
            const isDebuff = id.includes('_down') || id.includes('fragile') || id.includes('bind') || id.includes('breach') || id.includes('nerf') || id.includes('drop');
            const bg = isDebuff ? '#311' : '#131';
            const border = isDebuff ? '#822' : '#282';
            const color = isDebuff ? '#f66' : '#8f8';
            chips += `<span class="status-chip-mini" style="background:${bg};border-color:${border};color:${color};">${name} ${valStr}</span>`;
        } else if (cat === 'resource') {
            chips += `<span class="status-chip-mini iu2-bg-113--bc-448--c-8cf">${name} ${valStr}</span>`;
        } else {
            chips += `<span class="status-chip-mini harm-chip">${name} ${valStr}</span>`;
        }
    }
    return chips;
}

window.updateBattleUI = function() {
    renderTeamPanels();
    updateSinResourceDisplay();
}

window.toggleUnitDetail = function(side, idx) {
    // 可扩展：点击展开单位详情面板
}

window.updateSinResourceDisplay = function() {
    const bar = document.getElementById('sin-resource-bar');
    if (!bar) return;
    if (!window.battleGlobals) { bar.style.display = 'none'; return; }
    const sinNames = { wrath:'愤', lust:'色', sloth:'怠', gluttony:'暴', gloom:'郁', pride:'傲', envy:'嫉' };
    const sinColors = { wrath:'#E23B2E', lust:'#F2A03C', sloth:'#F5E13A', gluttony:'#7DA24E', gloom:'#2FA8E0', pride:'#6A7BE8', envy:'#C04FE0' };  // ★ U2a: 与 css/style.css .sin-* 同步（官方高饱和）
    const buildPips = (pool) => Object.entries(sinNames).map(([id, name]) => {
        const val = (pool && pool[id]) || 0;
        return `<span class="sin-pip${val===0?' zero':''}" style="color:${sinColors[id]};">${name}${val}</span>`;
    }).join('');
    let html = '';
    html += '<span class="iu2-c-ally--fs-07rem--fw-bold">我方</span>';
    if (window.battleGlobals.allySinResources) html += buildPips(window.battleGlobals.allySinResources);
    html += '<span class="iu2-c-golddim--fs-07em">◆</span>';
    html += '<span class="iu2-c-enemy--fs-07rem--fw-bold">敌方</span>';
    if (window.battleGlobals.enemySinResources) html += buildPips(window.battleGlobals.enemySinResources);
    bar.innerHTML = html;
    bar.style.display = 'flex';
}

let editingUnitIndex = -1, editingSkillIndex = -1, editingPassiveIndex = -1;

window.setUnitManualSpeed = (side, idx, value) => {
    if (window.isBattleRoundRunning?.()) return;
    const u = (side === 'ally' ? window.allyTeam : window.enemyTeam)[idx];
    if (!u) return;
    const speed = Number(value);
    if (value === '') delete u._manualSpeed;
    else if (Number.isInteger(speed) && speed >= 1 && speed <= 999) { u._manualSpeed = speed; u.currentSpeed = speed; }
    if (window.saveTeamsState) window.saveTeamsState();
    window.renderTeamPanels();
};

window.initBattlePage = function() {
    // ★★★ 恢复上次编队与技能/目标选择 (刷新不丢失) ★★★
    if (window.loadTeamsState && window.loadTeamsState()) {
        renderTeamPanels();
        const d = document.getElementById('combat-log');
        if (window.resetBattleLog) { window.resetBattleLog(true); window.log("已恢复上次编队 · 单位状态已重置", "turn"); }
        else if (d) d.innerHTML = '<div class="log-entry log-turn">已恢复上次编队 · 单位状态已重置</div>';
    } else {
        if (window.loadExistingRoster) window.loadExistingRoster(true); else renderTeamPanels();
    }
}

// ★ 2026-10-25（任务 #9）：LCT 式单页入口。
//   左列表 + 右编辑同屏；不再有 unit_editor.html 这种「列表页 → 编辑页」的跳页。
//   ?idx=N 仍然支持（旧书签 / preview-visual.html 的深链），直接原地选中并渲染。
window.initEditorPage = function() {
    renderUnitList();
    const m = /[?&]idx=(\d+)/.exec((window.location && window.location.search) || '');
    if (!m) { renderEditorEmpty(); return; }
    const idx = Number(m[1]);
    if (window.unitDatabase && window.unitDatabase[idx]) startEditUnit(idx);
    else renderEditorEmpty('找不到该单位（可能已被删除或存档已重置）。');
};

// 右栏未选中任何人格时的占位提示（也是 exitUnitEditor 的落点）
window.renderEditorEmpty = function (hint) {
    const area = document.getElementById('editor-area');
    if (!area) return;
    area.innerHTML = '<div class="unit-editor-empty">' +
        (window.icon ? window.icon('users') : '') +
        '<div class="unit-editor-empty-title">' + (hint || '从左侧列表选择一个人格开始编辑') + '</div>' +
        '<div class="unit-editor-empty-sub">点左侧卡片即可在右栏展开 01–07 分区表单；编辑过程中列表始终留在原位</div>' +
        '</div>';
};

// ★★★ U2b (2026-10-23): 人格编辑页「分区导航」★★★
//   对照 LCT 终端的人格自制器（认知顺序分区：长啥样 → 叫什么 → 数值 → 技能 → 状态）。
//   做法：startEditUnit 渲染完成后，扫描表单内 label 文本，在语义边界插 .sec-divider，
//   并在 #editor-area 之前生成 #sec-nav 顶部导航条。**不改动表单本身的 HTML 字符串**，
//   所有插入都是 DOM 级操作；列表页（有 #unit-list-container）不分区。
//   幂等：重复调用先清旧 divider/nav 再重建（uploadAvatar 重绘会再次触发）。
const UNIT_SECTIONS = [
    { id: 'sec-01', num: '01', name: '基本信息',   match: (t) => t === '名称' },
    { id: 'sec-02', num: '02', name: '能力值',     match: (t) => t === 'HP' },
    { id: 'sec-03', num: '03', name: '混乱阈值',   match: (t) => t.indexOf('混乱阈值') >= 0 },
    { id: 'sec-04', num: '04', name: '理智与标签', match: (t) => t === '恐慌类型' },
    { id: 'sec-05', num: '05', name: '物理抗性',   match: (t) => t.indexOf('抗性倍率') >= 0 },
    { id: 'sec-06', num: '06', name: '战斗被动',   match: (t) => t.indexOf('被动技能') >= 0 },
    { id: 'sec-07', num: '07', name: '战斗技能',   match: (t) => t.indexOf('战斗技能') >= 0 },
];
// 纯逻辑：由 label 文本序列规划分区挂载点（与 DOM 解耦 → verify-section-nav 可直接喂真实文本断言）。
window.planUnitSections = function (labels) {
    const placed = [];
    if (!Array.isArray(labels)) return placed;
    UNIT_SECTIONS.forEach((sec) => {
        for (let i = 0; i < labels.length; i++) {
            if (placed.some((p) => p.at === i)) continue;      // 同一行只放一个分区
            const t = String(labels[i] || '').trim();
            if (sec.match(t)) { placed.push({ sec, at: i }); break; }
        }
    });
    return placed;
};
window.decorateUnitSections = function () {
    const area = document.getElementById('editor-area');
    if (!area || !area.innerHTML) return false;
    // ★ 2026-10-25：不再按「有没有列表容器」早退 —— 单页里两者同屏，有列表也要分区
    // 幂等：清旧的
    (area.querySelectorAll ? area.querySelectorAll('.sec-divider') : []).forEach((n) => n.remove());
    let nav = document.getElementById('sec-nav');
    if (nav && nav.parentNode) nav.parentNode.removeChild(nav);
    // 扫描挂载点（向上找最近的行容器，divider 插在它的前面）
    const LABEL_SEL = '.input-group label, .input-row label, .res-group label, .section-sub span';
    const nodes = area.querySelectorAll ? area.querySelectorAll(LABEL_SEL) : [];
    // ★ 必须按挂载点排序后再插 —— plan 按分区定义序返回，直接插会把后面的分区插到前面
    //   ★ 2026-10-25（任务 #9 验收发现）: NodeList 没有 .map，必须 Array.from 转换；
    //   否则这里抛 TypeError 被外层 try 吞掉，单页里分区导航/分隔条全部静默不出现。
    const plan = window.planUnitSections(Array.from(nodes).map((n) => (n.textContent || '')))
        .slice().sort((a, b) => a.at - b.at);
    const placed = [];
    plan.forEach(({ sec, at }) => {
        const n = nodes[at];
        if (!n) return;
        let host = (n.closest ? n.closest('.input-row') : null) || (n.closest ? n.closest('.input-group') : null)
            || (n.closest ? n.closest('.res-group') : null) || n.parentNode;
        if (!host || !host.parentNode) return;
        placed.push({ sec, host });
    });
    if (!placed.length) return false;
    placed.forEach(({ sec, host }) => {
        const d = document.createElement('div');
        d.className = 'sec-divider';
        d.id = sec.id;
        d.innerHTML = '<span class="sec-num">' + sec.num + '</span>' +
            '<span class="sec-name">' + sec.name + '</span><span class="sec-rule"></span>';
        host.parentNode.insertBefore(d, host);
    });
    // 顶部导航条（插在 editor-area 之前）
    nav = document.createElement('nav');
    nav.id = 'sec-nav';
    nav.innerHTML = placed.map(({ sec }) =>
        '<a class="sec-nav-item" href="#' + sec.id + '"><span class="sec-nav-num">' + sec.num + '</span>' + sec.name + '</a>'
    ).join('');
    area.parentNode.insertBefore(nav, area);
    return true;
};

// ★ 2026-10-25（任务 #9）：单页内的「返回」= 清空右栏编辑区，列表留在原位。
//   不再回跳 editor.html（同页），也不再依赖分页路由。
window.exitUnitEditor = () => {
    editingUnitIndex = -1;
    renderUnitList(window._unitListKeyword || '');
    renderEditorEmpty();
};

// ★ 2026-10-22：序章剧情形态（400025–400036 的小孩形态）不是可玩人格，
//   生成器已打 `_nonPlayable` 标记（见 tools/official/build-units.mjs）。默认不列，
//   否则列表尾部会连着 12 个「官方人格 #4000xx」，看起来像"一堆没名字的人格"。
let showNonPlayableUnits = false;
window.toggleNonPlayableUnits = () => {
    showNonPlayableUnits = !showNonPlayableUnits;
    renderUnitList(window._unitListKeyword || '');
};

window.renderUnitList = function(keyword) {
    const c = document.getElementById('unit-list-container');
    if (!c) return;
    const kw = (keyword || '').trim().toLowerCase();
    window._unitListKeyword = keyword || '';
    const hidden = window.unitDatabase.filter((u) => u && u._nonPlayable).length;
    const list = window.unitDatabase.map((u, i) => ({ u, i }))
        .filter(({ u }) => showNonPlayableUnits || !u._nonPlayable)
        .filter(({ i }) => !kw || String(i)===kw);
    const cards = list.length === 0
        ? `<div class="empty-hint">${window.icon('search')}没有匹配「${keyword}」的单位</div>`
        : list.map(({ u, i }) => {
            // ★ P4: 没有自定义头像时，若该单位有 officialId 就用官方立绘（196 个官方人格 + 5 个预设）
            // ★ 自定义立绘（u.portrait）优先于官方映射；u.avatar 仍为最高优先级（用户手动挑图/上传）
            const _off = u.portrait || (window.officialPortraitOf ? window.officialPortraitOf(u) : '');
            const thumb = u.avatar
                ? `<img src="${u.avatar}" class="unit-thumb" onerror="this.outerHTML='<div class=\\'unit-thumb\\'>?</div>'">`
                : (_off
                    ? `<img src="${_off}" class="unit-thumb" onerror="this.outerHTML='<div class=\\'unit-thumb\\'>?</div>'">`
                    : `<div class="unit-thumb">?</div>`);
            return `
        <div class="unit-list-card${u.type==='ABNO' ? ' abno' : ''}${i === editingUnitIndex ? ' active' : ''}" data-unit-idx="${i}" onclick="startEditUnit(${i})">
            ${thumb}
            <div class="iu2-minw-0--fl-1">
                <div class="unit-list-name">${u.displayName||u.name}</div>
                <div class="unit-list-meta">Lv.${u.level} · HP ${u.baseHp} · ${u.type==='ABNO'?'异想体':'人类'} · 技能 ${(u.skills||[]).length} / 被动 ${(u.passives||[]).length}</div>
            </div>
            <div class="unit-list-actions">
                <button class="btn btn-secondary btn-sm" onclick="event.stopPropagation(); startEditUnit(${i})">${window.icon('edit')} 编辑</button>
                <button class="btn btn-danger btn-sm" onclick="event.stopPropagation(); deleteUnit(${i})">${window.icon('trash')}</button>
            </div>
        </div>
    `;}).join('');
    c.innerHTML = `
        <div class="search-box"><select aria-label="筛选单位" onchange="renderUnitList(this.value)"><option value="">全部单位</option>${window.unitDatabase.map((u,i)=>u._nonPlayable&&!showNonPlayableUnits?'':`<option value="${i}" ${kw===String(i)?'selected':''}>${u.displayName||u.name}</option>`).join('')}</select></div>
        ${cards}
        ${hidden ? `<div class="unit-list-card">
            <div class="iu2-minw-0--fl-1">
                <div class="unit-list-name">${showNonPlayableUnits ? '已显示' : '已隐藏'} ${hidden} 个序章剧情形态</div>
                <div class="unit-list-meta">仅用于剧情的形象</div>
            </div>
            <div class="unit-list-actions">
                <button class="btn btn-secondary btn-sm" onclick="toggleNonPlayableUnits()">${showNonPlayableUnits ? '隐藏' : '显示'}</button>
            </div>
        </div>` : ''}
        <div class="iu2-mt-15px--d-grid--gridtemplatecolumns-1fr1fr--gap-10p">
            <button class="btn btn-primary" onclick="createNewUnit()">${window.icon('plus')} 新建单位</button>
            <a href="data_manager.html" class="btn btn-secondary iu2-ta-center--lh-36px--textdecoration-none">${window.icon('save')} 导入/导出</a>
        </div>`;
    // ★ 2026-10-25：LCT 顶栏同款数量徽章（过滤后条数 / 全库条数）
    const badge = document.getElementById('unit-count-badge');
    if (badge) badge.textContent = list.length + ' / ' + (window.unitDatabase || []).filter((u) => u && !u._nonPlayable).length + ' 人格';
}

// 只刷选中态，不重绘列表（保留滚动位置；点击卡片后立刻有视觉反馈）
window.refreshUnitListSelection = function () {
    const c = document.getElementById('unit-list-container');
    if (!c || !c.querySelectorAll) return;
    const cards = c.querySelectorAll('.unit-list-card');
    if (!cards || !cards.length) return;
    for (let k = 0; k < cards.length; k++) {
        const card = cards[k];
        const at = Number(card.getAttribute ? card.getAttribute('data-unit-idx') : NaN);
        if (!card.classList) continue;
        if (at === editingUnitIndex) card.classList.add('active');
        else card.classList.remove('active');
    }
};

window.createNewUnit = () => {
    window.unitDatabase.push({ name: freshInternalKey('unit'), displayName:'新单位', level: 45, baseHp: 80, skills: [], passives: [] });
    window.saveData();
    renderUnitList();
    startEditUnit(window.unitDatabase.length - 1);   // ★ 单页：新建后直接进右栏编辑
};
// ★ P2 (2026-10-18): 删除官方单位必须写**墓碑** —— 否则下次 loadData 会按基线把它重建回来,
//   用户会看到"删了又回来"。非官方单位仍然直接物理删除。
window.deleteUnit = (i) => {
    if (!confirm("删除?")) return;
    const u = window.unitDatabase[i];
    if (u && window.isOfficialUnit && window.isOfficialUnit(u)) {
        const id = window.officialUnitId(u);
        if (id && window.hideOfficialUnit) window.hideOfficialUnit(id);
    }
    window.unitDatabase.splice(i, 1);
    window.saveData();
    editingUnitIndex = -1;          // 删掉的可能正是右栏正在编辑的那个
    renderUnitList();
    renderEditorEmpty();
};

// ★★★ 头像上传: 文件→base64 ★★★
window.uploadAvatar = function(input) {
    const file = input.files[0];
    if (!file) return;
    if (file.size > 200000) { alert("图片不能超过200KB"); return; }
    const reader = new FileReader();
    reader.onload = function(e) {
        window.unitDatabase[editingUnitIndex].avatar = e.target.result;
        window.saveData();
        startEditUnit(editingUnitIndex);
    };
    reader.readAsDataURL(file);
}

window.startEditUnit = (idx) => {
    // ★ 2026-10-25（任务 #9）：LCT 式单页 —— 点列表原地渲染右栏，不再跳 unit_editor.html。
    editingUnitIndex = idx;
    refreshUnitListSelection();
    const u = window.unitDatabase[idx];
    const editor = document.getElementById('editor-area');
    if (!editor) return;
    const res = u.resistances || { slash:1, pierce:1, blunt:1 };
    
    const sMin = u.speedMinBase !== undefined ? u.speedMinBase : (u.speedMin || 2);
    const sMax = u.speedMaxBase !== undefined ? u.speedMaxBase : (u.speedMax || 5);

    // ★★★ 恐慌类型 (Wiki《理智值》) ★★★
    //   拥有理智槽的单位在 理智 ≤ -20 / = -45 时, 按自身恐慌类型进入【士气低落】/【陷入恐慌】;
    //   异想体与机械类不拥有理智槽 → 固定 none (引擎侧 calculateStats 也会强制成 none)。
    const _panicTable = (typeof PANIC_TYPES !== 'undefined') ? PANIC_TYPES : {};
    // ★ 2026-09-28: 未配置 = 默认无士气低落 (用户决定)。ABNO 固定 none; 其余未设置时显示「（未配置）」
    const _curPanic = (u.type === 'ABNO') ? 'none' : (u.panicType || '');
    const panicOptions = `<option value="" ${_curPanic === '' ? 'selected' : ''}>（未配置）</option>`
        + Object.keys(_panicTable).map((k) =>
            `<option value="${k}" ${k === _curPanic ? 'selected' : ''}>${_panicTable[k].name}</option>`).join('');
    // ★ 单位标签: 用于"只对某类单位生效"的效果 (例: 贾丘恐慌只对 鸿璐 以外的目标加成)。
    //   引擎侧由 set_unit_trait 效果写入 unit.traits, 这里提供直接的编辑入口。★★★

    // ★ 2026-10-22 用户规范：文本框只允许「填数字」或「填名字」，其它参数一律控件化（下拉/勾选）。
    //   混乱阈值原是 "60, 30" 逗号自由文本 → 改成最多 4 个 number 框（Limbus 最多 4 段混乱）。
    //   单位「标签」原也是逗号自由文本 → 改成「点选已有标签 + 新增入口(datalist)」。
    const stagParts = String(u.staggerThresholds || '').split(/[,，\s]+/).map((x) => parseInt(x)).filter((n) => !isNaN(n));
    // ★ U2c: 每档后面显示「占体力上限的百分比」（绝对值↔百分比 双向视角，LCT 05 区同款交互）
    const stagCells = [0, 1, 2, 3].map((i) => (
        `<input class="iu2-w-52px stag-input" type="number" max="99999999" step="1" min="0" placeholder="${i === 0 ? '例如 163' : '—'}" ` +
        `value="${stagParts[i] !== undefined ? stagParts[i] : ''}" onchange="setStaggerAt(${i}, this.value)" ` +
        `oninput="refreshStaggerPctsFromInputs()" ` +
        `title="第 ${i + 1} 段混乱阈值（绝对值；留空=没有这一段）">` +
        `<span class="stag-pct" id="stag-pct-${i}">—</span>`
    )).join('') + '<span class="iu2-fs-062rem--c-888">留空=无 · 自动降序</span>';
    // 官方口径 = 体力上限的 65% / 35% / 15%（P0 取证：breakSection.sectionList 即百分比；LCT 同款文案「灰机数据校对」）
    const stagTools = '<div class="iu2-d-flex--gap-8px--ai-center">' +
        '<button class="btn btn-secondary btn-sm iu2-w-auto" onclick="setStaggerAuto()" ' +
        'title="按官方占比 65% / 35% / 15% 填三档（按最大体力计算）">按体力自动计算</button>' +
        '<label class="iu2-d-flex--ai-center--gap-4px" title="锁定后，改体力/等级会按当前各档百分比重算绝对值">' +
        `锁定为百分比<select onchange="toggleStaggerLock(this.value==='true')">${booleanOptions(window._stagLockPct)}</select></label></div>`;
    const _traitPool = (() => {
        const out = (typeof getAllTraitOptions === 'function') ? Object.keys(getAllTraitOptions()) : [];
        (Array.isArray(u.traits) ? u.traits : []).forEach((t) => { if (t && out.indexOf(t) < 0) out.push(t); });
        return out;
    })();
    const traitOpts = _traitPool.map((t) => (
        `<option value="${t}" ${(Array.isArray(u.traits) ? u.traits : []).indexOf(t) >= 0 ? 'selected' : ''}>${t}</option>`
    )).join('');

    editor.innerHTML = `
    <div class="editor-section">
        <div class="section-header"><span>基本信息</span><button class="btn btn-secondary btn-sm" onclick="exitUnitEditor()">返回</button></div>
        <div class="input-row"><div class="input-group iu2-fl-2"><label>名称</label><input type="text" data-display-name maxlength="60" value="${u.displayName||u.name}" onchange="setDisplayName('Unit',this)"></div>
        <div class="input-group"><label>类型</label><select onchange="updateUnitKV('type', this.value)"><option value="HUMAN" ${u.type==='HUMAN'?'selected':''}>人类</option><option value="ABNO" ${u.type==='ABNO'?'selected':''}>异想体</option></select></div></div>
        <div class="input-group full-width"><label>编队分类</label><select onchange="updateUnitKV('isEnemy', this.value === 'true')"><option value="false" ${!window.isEnemyRosterUnit(u) ? 'selected' : ''}>普通单位</option><option value="true" ${window.isEnemyRosterUnit(u) ? 'selected' : ''}>敌人（默认编队候选）</option></select></div>
        <div class="input-group full-width iu2-mb-8px">
            <label>头像</label>
            <div class="iu2-d-flex--gap-8px--ai-center">
                ${u.avatar ? `<img class="iu2-w-48px--h-48px--br-50--objectfit-cover--bd-2pxsolid4" src="${u.avatar}">` : `<div class="iu2-w-48px--h-48px--br-50--bg-222--bd-2pxsolid444--d-fle">?</div>`}
                <input class="iu2-fs-07rem--fl-1" type="file" accept="image/*" onchange="uploadAvatar(this)">
                <button class="btn btn-secondary" onclick="openSdPicker(${editingUnitIndex})">从图库选择</button>
            </div>
        </div>
        
        <div class="input-row">
            <div class="input-group"><label>HP</label><input type="number" min="1" max="99999999" step="1" value="${u.baseHp}" onchange="updateUnitKV('baseHp', this.value)"></div>
            <div class="input-group"><label>Lv</label><input type="number" min="1" max="9999" step="1" value="${u.level}" onchange="updateUnitKV('level', this.value)"></div>
        </div>
        
        <div class="input-row">
            <div class="input-group"><label>生命成长 / 级</label><input type="number" min="0" max="999999" step="0.01" value="${u.hpGrowth ?? 2.2}" onchange="updateUnitKV('hpGrowth', this.value)"></div>
        </div>

        <div class="input-row iu2-bg-222--pad-4px--br-4px--mb-5px">
            <div class="input-group"><label>速度下限</label><input type="number" min="1" max="9999" step="1" value="${sMin}" onchange="updateUnitKV('speedMinBase', this.value)"></div>
            <div class="input-group"><label>速度上限</label><input type="number" min="1" max="9999" step="1" value="${sMax}" onchange="updateUnitKV('speedMaxBase', this.value)"></div>
        </div>

        <div class="input-group full-width"><label>混乱阈值</label>
            <div class="iu2-d-flex--gap-6px--ai-center">${stagCells}</div>
            ${stagTools}
        </div>
        <div class="input-row iu2-bg-222--pad-4px--br-4px--mb-5px">
            <div class="input-group"><label>恐慌类型</label><select onchange="updateUnitKV('panicType', this.value)">${panicOptions}</select></div>
            <div class="input-group"><label>标签</label>
                <div class="iu2-d-flex--gap-6px--ai-center">
                    <select class="iu2-w-150px--fs-07rem" multiple size="3" title="点选已有标签（按住 Ctrl 可多选）"
                        onchange="updateUnitTraits(Array.from(this.selectedOptions).map(function(o){return o.value}).join(', '))">${traitOpts}</select>
                    <button class="btn btn-secondary btn-sm" onclick="addUnitTrait(nextTraitKey())">新增标签</button>
                </div>
            </div>
        </div>
        <div class="input-group full-width iu2-mb-4px">
            <label class="iu2-d-flex--gap-6px--ai-center" title="开启后，理智降至 -20 时触发士气低落。">拥有士气低落效果（SP ≤ -20）<select ${u.type === 'ABNO' ? 'disabled' : ''} onchange="updateUnitKV('hasLowMorale', this.value==='true')">${booleanOptions(u.hasLowMorale)}</select>
            </label>
        </div>
        <div class="input-group full-width iu2-mb-4px">
            <label class="iu2-c-d8963c">理智值规则（增加/减少条件 · 与技能效果同款积木编辑）</label>
            <div id="sp-rules-host"></div>
        </div>
        <div class="res-group"><label>抗性倍率 (1.0=正常, &lt;0.5=弱点 / &gt;1.5=抗性)</label>
            <div class="input-row">
            <div class="input-group"><label class="iu2-c-c9c4b8--d-flex--ai-center--gap-4px">${window.icon('slash')} 斩击</label><input type="number" min="0" max="99999999" step="0.1" value="${res.slash}" onchange="updateRes('slash', this.value)"></div>
            <div class="input-group"><label class="iu2-c-c9c4b8--d-flex--ai-center--gap-4px">${window.icon('pierce')} 突刺</label><input type="number" min="0" max="99999999" step="0.1" value="${res.pierce}" onchange="updateRes('pierce', this.value)"></div>
            <div class="input-group"><label class="iu2-c-c9c4b8--d-flex--ai-center--gap-4px">${window.icon('blunt')} 打击</label><input type="number" min="0" max="99999999" step="0.1" value="${res.blunt}" onchange="updateRes('blunt', this.value)"></div></div></div>
        <div class="res-group"><label>属性抗性倍率（留空 = 默认 1）</label>
            <div class="input-row affinity-res-editor">
            ${[['wrath','暴怒'],['lust','色欲'],['sloth','怠惰'],['gluttony','暴食'],['gloom','忧郁'],['pride','傲慢'],['envy','嫉妒']].map(([id,label])=>`<div class="input-group"><label>${label}</label><input type="number" max="99999999" min="0" step="0.1" value="${u.sinResistances?.[id]??1}" onchange="updateUnitAffinityResistance('${id}',this.value)"></div>`).join('')}
            </div></div>
        <div><div class="section-sub"><span>被动技能 (${(u.passives||[]).length})</span><button class="btn btn-add btn-sm iu2-w-auto" onclick="addPassive()">${window.icon('plus')}</button></div>
            ${(u.passives||[]).length===0?`<div class="empty-hint">${window.icon('book')}还没有被动，点右上角 + 添加</div>`:''}
            ${(u.passives||[]).map((p,i)=>`<div class="skill-card iu2-borderleft-3pxsolidgold--mb-5px"><div class="skill-info"><span class="skill-name">${p.displayName||p.name}</span><span class="skill-stats">效果 ${(p.effects||[]).length} 条</span></div><button class="btn btn-secondary btn-sm" onclick="editPassiveDetail(${i})">配置</button></div>`).join('')}</div>
        <div><div class="section-sub"><span class="iu2-c-enemy">战斗技能 (${(u.skills||[]).length})</span><button class="btn btn-add btn-sm iu2-w-auto" onclick="addSkill()">${window.icon('plus')}</button></div>
            ${(u.skills||[]).length===0?`<div class="empty-hint">${window.icon('swords')}还没有技能，点右上角 + 添加</div>`:''}
            ${u.skills.map((s,i)=>`<div class="skill-card" style="margin-bottom:5px; ${s.type==='ego'?'border-color:rgba(201,163,92,0.5);':''}"><div class="skill-info"><span class="skill-name">${s.displayName||s.name} ${s.type==='ego'?'<span class="sin-badge sin-pride">E.G.O</span>':''}</span><span class="skill-stats">${SKILL_TYPES[s.type]||s.type} · ${DAMAGE_TYPES[s.dmgType]||s.dmgType||'-'} · ${s.basePower}+${s.coinPower}x${s.coinCount}</span></div><button class="btn btn-secondary btn-sm" onclick="editSkillDetail(${i})">配置</button></div>`).join('')}</div>
        <div class="iu2-h-50px"></div>
    </div>`;
    // ★ #34 理智值规则积木区 (skill-blocks.js 同款渲染; 幂等种子保证 Wiki 标准条件组在场)
    if (window.SkillBlocks && window.SkillBlocks.renderSpRules) {
        try { window.SkillBlocks.renderSpRules(idx); } catch (e) { console.warn('[sp-rules] 渲染失败:', e && e.message); }
    }
    // ★ U2b: 表单分区装饰（纯 DOM 注入，不改表单 HTML 字符串；失败静默不影响表单）
    if (window.decorateUnitSections) { try { window.decorateUnitSections(); } catch (e) { console.warn('[sec-nav] 分区装饰失败:', e && e.message); } }
    if (window.refreshStaggerPctsFromInputs) { try { window.refreshStaggerPctsFromInputs(); } catch (e) { console.warn('[stagger-pct] 刷新失败:', e && e.message); } }
    // ★ 2026-10-25（任务 #9）：滚动目标是「分区导航」而不是表单本体，
    //   否则把导航条顶出视口，看起来像"分区导航没渲染"。
    const _scrollTo = document.getElementById('sec-nav') || editor;
    if (_scrollTo && _scrollTo.scrollIntoView) _scrollTo.scrollIntoView({behavior:'smooth', block:'start'});
}

// Validate before inline change handlers can persist an invalid edit.
if (typeof document !== 'undefined' && document.addEventListener) {
    const lastValues = new WeakMap();
    document.addEventListener('focusin', event => {
        if (event.target.type === 'number') lastValues.set(event.target, event.target.value);
    });
    document.addEventListener('change', event => {
        const field = event.target;
        if (field.type !== 'number' || field.closest('#battlefield')) return;
        const other = field.closest('.input-row')?.querySelectorAll('input[type="number"]');
        const key = field.getAttribute('onchange') || '';
        const reversed = (key.includes('speedMinBase') || key.includes('speedMaxBase'))
            && other?.length === 2 && Number(other[0].value) > Number(other[1].value);
        if (field.value === '' && !field.validity.badInput && (field.placeholder || field.getAttribute('onchange')?.includes('updateStatusExt'))) return;
        if (reversed || field.value === '' || !Number.isFinite(field.valueAsNumber)
            || Math.abs(field.valueAsNumber) > 99999999 || field.validity.rangeOverflow
            || field.validity.rangeUnderflow || (field.hasAttribute('step') && field.validity.stepMismatch)) {
            event.stopImmediatePropagation();
            field.setCustomValidity(reversed ? '速度下限不能超过上限' : '请填写范围内的有效数字');
            field.reportValidity();
            field.value = lastValues.get(field) ?? field.defaultValue;
            field.setCustomValidity('');
        } else lastValues.set(field, field.value);
    }, true);
}
window.updateUnitKV = (k,v) => { 
    const numKeys = ['baseHp','level', 'speedMinBase', 'speedMaxBase','hpGrowth','offenseOffset','defenseVar'];
    let finalVal = v;
    if (k === 'staggerThresholds') {
        const parts = v.split(/[,，\s]+/).map(s => parseInt(s)).filter(n => !isNaN(n));
        parts.sort((a,b) => b - a); 
        finalVal = parts.join(', ');
    } else if (numKeys.includes(k)) {
        finalVal = Number(v);
        if (!Number.isFinite(finalVal) || (k==='hpGrowth' && finalVal<0)) return;
    } else if (k === 'hasLowMorale') {
        // ★ 2026-09-28: 复选框布尔 —— 原样存; 未设置 === false === 无士气低落
        finalVal = (v === true || v === 'true');
    } else if (k === 'panicType') {
        // '' = 未配置(下拉第一项) → 删除字段, 让"未配置"语义干净 (getPanicTypeId 判 falsy)
        if (v === '') { delete window.unitDatabase[editingUnitIndex][k]; window.saveData(); return; }
        finalVal = v;
    }
    window.unitDatabase[editingUnitIndex][k] = finalVal;
    // ★ U2c: 「锁定为百分比」开启时，体力/等级/成长变更 → 按快照百分比重算各档绝对值（双向联动）
    if ((k === 'baseHp' || k === 'level' || k === 'hpGrowth') && window._stagLockPct
        && Array.isArray(window._stagPctSnap) && window._stagPctSnap.length) {
        const _u2 = window.unitDatabase[editingUnitIndex];
        const _mh = window.staggerMaxHp ? window.staggerMaxHp(_u2) : 0;
        if (_mh > 0) {
            _u2.staggerThresholds = window._stagPctSnap.map((r) => Math.round(_mh * r))
                .filter((v) => v > 0).sort((a, b) => b - a).join(', ');
        }
    }
    window.saveData();
}
window.updateUnitSource = value => {
    const u=window.unitDatabase[editingUnitIndex];if(!u)return;
    const v=String(value||'').trim();
    if(v && !/^https?:\/\/[^\s<>"']+$/i.test(v)){alert('请输入有效的 http 或 https 网址');return;}
    u.sourceUrl=v;u.sourceStatus='unreviewed';window.saveData();window.startEditUnit(editingUnitIndex);
};
window.updateUnitAffinityResistance = (key,value) => {
    if(!['wrath','lust','sloth','gluttony','gloom','pride','envy'].includes(key))return;
    const u=window.unitDatabase[editingUnitIndex];const n=value===''?1:Number(value);
    if(!u||!Number.isFinite(n)||n<0)return;
    (u.sinResistances||(u.sinResistances={}))[key]=n;window.saveData();
};
// ★★★ 单位标签编辑 (逗号分隔) —— 供"只对某类单位生效"的效果使用 ★★★
//   例: 给鸿璐打上 "鸿璐" 标签后, 贾丘恐慌的「对除鸿璐以外的目标造成的伤害+20%」才能正确判定。
window.updateUnitTraits = (v) => {
    const u = window.unitDatabase[editingUnitIndex];
    if (!u) return;
    u.traits = String(v || '').split(/[,，\s]+/).map(s => s.trim()).filter(Boolean);
    window.saveData();
};
// ★ 2026-10-22 用户规范（文本框只填数字/名字）：混乱阈值拆成 4 个 number 框后，
//   由这里按「第 idx 段」写回，空串表示该段不存在；写回统一交 updateUnitKV 做解析+降序。
window.setStaggerAt = (idx, v) => {
    const u = window.unitDatabase[editingUnitIndex];
    if (!u) return;
    const cur = String(u.staggerThresholds || '').split(/[,，\s]+/).map((x) => parseInt(x)).filter((n) => !isNaN(n));
    const cells = [0, 1, 2, 3].map((i) => (cur[i] !== undefined ? cur[i] : ''));
    cells[idx] = (v === '' || v === null || v === undefined) ? '' : parseInt(v);
    window.updateUnitKV('staggerThresholds', cells.filter((x) => x !== '' && !isNaN(x)).join(','));
};

// ★★★ U2c (2026-10-23): 混乱阈值「绝对值 ↔ 百分比」联动 ★★★
//   口径（P0 已取证）：官方 breakSection.sectionList = 最大体力百分比；
//   maxHp = round(baseHp + hpGrowth × level) —— 与 calculateStats 同式，纯函数无副作用。
window.staggerMaxHp = function (u) {
    if (!u) return 0;
    return Math.round((Number(u.baseHp) || 80) + (u.hpGrowth==null || !Number.isFinite(Number(u.hpGrowth)) ? 2.2 : Number(u.hpGrowth)) * (Number(u.level) || 45));
};
// 读 DOM 输入框即时算百分比（oninput 时存档未更新，必须读输入框而不是 staggerThresholds）
window.refreshStaggerPctsFromInputs = function () {
    const u = window.unitDatabase[editingUnitIndex];
    const maxHp = window.staggerMaxHp(u);
    const inputs = document.querySelectorAll ? document.querySelectorAll('#editor-area .stag-input') : [];
    for (let i = 0; i < 4; i++) {
        const el = document.getElementById('stag-pct-' + i);
        if (!el) continue;
        const raw = (inputs[i] && inputs[i].value !== undefined) ? inputs[i].value : '';
        const v = parseInt(raw, 10);
        el.textContent = (maxHp > 0 && !isNaN(v) && v > 0) ? Math.round(v / maxHp * 100) + '%' : '—';
    }
};
// 按官方 65/35/15 一键填三档
window.setStaggerAuto = function () {
    const u = window.unitDatabase[editingUnitIndex];
    if (!u) return false;
    const maxHp = window.staggerMaxHp(u);
    if (!(maxHp > 0)) return false;
    const pcts = [65, 35, 15];
    window.updateUnitKV('staggerThresholds', pcts.map((p) => Math.round(maxHp * p / 100)).join(','));
    if (window._stagLockPct) window._stagPctSnap = pcts.map((p) => p / 100);
    return true;
};
// 锁定开关：开启时快照当前各档占比；之后改体力/等级自动重算（见 updateUnitKV）
window.toggleStaggerLock = function (on) {
    window._stagLockPct = !!on;
    if (on) {
        const u = window.unitDatabase[editingUnitIndex];
        const maxHp = window.staggerMaxHp(u);
        const parts = String((u && u.staggerThresholds) || '').split(/[,，\s]+/)
            .map((x) => parseInt(x, 10)).filter((n) => !isNaN(n));
        window._stagPctSnap = maxHp > 0 ? parts.map((v) => v / maxHp) : [];
    } else {
        window._stagPctSnap = null;
    }
    return window._stagLockPct;
};
// ★ 标签的新增入口：已有标签只能点选（下拉），新标签名属「名字」类 → 允许输入一次即并入候选。
window.addUnitTrait = (v) => {
    const u = window.unitDatabase[editingUnitIndex];
    if (!u) return;
    const add = String(v || '').trim();
    if (!add) return;
    if (!Array.isArray(u.traits)) u.traits = [];
    if (u.traits.indexOf(add) < 0) u.traits.push(add);
    window.saveData();
    startEditUnit(editingUnitIndex);
};
window.updateRes = (k,v) => { if(!window.unitDatabase[editingUnitIndex].resistances) window.unitDatabase[editingUnitIndex].resistances={slash:1,pierce:1,blunt:1}; window.unitDatabase[editingUnitIndex].resistances[k]=parseFloat(v); window.saveData(); }

window.addSkill = () => { 
    const sk = {name:freshInternalKey("skill"),displayName:"新技能", type:"attack", dmgType:"slash", basePower:4, coinPower:4, coinCount:1, attackWeight:1, effects:[], coins:[]}; 
    // 自动创建硬币对象
    for(let i=0; i<sk.coinCount; i++) sk.coins.push({coinType:'plus', isIndestructible:false, coinPower:sk.coinPower, effects:[]});
    window.unitDatabase[editingUnitIndex].skills.push(sk); 
    window.saveData();
    // ★ 编辑后保持滚动位置 (innerHTML 重建会把页面拽回顶部)
    const _sy = window.scrollY, _sx = window.scrollX;
    startEditUnit(editingUnitIndex);
    window.scrollTo(_sx, _sy); 
}

// ★★★ 编辑模式开关：积木式 / 普通 ★★★
//   用户要求「积木编辑改为可开关模式：开=积木式、关=普通模式」。
//   ★ 2026-10-25（掌柜）：「干脆默认积木式编辑」—— 未设置过时**默认开**；
//     只有用户显式点过「表单模式」（存 '0'）才回到普通表单。状态仍存 localStorage 跨会话记忆。
//   两条通道改的是**同一份数据**（skill.effects / coins[i].effects），切换不碰任何编辑数据。
const BLOCK_MODE_KEY = 'limbus_ui_block_mode_v1';
window.isBlockMode = function() {
    try {
        const v = localStorage.getItem(BLOCK_MODE_KEY);
        return v === null ? true : v === '1';
    } catch (e) { return true; }
};
window.setBlockMode = function(on) {
    try { localStorage.setItem(BLOCK_MODE_KEY, on ? '1' : '0'); } catch (e) { }
    // 立即把当前界面重绘成新模式
    if (editingUnitIndex >= 0 && editingSkillIndex >= 0 && window.unitDatabase[editingUnitIndex]
        && window.unitDatabase[editingUnitIndex].skills[editingSkillIndex]) {
        editSkillDetail(editingSkillIndex);
    } else if (window.renderUnitList) {
        window.renderUnitList();
    }
};
window.toggleBlockMode = function() { window.setBlockMode(!window.isBlockMode()); };

// ★★★ 积木式技能编辑器入口 (skill_editor.html + js/skill-blocks.js) ★★★
//   经 localStorage.editingTarget 传递编辑目标; 积木页 boot 时会自行 loadData()。
window.openBlockEditor = function(unitIdx, skillIdx) {
    try {
        localStorage.setItem('editingTarget', JSON.stringify({ unitIndex: unitIdx, skillIndex: skillIdx }));
    } catch (e) { alert('浏览器无法保存，请检查可用空间'); }
    // ★ 2026-10-18: 合并独立页 —— 不再跳 skill_editor.html，直接在本页展开积木区编辑。
    if (typeof unitIdx === 'number') editingUnitIndex = unitIdx;
    if (typeof editSkillDetail === 'function') editSkillDetail(skillIdx);
    const sec = document.getElementById('blocks-section');
    if (sec) {
        sec.open = true;
        if (sec.scrollIntoView) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
};
window.editSkillDetail = (sIdx) => {
    editingSkillIndex = sIdx;
    const s = window.unitDatabase[editingUnitIndex].skills[sIdx];
    const editor = document.getElementById('editor-area');
    
    editor.innerHTML = `
    <div class="editor-section iu2-bc-f88">
        <div class="section-header"><span>技能: ${s.displayName||s.name}</span>
            <span class="iu2-d-flex--gap-6px--ai-center">
                <button class="btn btn-secondary btn-sm" onclick="toggleBlockMode()">${window.isBlockMode() ? '表单模式' : '积木模式'}</button>
                <button class="btn btn-secondary btn-sm" onclick="startEditUnit(${editingUnitIndex})">返回</button>
            </span>
        </div>
        ${renderWikiDescPanel(s)}
        <div class="input-group full-width"><label>名称</label><input type="text" data-display-name maxlength="60" value="${s.displayName||s.name}" onchange="setDisplayName('Skill',this)"></div>
        <div class="input-row">
            <div class="input-group"><label>类型</label><select onchange="updateSkillKV('type', this.value)">${Object.entries(SKILL_TYPES).map(([k,v])=>`<option value="${k}" ${s.type===k?'selected':''}>${v}</option>`).join('')}</select></div>
            <div class="input-group"><label>属性</label><select onchange="updateSkillKV('affinity', this.value)">${Object.entries(SIN_TYPES).map(([k,v])=>`<option value="${k}" ${s.affinity===k?'selected':''}>${v}</option>`).join('')}</select></div>
            <div class="input-group"><label>伤害</label><select onchange="updateSkillKV('dmgType', this.value)">${Object.entries(DAMAGE_TYPES).map(([k,v])=>`<option value="${k}" ${s.dmgType===k?'selected':''}>${v}</option>`).join('')}</select></div>
        </div>
        <div class="input-row">
            <div class="input-group"><label>基础</label><input type="number" min="-999999" max="999999" step="1" value="${s.basePower}" onchange="updateSkillKV('basePower', this.value)"></div>
            <div class="input-group"><label>硬币威力</label><input type="number" min="-999999" max="999999" step="1" value="${s.coinPower}" onchange="updateSkillKV('coinPower', this.value)"></div>
            <div class="input-group"><label>硬币数</label><input type="number" min="1" max="100" step="1" value="${s.coinCount}" onchange="updateSkillCoins(this.value)"></div>
        </div>
        <div class="input-row">
            <div class="input-group"><label>攻击容量</label><input type="number" step="1" min="1" max="20" value="${s.attackWeight||1}" onchange="updateSkillKV('attackWeight', parseInt(this.value)||1)"></div>
            <div class="input-group"><label>消耗层数</label><input type="number" step="1" min="0" max="99" value="${s.ammoCost||0}" onchange="updateSkillKV('ammoCost', parseInt(this.value)||0)"></div>
        </div>
        <div class="cond-box">
            <div class="input-row iu2-mb-0">
                <div class="input-group iu2-fl-2"><label class="iu2-c-coinyellow">替换为技能 (满足条件时)</label><select aria-label="替换技能" onchange="updateSkillKV('replaceSkill', this.value)">${skillRefOptions(s.replaceSkill,window.unitDatabase[editingUnitIndex].skills)}</select></div>
                <div class="input-group iu2-fl-2">
                    <label class="iu2-c-888--fs-06rem">条件</label>
                    <div class="iu2-d-flex--gap-3px">
                        <select class="iu2-fl-1" onchange="updateReplaceConditionSelect('status_id', this.value)">
                            <option value="">-状态-</option>
                            ${getAllStatusOptions().map(so => `<option value="${so.id}" ${s.replaceCondition?.status_id===so.id?'selected':''}>${so.name}</option>`).join('')}
                        </select>
                        <select class="iu2-w-52px" onchange="updateReplaceConditionSelect('op', this.value)">
                            ${Object.entries(CONDITION_OPS).map(([k,v]) => `<option value="${k}" ${s.replaceCondition?.op===k?'selected':''}>${v}</option>`).join('')}
                        </select>
                        <input class="iu2-w-46px" type="number" min="-99999999" max="99999999" step="1" value="${s.replaceCondition?.value||0}" onchange="updateReplaceConditionSelect('value', this.value)">
                    </div>
                </div>
            </div>
        </div>
        <div class="input-row">
            ${s.sinCost ? Object.entries(s.sinCost).filter(([k,v])=>v>0).map(([k,v])=>`<span class="sin-badge iu2-c-fe8">${SIN_TYPES[k]||k} x${v}</span>`).join('') : ''}
            <button class="btn btn-secondary btn-sm iu2-fs-075rem" onclick="editSinCost()">设置消耗</button>
        </div>
        <div class="cond-box">
            <div class="input-row iu2-mb-0">
                <div class="input-group"><label>技能细分</label>
                    <select onchange="updateSkillKV('subtype', this.value)">
                        <option value="" ${!s.subtype?'selected':''}>普通</option>
                        <option value="enhanced" ${s.subtype==='enhanced'?'selected':''}>强化 (可拼点防御/反击)</option>
                        <option value="awakening" ${s.subtype==='awakening'?'selected':''}>觉醒 (E.G.O)</option>
                        <option value="corrosion" ${s.subtype==='corrosion'?'selected':''}>侵蚀 (E.G.O)</option>
                    </select></div>
                <div class="input-group"><label>攻击等级修正</label><input type="number" min="-99999999" max="99999999" step="1" value="${s.offenseOffset||0}" onchange="updateSkillKV('offenseOffset', parseInt(this.value)||0)"></div>
                <div class="input-group"><label>守备等级修正</label><input type="number" min="-99999999" max="99999999" step="1" value="${s.defenseOffset||0}" onchange="updateSkillKV('defenseOffset', parseInt(this.value)||0)"></div>
            </div>
            <div class="input-row iu2-mb-0">
                <div class="input-group"><label>消耗资源</label><select onchange="updateSkillKV('ammoType', this.value)">${renderCostResourceOptions(s.ammoType)}</select></div>
                <div class="input-group"><label>硬币类型默认</label>
                    <select onchange="updateSkillCoinDefault(this.value)">
                        <option value="plus" ${(s.coinTypeDefault||'plus')==='plus'?'selected':''}>加算(+)</option>
                        <option value="minus" ${s.coinTypeDefault==='minus'?'selected':''}>减算(−)</option>
                    </select></div>
                <div class="input-group"><label>替换每回合上限</label><input type="number" min="0" max="99999999" step="1" value="${s.replacePerTurnMax||0}" onchange="updateSkillKV('replacePerTurnMax', parseInt(this.value)||0)"></div>
            </div>
            <div class="input-row iu2-mb-0">
                <div class="input-group iu2-fl-2"><label class="iu2-c-e56b6b">取消使用条件 (未满足则技能取消)</label>
                    <div class="iu2-d-flex--gap-3px">
                        <select class="iu2-fl-1" onchange="updateSkillCondSelect('cancelCondition','status_id', this.value)"><option value="">-状态-</option>${getAllStatusOptions().map(so=>`<option value="${so.id}" ${s.cancelCondition?.status_id===so.id?'selected':''}>${so.name}</option>`).join('')}</select>
                        <select class="iu2-w-52px" onchange="updateSkillCondSelect('cancelCondition','op', this.value)">${Object.entries(CONDITION_OPS).map(([k,v])=>`<option value="${k}" ${s.cancelCondition?.op===k?'selected':''}>${v}</option>`).join('')}</select>
                        <input class="iu2-w-46px" type="number" min="-99999999" max="99999999" step="1" value="${s.cancelCondition?.value??0}" onchange="updateSkillCondSelect('cancelCondition','value', this.value)">
                    </div></div>
            </div>
            <div class="input-row iu2-mb-0">
                <div class="input-group iu2-fl-2"><label class="iu2-c-e56b6b">无差别攻击条件</label>
                    <div class="iu2-d-flex--gap-3px">
                        <select class="iu2-fl-1" onchange="updateSkillCondSelect('indiscriminateCondition','status_id', this.value)"><option value="">-状态-</option>${getAllStatusOptions().map(so=>`<option value="${so.id}" ${s.indiscriminateCondition?.status_id===so.id?'selected':''}>${so.name}</option>`).join('')}</select>
                        <select class="iu2-w-52px" onchange="updateSkillCondSelect('indiscriminateCondition','op', this.value)">${Object.entries(CONDITION_OPS).map(([k,v])=>`<option value="${k}" ${s.indiscriminateCondition?.op===k?'selected':''}>${v}</option>`).join('')}</select>
                        <input class="iu2-w-46px" type="number" min="-99999999" max="99999999" step="1" value="${s.indiscriminateCondition?.value??0}" onchange="updateSkillCondSelect('indiscriminateCondition','value', this.value)">
                    </div></div>
            </div>
        </div>
        <div><div class="section-sub"><span class="iu2-fs-08rem">技能效果</span><button class="btn btn-secondary btn-sm" onclick="addEffect(-1)">+</button></div>
        <div class="iu2-d-flex--gap-4px--flexwrap-wrap--mb-8px">
            <button class="qbtn qbtn-red" onclick="addQuickEffect('on_hit','apply_status',null)">[施加状态]</button>
            <button class="qbtn qbtn-green" onclick="addQuickEffect('on_hit','gain_status',null)">[获得状态]</button>
            <button class="qbtn qbtn-blue" onclick="addQuickEffect('on_hit','consume_status',null)">[消耗状态]</button>
            <button class="qbtn qbtn-gold" onclick="addQuickEffect('on_hit','add_global_resource',null)">[获得资源]</button>
            <button class="qbtn qbtn-red" onclick="addQuickEffect('on_hit','fixed_damage',null)">[固定伤害]</button>
            <button class="qbtn qbtn-purple" onclick="addQuickEffect('on_use','mod_coin_power',null)">[修正硬币]</button>
            <button class="qbtn qbtn-gold" onclick="addQuickEffect('on_heads_hit','trigger_reuse_coin',null)">[正面重投]</button>
        </div>${renderEffectList(s.effects, -1)}</div>
        <div><div class="section-sub"><span class="iu2-c-coinyellow">硬币效果</span></div>
            ${(s.coins||[]).map((c,i)=>`
                <div class="coin-box${c.isIndestructible?' indestructible':''}">
                    <div class="coin-head">
                        <span class="coin-title">硬币 #${i+1}</span>
                        <div class="coin-meta">
                            <span>威力:<input type="number" min="-99999999" max="99999999" step="1" value="${c.coinPower ?? s.coinPower}" onchange="updateSkillCoinProperty(${i}, 'coinPower', parseInt(this.value)||0)"></span>
                            <label class="coin-toggle">
                                ${window.icon('lock')} <select class="iu2-ml-2px" onchange="updateSkillCoinProperty(${i}, 'isIndestructible', this.value==='1')">
                                    <option value="0" ${c.isIndestructible?'':'selected'}>可摧毁</option>
                                    <option value="1" ${c.isIndestructible?'selected':''}>不可摧毁</option>
                                </select>
                            </label>
                            <select class="coin-select" onchange="updateSkillCoinProperty(${i}, 'coinType', this.value)">
                                <option value="plus" ${(!c.coinType||c.coinType==='plus')?'selected':''}>加算(+)</option>
                                <option value="minus" ${c.coinType==='minus'?'selected':''}>减算(−)</option>
                            </select>
                            <button class="btn btn-secondary btn-sm" onclick="addEffect(${i})">+效果</button>
                        </div>
                    </div>
                    ${renderEffectList(c.effects, i)}
                </div>`).join('')}
        </div>
        <!-- ★ 2026-10-18: 合并 skill_editor.html —— 积木直接内嵌在本页，不再跳独立页。
             与上方表单是**同一份数据**（skill-blocks 直接改 skill.effects / coins[i].effects）。 -->
        <details class="editor-section" id="blocks-section"${window.isBlockMode() ? ' open' : ''}>
            <summary class="section-header">
                <span>积木式编辑</span>
            </summary>
            <div id="blocks-host"></div>
            <div id="coins-host"></div>
        </details>
        <button class="btn btn-danger iu2-w-100--mt-20px" onclick="if(confirm('删除?')) { window.unitDatabase[editingUnitIndex].skills.splice(editingSkillIndex,1); window.saveData(); startEditUnit(editingUnitIndex); }">删除技能</button>
        <div class="iu2-h-50px"></div>
    </div>`;
    // ★ 合并后：把积木目标指到本技能并渲染（会清掉 sp/status/panic 通道，避免面板粘住）
    if (window.SkillBlocks && typeof window.SkillBlocks.focusSkill === 'function') {
        try { window.SkillBlocks.focusSkill(editingUnitIndex, sIdx); }
        catch (e) { console.warn('[blocks] 技能积木渲染失败:', e && e.message); }
    }
    editor.scrollIntoView({behavior:'smooth'});
}

window.updateSkillKV = (k,v) => {
    if (k === 'coinCount') return window.updateSkillCoins(v);
    const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex]; s[k] = ['basePower','coinPower','coinCount','attackWeight','ammoCost','offenseOffset','defenseOffset','replacePerTurnMax'].includes(k)?Number(v):v; window.saveData(); if (k === 'type') editSkillDetail(editingSkillIndex); }

// ★★★ 高级技能字段的编辑入口 (预设里在用、此前 UI 配不了的字段) ★★★
//   硬币类型默认: 一次性把该技能全部硬币设为加算/减算 (减算技能如 橘雪莉 / 罗佳的绝望系)
window.updateSkillCoinDefault = (v) => {
    const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex];
    s.coinTypeDefault = v;
    (s.coins || []).forEach(c => { c.coinType = v; });
    window.saveData(); editSkillDetail(editingSkillIndex);
};
//   取消条件 / 无差别攻击条件: 与 replaceCondition 同构的 {status_id, op, value}
window.updateSkillCondSelect = (field, k, v) => {
    const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex];
    if (!s[field]) s[field] = {};
    if (v === '' && k === 'status_id') { delete s[field]; window.saveData(); return; }
    s[field][k] = (k === 'value') ? Number(v) : v;
    window.saveData();
};

// ★★★ 替换条件选择器 ★★★
window.updateReplaceConditionSelect = function(k, v) {
    const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex];
    if (!s.replaceCondition) s.replaceCondition = { type: 'status_count', target: 'self' };
    s.replaceCondition[k] = (k === 'value') ? (parseInt(v)||0) : v;
    window.saveData();
}
// (保留旧版兼容)
window.updateReplaceCondition = function(str) { /* deprecated - use selectors above */ }
window.updateSkillCoins = (n) => { n = Number(n);
    if (!Number.isInteger(n) || n < 1 || n > 100) return;
    const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex];
    if (!Array.isArray(s.coins)) s.coins = [];
    if (s.coins.length > n) s.coins.length = n;
    while (s.coins.length < n) s.coins.push({coinType:'plus', isIndestructible:false, coinPower:s.coinPower, effects:[]});
    s.coinCount = n;
    window.saveData();
    editSkillDetail(editingSkillIndex);
};

window.editSinCost = function() {
    const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex];
    if (!s.sinCost) s.sinCost = {};
    const sinNames = SIN_TYPES || { wrath:'愤怒', lust:'色欲', sloth:'怠惰', gluttony:'暴食', gloom:'忧郁', pride:'傲慢', envy:'嫉妒' };
    let html = '<div class="overlay-modal"><div class="modal-box"><h4>设置罪孽资源消耗</h4>';
    for (const [id, name] of Object.entries(sinNames)) {
        const val = s.sinCost[id] || 0;
        html += `<div class="modal-row"><span>${name}</span><input type="number" step="1" min="0" max="9" value="${val}" id="sin-cost-${id}"></div>`;
    }
    html += `<button class="btn btn-primary iu2-w-100--mt-14px" onclick="saveSinCost()">确认</button>`;
    html += `<button class="btn btn-secondary iu2-w-100--mt-6px" onclick="closeSinCost()">取消</button></div></div>`;
    const div = document.createElement('div');
    div.id = 'sin-cost-overlay';
    div.innerHTML = html;
    document.body.appendChild(div);
}
window.saveSinCost = function() {
    const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex];
    if (!s.sinCost) s.sinCost = {};
    for (const id of Object.keys(SIN_TYPES || { wrath:1, lust:1, sloth:1, gluttony:1, gloom:1, pride:1, envy:1 })) {
        const el = document.getElementById(`sin-cost-${id}`);
        s.sinCost[id] = el ? parseInt(el.value) || 0 : 0;
    }
    window.saveData();
    closeSinCost();
    editSkillDetail(editingSkillIndex);
}
window.closeSinCost = function() {
    const el = document.getElementById('sin-cost-overlay');
    if (el) el.remove();
}

window.updateSkillCoinProperty = (cIdx, k, v) => {
    const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex];
    if (s.coins && s.coins[cIdx]) {
        s.coins[cIdx][k] = v;
        window.saveData();
    }
}

window.addPassive = () => { window.unitDatabase[editingUnitIndex].passives.push({name:freshInternalKey("passive"),displayName:"新被动", effects:[]}); window.saveData(); startEditUnit(editingUnitIndex); }
window.editPassiveDetail = (pIdx) => {
    editingPassiveIndex = pIdx;
    const p = window.unitDatabase[editingUnitIndex].passives[pIdx];
    const editor = document.getElementById('editor-area');
    editor.innerHTML = `
    <div class="editor-section iu2-bc-d4a017">
        <div class="section-header"><span>被动: ${p.displayName||p.name}</span><button class="btn btn-secondary btn-sm" onclick="startEditUnit(${editingUnitIndex})">返回</button></div>
        <div class="input-group full-width"><label>名称</label><input type="text" data-display-name maxlength="60" value="${p.displayName||p.name}" onchange="setDisplayName('Passive',this)"></div>
        <div class="iu2-mt-15px"><div class="section-header iu2-bd-none"><span class="iu2-fs-08rem">效果</span><button class="btn btn-secondary btn-sm" onclick="addPassiveEffect()">+</button></div>${renderEffectList(p.effects, -4)}</div>
        <button class="btn btn-danger iu2-w-100--mt-20px" onclick="if(confirm('删除?')) { window.unitDatabase[editingUnitIndex].passives.splice(editingPassiveIndex,1); window.saveData(); startEditUnit(editingUnitIndex); }">删除被动</button>
    </div>`;
}
window.updatePassiveKV = (k,v) => { window.unitDatabase[editingUnitIndex].passives[editingPassiveIndex][k]=v; window.saveData(); }
window.addPassiveEffect = () => { if(!window.unitDatabase[editingUnitIndex].passives[editingPassiveIndex].effects) window.unitDatabase[editingUnitIndex].passives[editingPassiveIndex].effects=[]; window.unitDatabase[editingUnitIndex].passives[editingPassiveIndex].effects.push({trigger:'passive', action:'mod_power', params:{value_base:1, value_mode:'fixed'}}); window.saveData(); editPassiveDetail(editingPassiveIndex); }

let editingStatusIndex = -1;

window.renderStatusList = function(keyword) {
    const c = document.getElementById('status-list-container');
    if (!c) return;
    const kw = (keyword || '').trim().toLowerCase();
    const list = window.customStatusDatabase.map((s, i) => ({ s, i }))
        .filter(({ i }) => !kw || String(i)===kw);
    const catInfo = { temporary: { label: '增益/减益', color: '#d8cf7a' }, resource: { label: '资源', color: '#5b8fd4' }, status: { label: '异常', color: '#e56b6b' } };
    const cards = list.length === 0
        ? `<div class="empty-hint iu2-gridcolumn-span2">${window.icon('search')}没有匹配「${keyword}」的状态</div>`
        : list.map(({ s, i }) => {
            const cat = catInfo[s.category] || catInfo.status;
            // ★ 2026-10-22: 列表卡片显示 Wiki 描述（来自 js/status-meta.js）。
            //   只做展示，不参与任何结算；没有元数据的自定义状态不显示这一行。
            const _m = (window.STATUS_META && window.STATUS_META.byStatusId) ? window.STATUS_META.byStatusId[s.id] : null;
            const _plain = (d) => String(d || '')
                .replace(/<br\s*\/?>/gi, ' ')
                .replace(/\[\[[^\]|]+\|([^\]]+)\]\]/g, '$1')
                .replace(/\[\[([^\]]+)\]\]/g, '$1')
                .replace(/\{(\d)\}/g, 'N')
                .replace(/\s+/g, ' ').trim();
            const _esc = (x) => String(x == null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
            const _desc = _m && _m.desc ? _plain(_m.desc) : '';
            return `
        <div class="editor-section iu2-m-0--bc-rgba2011639204--cursor-pointer--pad-10px" onclick="startEditStatus(${i})">
            <div class="iu2-c-goldbright--fw-bold--overflow-hidden--te-ellipsis">${s.displayName||s.name}</div>
            
            <div class="iu2-mt-4px"><span class="sin-badge" style="color:${cat.color};">${cat.label}</span></div>
            ${_desc ? `<div class="iu2-fs-068rem--c-textdim--ff-uimonospacemonospace--overf" title="${_esc(_desc)}">${_esc(_desc)}</div>` : ''}
        </div>`;
        }).join('');
    c.innerHTML = cards + `<button class="btn btn-primary iu2-gridcolumn-span2--mt-10px" onclick="createNewStatus()">${window.icon('plus')} 新建状态</button>`;
    // 搜索框插入到列表容器上方 (仅插入一次)
    const section = document.getElementById('status-list-section');
    if (section && !document.getElementById('status-search-box')) {
        const box = document.createElement('div');
        box.id = 'status-search-box';
        box.className = 'search-box';
        box.innerHTML = `<select aria-label="筛选状态" onchange="renderStatusList(this.value)"><option value="">全部状态</option></select>`;
        section.insertBefore(box, c);
    }
    const filter = document.querySelector?.('#status-search-box select');
    if (filter) {
        filter.replaceChildren(new window.Option('全部状态',''),...window.customStatusDatabase.map((st,i)=>new window.Option(st.name,String(i))));
        filter.value=kw;
    }
}
window.createNewStatus = () => {
    const tpl = (typeof STATUS_TEMPLATES !== 'undefined') ? STATUS_TEMPLATES['effect'] : null;
    const _n = window.customStatusDatabase.filter(x=>x.id&&x.id.startsWith('st_')).length+1;
    const s = { id: `st_${Date.now()}`, name: `自定义状态-${_n}`, category: tpl ? tpl.category : 'status', events: [], schema: 2 };
    if (tpl) {
        s.template = 'effect';
        s.dims = JSON.parse(JSON.stringify(tpl.dims));
        s.decay = JSON.parse(JSON.stringify(tpl.decay));
        s.settle = JSON.parse(JSON.stringify(tpl.settle));
        s.primary = tpl.primary;
        s.maxPotency = tpl.dims.potency.max;
        s.maxCount = tpl.dims.count.max;
    }
    window.customStatusDatabase.push(s);
    window.saveStatusData(); renderStatusList(); startEditStatus(window.customStatusDatabase.length - 1);
}
window.startEditStatus = (idx) => {
    editingStatusIndex = idx;
    const s = window.customStatusDatabase[idx];
    document.getElementById('status-list-section').style.display = 'none';
    document.getElementById('status-edit-area').style.display = 'block';
    document.getElementById('edit-status-name').innerText = s.name;
    // §3.10b: 状态语句预览（同技能编辑器风格）
    let _pv = document.getElementById('sb-status-preview');
    if (!_pv && document.getElementById('edit-status-name')) {
        _pv = document.createElement('div');
        _pv.id = 'sb-status-preview';
        _pv.style.cssText = 'font-size:0.72rem;color:#c9a35c;margin:4px 0 8px;';
        document.getElementById('edit-status-name').parentNode.insertBefore(_pv, document.getElementById('edit-status-name').nextSibling);
    }
    // 去掉彩色 emoji（原先句首带一个彩色符号）
    if (_pv) _pv.textContent = (window.getStatusSentence ? window.getStatusSentence(s) : '');
    document.getElementById('st-name').value = s.name;
    const desc=document.getElementById('st-desc'); if (desc) desc.textContent=s.description||'';
    document.getElementById('st-max-potency').value = s.maxPotency || 99;
    document.getElementById('st-max-count').value = s.maxCount || 99;
    // 填充四轴表单 (强度/层数/衰减/结算)
    if (window.fillAxisForm) window.fillAxisForm(s);
    // ★★★ 填充扩展属性 (powerFrom*/resOverride/护盾联动/noExtraGain) ★★★
    if (window.fillExtForm) window.fillExtForm(s);
    renderStatusEvents();
}
window.closeStatusEditor = () => {
    document.getElementById('status-list-section').style.display = 'block';
    document.getElementById('status-edit-area').style.display = 'none';
    renderStatusList();
}
window.updateCurrentStatus = (k,v) => {
    const s = window.customStatusDatabase[editingStatusIndex];
    s[k] = v;
    // 上限输入与四轴保持同步
    if (k === 'maxPotency' || k === 'maxCount') {
        if (!s.dims) s.dims = { potency: {on:true,max:99}, count: {on:true,max:99} };
        if (k === 'maxPotency') s.dims.potency.max = parseInt(v) || 99;
        else s.dims.count.max = parseInt(v) || 99;
        const defObj = (typeof STATUS_TYPES !== 'undefined') ? STATUS_TYPES[s.id] : null;
        if (defObj) delete defObj._rt;
    }
    window.saveStatusData();
    if (window.saveData) { /* 状态不写入单位库 */ }
}
window.deleteCurrentStatus = () => { if(confirm("删除?")) { window.customStatusDatabase.splice(editingStatusIndex,1); window.saveStatusData(); closeStatusEditor(); } }

// ★★★ 状态扩展属性编辑器 ★★★
//   引擎侧这些字段早已支持 (refreshStatusTypes 白名单 + getStatusRuntime + calculateStats),
//   但编辑界面此前只暴露 名称/ID/四轴/上限/描述 —— 自定义状态因此表达不出
//   「伤害随强度或层数成长」「抗性覆盖」「护盾联动」「层数不额外获得」。
//   写法: 扁平键 (noExtraGain / shieldPerCount) 或 "组.字段" (powerFromCount.mult / resOverride.slash)。
window.updateStatusExt = function(k, v) {
    const s = window.customStatusDatabase[editingStatusIndex];
    if (!s) return;
    const num = Number(v);
    if (k === 'noExtraGain') {
        if (v) s.noExtraGain = true; else delete s.noExtraGain;
    } else if (k.indexOf('.') < 0) {
        // 扁平数值字段
        if (num) s[k] = num; else delete s[k];
    } else {
        const parts = k.split('.');
        const group = parts[0], field = parts[1];
        if (!s[group]) s[group] = {};
        if (num) s[group][field] = num; else delete s[group][field];
        if (Object.keys(s[group]).length === 0) delete s[group];   // 全空则移除整组
    }
    // 运行时缓存失效 —— 否则 getStatusRuntime 会返回旧的 _rt, 新字段读不到
    const defObj = (typeof STATUS_TYPES !== 'undefined') ? STATUS_TYPES[s.id] : null;
    if (defObj) delete defObj._rt;
    window.saveStatusData();          // 内部会调用 refreshStatusTypes() 同步进 STATUS_TYPES
    if (window.refreshStatusTypes) window.refreshStatusTypes();
};
window.fillExtForm = function(s) {
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = (v === undefined || v === null) ? '' : v; };
    const chk = (id, v) => { const e = document.getElementById(id); if (e) e.value = String(!!v); };
    chk('st-no-extra-gain', s.noExtraGain);
    set('st-shield-per-count', s.shieldPerCount);
    set('st-wcorp-shield-per-count', s.wCorpShieldPerCount);
    set('st-shield-loss-consume', s.onShieldLossConsume);
    const pf = (prefix, o) => { set(prefix + '-per', o && o.per); set(prefix + '-mult', o && o.mult); set(prefix + '-cap', o && o.cap); };
    pf('st-pfp', s.powerFromPotency);
    pf('st-pfc', s.powerFromCount);
    const ro = s.resOverride || {};
    set('st-res-slash', ro.slash); set('st-res-pierce', ro.pierce); set('st-res-blunt', ro.blunt);
};

window.renderStatusEvents = function() {
    const c = document.getElementById('event-list-container');
    if (!window.customStatusDatabase[editingStatusIndex]) return;
    const events = window.customStatusDatabase[editingStatusIndex].events || [];
    c.innerHTML = events.map((evt, i) => `
        <div class="effect-block iu2-bc-555">
            <div class="logic-row">
                <select class="iu2-fl-1--fs-075rem" onchange="updateStatusEvent(${i}, 'trigger', this.value)">${Object.entries(TRIGGERS).map(([k,v])=>`<option value="${k}" ${evt.trigger===k?'selected':''}>${v}</option>`).join('')}</select>
            </div>
            ${renderConditionBuilder(evt.condition || {}, -3, i)}
            <div class="logic-row iu2-mt-5px">
                <select class="iu2-fl-1" onchange="updateStatusEvent(${i}, 'action', this.value)">${Object.entries(EFFECTS).map(([k,v])=>`<option value="${k}" ${evt.action===k?'selected':''}>${v.name}</option>`).join('')}</select>
            </div>
            <div class="param-grid">${renderEffectParams(evt, -3, i)}</div>
            <button class="btn btn-danger btn-sm iu2-mt-5px--w-100" onclick="removeStatusEvent(${i})">移除</button>
        </div>
    `).join('');
    // ★★★ P7 (2026-10-18): 逻辑事件同时渲染成**积木**（#status-blocks-host）★★★
    //   与技能积木共用 renderBlock/setter/条件编辑器，保存走 saveStatusData()（不写单位库）。
    //   旧表单仍完整保留在下方 <details> 里作 fallback —— 两套 UI 改的是同一个 status.events 数组。
    if (window.SkillBlocks && typeof window.SkillBlocks.renderStatus === 'function') {
        try { window.SkillBlocks.renderStatus(editingStatusIndex); } catch (e) { console.warn('[status-blocks] 渲染失败:', e && e.message); }
    }
    // ★★★ 监工整改(09-14): 状态事件的 Wiki 风格整句描述（与技能侧同一句子组装器）★★★
    if (window.SkillBlocks && typeof window.SkillBlocks.refreshStatusDesc === 'function') {
        window.SkillBlocks.refreshStatusDesc();
    }
}
window.updateStatusEvent = (i, k, val) => { window.customStatusDatabase[editingStatusIndex].events[i][k] = val; window.saveStatusData(); renderStatusEvents(); }
window.updateStatusEventParam = (eIdx, k, v) => {
    if(!window.customStatusDatabase[editingStatusIndex].events[eIdx].params) window.customStatusDatabase[editingStatusIndex].events[eIdx].params = {};
    window.customStatusDatabase[editingStatusIndex].events[eIdx].params[k] = v;
    window.saveStatusData();
}
// ============================================================
// ★★★ 自定义恐慌效果 (Wiki《理智值》) ★★★
//   恐慌类型可由使用者自定义: 每种类型带「士气低落」(理智 ≤ -20) 与「陷入恐慌」(理智 = -45) 两套效果。
//   保存后立即合并进 PANIC_TYPES / PANIC_FX, 引擎侧 getPanicType / panicFxOf 直接读到, 无需重启。
//   效果字段与引擎的 PANIC_FX 对齐 (turnStart / turnEnd / allCoinsTails / hpLoss / allySpLoss / clashHpCost)。
// ============================================================
window.customPanicDatabase = window.customPanicDatabase || [];

window.savePanicData = function() {
    try { localStorage.setItem('limbus_custom_panics_v1', JSON.stringify(window.customPanicDatabase)); } catch (e) { }
    window.registerCustomPanicTypes();
};
window.loadPanicData = function() {
    try {
        const raw = localStorage.getItem('limbus_custom_panics_v1');
        if (raw) window.customPanicDatabase = JSON.parse(raw) || [];
    } catch (e) { }
    window.registerCustomPanicTypes();
};
window.ensurePanicSection = function() {
    if (document.getElementById('panic-list-section')) return;
    const host = document.querySelector('.container') || document.body;
    const sec = document.createElement('section');
    sec.id = 'panic-list-section';
    sec.style.cssText = 'margin-top:24px;';
    sec.innerHTML = `
        <div class="iu2-d-flex--jc-spacebetween--ai-center--fs-072rem--c-gol">
            <span>恐慌类型 · 自定义恐慌效果</span>
        </div>
        <div class="iu2-d-grid--gridtemplatecolumns-1fr1fr--gap-8px" id="panic-list-container"></div>
        <div class="iu2-d-none--mt-14px" id="panic-edit-area"></div>`;
    host.appendChild(sec);
    window.renderPanicList();
};
window.panicStatusOptions = function(sel) {
    const tbl = (typeof STATUS_TYPES !== 'undefined') ? STATUS_TYPES : {};
    return Object.keys(tbl).map((k) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${tbl[k].name || k}</option>`).join('');
};
window.renderPanicList = function() {
    const c = document.getElementById('panic-list-container');
    if (!c) return;
    const presets = (window._builtinPanicKeys || []).filter((id) => Object.hasOwn(PANIC_FX, id));
    c.innerHTML = (window.customPanicDatabase.length === 0
        ? `<div class="empty-hint iu2-gridcolumn-span2">还没有自定义恐慌类型 —— 下面新建一个, 它会出现在每个角色的「恐慌类型」下拉框里</div>`
        : window.customPanicDatabase.map((p, i) => `
        <div class="editor-section iu2-m-0--pad-10px--cursor-pointer" onclick="startEditPanic(${i})">
            <div class="iu2-c-goldbright--fw-bold">${p.displayName||p.name}</div>
            <div class="iu2-fs-068rem--c-textdim--ff-uimonospacemonospace">${p.id}</div>
        </div>`).join(''))
        + `<div class="input-group iu2-gridcolumn-span2">
            <label for="panic-preset">恐慌模板</label>
            <select id="panic-preset"><option value="">空白模板</option>
                ${presets.map((_, i) => `<option value="${i}"></option>`).join('')}
            </select>
            <button class="btn btn-primary" onclick="newCustomPanic()">新建恐慌类型</button>
        </div>`;
    Array.from(c.querySelectorAll('#panic-preset option')).slice(1).forEach((option, i) => {
        option.value = presets[i];
        option.textContent = PANIC_TYPES[presets[i]].name || presets[i];
    });
};
window.newCustomPanic = function() {
    const selected = document.getElementById('panic-preset')?.value;
    const presetId = (window._builtinPanicKeys || []).includes(selected) && Object.hasOwn(PANIC_FX, selected)
        ? selected : null;
    const preset = presetId ? PANIC_TYPES[presetId] : null;
    const effects = presetId ? PANIC_FX[presetId] : {};
    const number = window.customPanicDatabase.filter((p) => p.id?.startsWith('cp_')).length + 1;
    const idBase = 'cp_' + Date.now();
    let id = idBase;
    for (let suffix = 2; window.customPanicDatabase.some((p) => p.id === id); suffix++) {
        id = idBase + '_' + suffix;
    }
    window.customPanicDatabase.push({
        id,
        name: preset ? `${preset.name || presetId}（自定义）` : '自定义恐慌-' + number,
        lowDesc: preset?.low || '',
        panicDesc: preset?.panic || '',
        low: JSON.parse(JSON.stringify(effects.low || {})),
        panic: JSON.parse(JSON.stringify(effects.panic || {})),
    });
    window.savePanicData(); window.renderPanicList();
    window.startEditPanic(window.customPanicDatabase.length - 1);
};
window.deleteCustomPanic = function() {
    if (!confirm('删除该自定义恐慌类型?')) return;
    window.customPanicDatabase.splice(editingPanicIndex, 1);
    window.savePanicData(); window.closePanicEditor();
};
window.startEditPanic = function(idx) {
    editingPanicIndex = idx;
    const p = window.customPanicDatabase[idx];
    if (!p) { if (window.log) window.log('恐慌类型索引无效: ' + idx, 'warn'); return; }
    // ★ 只隐藏**列表容器** —— panic-edit-area 是本 section 的子元素,
    //   若隐藏整个 panic-list-section, 编辑区会跟着一起消失 (点了"什么反应都没有")。
    // ★ 加 null 守卫: 恐慌区只在状态编辑器页挂载, 其它页面若误调此函数,
    //   原写法会抛 TypeError 直接中断整段脚本。
    const listBox = document.getElementById('panic-list-container');
    const area = document.getElementById('panic-edit-area');
    if (!area) { if (window.log) window.log('恐慌编辑区尚未挂载（本页非状态编辑器页）', 'warn'); return; }
    if (listBox) listBox.style.display = 'none';
    area.style.display = 'block';
    const rowEditor = (lvl, label, when) => {
        const rows = ((p[lvl] || {})[when] || []).map((r, i) => `
            <div class="input-row iu2-mb-4px">
                <div class="input-group iu2-fl-2"><label>状态</label><select onchange="updatePanicRow('${lvl}','${when}',${i},0,this.value)">${window.panicStatusOptions(r[0])}</select></div>
                <div class="input-group"><label>强度</label><input type="number" min="-99999999" max="99999999" step="1" value="${r[1] || 0}" onchange="updatePanicRow('${lvl}','${when}',${i},1,this.value)"></div>
                <div class="input-group"><label>层数</label><input type="number" min="-99999999" max="99999999" step="1" value="${r[2] || 0}" onchange="updatePanicRow('${lvl}','${when}',${i},2,this.value)"></div>
                <button class="btn btn-danger btn-sm iu2-alignself-end" onclick="removePanicRow('${lvl}','${when}',${i})">×</button>
            </div>`).join('');
        return `<div class="iu2-mb-10px--borderleft-2pxsolidrgba2011639204--pl-8px">
            <div class="section-sub"><span>${label} · ${when === 'turnStart' ? '回合开始时' : '回合结束时'}施加状态</span>
            <button class="btn btn-add btn-sm iu2-w-auto" onclick="addPanicRow('${lvl}','${when}')">＋</button></div>
            ${rows || '<div class="empty-hint">无</div>'}</div>`;
    };
    // ★★★ 数值型恐慌效果字段的通用输入框 ★★★
    //   updatePanicFlag 对数值做 `if (num) 存入 else 删除`, 因此 0 表示"不启用",
    //   负数(如 clashPowerFlat:-1) 也能正确保存。
    const numField = (lvl, key, label) => `
            <div class="input-group"><label>${label}</label><input type="number" min="-99999999" max="99999999" step="1" value="${(p[lvl] && p[lvl][key]) || 0}" onchange="updatePanicFlag('${lvl}','${key}',this.value)"></div>`;
    // ★★★ 字段与引擎 PANIC_FX 全量对齐 (17 个) ★★★
    //   此前只暴露 6 个, 其余 11 个引擎虽已接线却无法在编辑器里编辑
    //   —— 自定义恐慌因此表达不出「暗算 / 贾丘 / 憎恶 / 血戏 / 忧郁 / 暗腕 / 荆棘 / 不洁 / 安息」等类型。
    const flagEditor = (lvl, label) => `<div class="iu2-mb-10px">
        <div class="section-sub"><span>${label} · 特殊效果</span></div>
        <div class="input-row">
            <div class="input-group"><label>所有硬币朝向</label><select onchange="updatePanicFlag('${lvl}','allCoinsTails', this.value==='1')">
                <option value="0" ${p[lvl] && p[lvl].allCoinsTails?'':'selected'}>正常投掷</option>
                <option value="1" ${p[lvl] && p[lvl].allCoinsTails?'selected':''}>必定是反面 (苍白恐慌 / 噪音恐慌)</option>
            </select></div>
            <div class="input-group"><label>每次拼点</label><select onchange="updatePanicFlag('${lvl}','clashHpCost', this.value==='1' ? 2 : 0)">
                <option value="0" ${p[lvl] && p[lvl].clashHpCost?'':'selected'}>无额外代价</option>
                <option value="1" ${p[lvl] && p[lvl].clashHpCost?'selected':''}>使自身失去 2 点体力 (分裂)</option>
            </select></div>
        </div>
        <div class="input-row iu2-mt-4px">
            ${numField(lvl, 'hpLoss', '回合开始失去体力')}
            ${numField(lvl, 'allySpLoss', '回合开始随机友方失去理智')}
            ${numField(lvl, 'poiseLoss', '呼吸法强度减少 (安息)')}
        </div>
        <div class="section-sub iu2-mt-6px"><span>拼点修正</span></div>
        <div class="input-row">
            ${numField(lvl, 'clashPowerFlat', '拼点威力固定增减 (暗腕, 可负)')}
            ${numField(lvl, 'clashPenaltyOnTails', '硬币反面时拼点威力降低 (忧郁)')}
            ${numField(lvl, 'clashVsBleed', '对带流血目标拼点威力提升 (血戏)')}
        </div>
        <div class="input-row">
            ${numField(lvl, 'onClashWinDmgUp', '拼点胜利获得伤害强化 (荆棘)')}
            ${numField(lvl, 'onClashWinUp', '拼点胜利下回合攻击等级提升 (憎恶)')}
            ${numField(lvl, 'onClashLoseDefUp', '拼点失败获得防御等级提升 (憎恶)')}
            ${numField(lvl, 'onClashLoseTargetSpLoss', '拼点失败使目标失去理智 (不洁)')}
        </div>
        <div class="section-sub iu2-mt-6px"><span>伤害修正</span></div>
        <div class="input-row">
            ${numField(lvl, 'dmgVsSlower', '对速度较低目标伤害 +N% (暗算)')}
            ${numField(lvl, 'dmgVsNonHonglu', '对非「鸿璐」标签目标伤害 +N% (贾丘)')}
            ${numField(lvl, 'healOnHitFromBleed', '命中带流血目标时按流血强度回血比例 (血戏)')}
        </div></div>`;
    area.innerHTML = `
        <div class="editor-section">
            <div class="section-header"><span>编辑恐慌类型</span>
                <button class="btn btn-secondary btn-sm" onclick="closePanicEditor()">返回</button></div>
            <div class="input-row">
                <div class="input-group"><label>显示名称</label><input type="text" data-display-name maxlength="60" value="${p.displayName||p.name}" onchange="updatePanicField('name', cleanLabel(this))"></div>

            </div>
            <!-- ★★★ P8: 积木式恐慌效果（js/panic-blocks.js 适配层）★★★
                 句子即 Wiki 语序（回合开始/结束 → 对自身施加 → 数值 → 状态），一块一个动作；
                 下方 <details> 里的 15 个原始字段仍然保留（fallback + 无原文不猜时的精确微调）。 -->
            <div id="panic-blocks-host"></div>
            <details>
                <summary>详细设置</summary>
            ${rowEditor('low', '士气低落', 'turnStart')}
            ${rowEditor('low', '士气低落', 'turnEnd')}
            ${flagEditor('low', '士气低落')}
            ${rowEditor('panic', '陷入恐慌', 'turnStart')}
            ${rowEditor('panic', '陷入恐慌', 'turnEnd')}
            ${flagEditor('panic', '陷入恐慌')}
            </details>
            <button class="btn btn-danger iu2-w-100--mt-20px" onclick="deleteCustomPanic()">删除该恐慌类型</button>
        </div>`;
    // ★ P8: 渲染积木（模块缺席时零影响 —— 旧表单照常可用）
    if (window.PanicBlocks && typeof window.PanicBlocks.render === 'function') {
        try { window.PanicBlocks.render(); } catch (e) { console.warn('[panic-blocks] 渲染失败:', e && e.message); }
    }
};
window.closePanicEditor = function() {
    document.getElementById('panic-edit-area').style.display = 'none';
    document.getElementById('panic-list-container').style.display = 'grid';
    window.renderPanicList();
};
window.updatePanicField = function(k, v) {
    window.customPanicDatabase[editingPanicIndex][k] = v;
    window.savePanicData();
};
window.addPanicRow = function(lvl, when) {
    const p = window.customPanicDatabase[editingPanicIndex];
    if (!p[lvl]) p[lvl] = {};
    if (!p[lvl][when]) p[lvl][when] = [];
    p[lvl][when].push(['fragile', 1, 0]);
    window.savePanicData(); window.startEditPanic(editingPanicIndex);
};
window.removePanicRow = function(lvl, when, i) {
    window.customPanicDatabase[editingPanicIndex][lvl][when].splice(i, 1);
    window.savePanicData(); window.startEditPanic(editingPanicIndex);
};
window.updatePanicRow = function(lvl, when, i, col, v) {
    const p = window.customPanicDatabase[editingPanicIndex];
    p[lvl][when][i][col] = (col === 0) ? v : Number(v);
    window.savePanicData();
};
window.updatePanicFlag = function(lvl, k, v) {
    const p = window.customPanicDatabase[editingPanicIndex];
    if (!p[lvl]) p[lvl] = {};
    const num = Number(v);
    if (k === 'allCoinsTails') { if (v) p[lvl][k] = true; else delete p[lvl][k]; }
    else if (num) p[lvl][k] = num;
    else delete p[lvl][k];
    window.savePanicData();
};

// 恐慌类型编辑器的当前索引 (对应上面的自定义恐慌模块)
let editingPanicIndex = -1;
// 状态页载入时: 读取自定义恐慌类型并挂上编辑区
window.initCustomPanicUI = function() {
    // ★★★ 数据注册与 UI 挂载必须分开 (2026-09-15 修) ★★★
    //   loadPanicData() 会把自定义恐慌注册进 PANIC_TYPES / PANIC_FX,
    //   而【单位编辑器】(editor.html) 的「恐慌类型」下拉框 (renderUnitEditor) 是**直接读 PANIC_TYPES** 的。
    //   原实现把 loadPanicData() 也放在页面守卫之后 → editor.html / index.html 上根本不注册,
    //   于是"在状态页新建了恐慌类型, 到单位编辑器里却选不到"。
    //   ⇒ 注册对所有页面生效; 只有 UI 区块是状态页专属。
    window.loadPanicData();
    // ★★★ N06-2: 恐慌类型 UI 归属【状态编辑器】页(status_editor.html) ★★★
    //   initCustomPanicUI 会随 editor_system.js 在【每个页面】的 DOMContentLoaded 执行 —— 恐慌区被
    //   重复 append 到各页的第一个 .container 里, 于是「编辑恐慌类型」的表单出现在技能/单位编辑页,
    //   看起来就像「打开了技能编辑页」。⇒ 只在状态编辑器页挂载。
    if (typeof location !== 'undefined' && location.pathname && !/status_editor/.test(location.pathname)) return;
    window.ensurePanicSection();
};
if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', window.initCustomPanicUI);
    else setTimeout(window.initCustomPanicUI, 0);
}

window.addStatusEvent = () => { window.customStatusDatabase[editingStatusIndex].events.push({trigger:'turn_start', action:'heal_hp', params:{value_base:0, value_mode:'fixed'}, condition:{}}); window.saveStatusData(); renderStatusEvents(); }


window.removeStatusEvent = (i) => { window.customStatusDatabase[editingStatusIndex].events.splice(i,1); window.saveStatusData(); renderStatusEvents(); }

function renderEffectList(effects, cIdx) {
    if(!effects || effects.length===0) return '<div class="form-hint iu2-op-06">（无效果 — 点击上方 + 添加）</div>';
    return effects.map((eff, eIdx) => `
        <div class="effect-card">
            <div class="iu2-d-flex--gap-5px--mb-5px">
                <select class="iu2-fl-1--fs-07rem" onchange="updateEffectVal(${cIdx}, ${eIdx}, 'trigger', this.value)">
                    ${Object.entries(TRIGGERS).map(([k,v]) => `<option value="${k}" ${eff.trigger===k?'selected':''}>${v}</option>`).join('')}
                </select>
                <select class="iu2-fl-15--fs-07rem" onchange="updateEffectVal(${cIdx}, ${eIdx}, 'action', this.value)">
                    ${Object.entries(EFFECTS).map(([k,v]) => `<option value="${k}" ${eff.action===k?'selected':''}>${v.name}</option>`).join('')}
                </select>
                <button class="btn btn-danger btn-sm" onclick="removeEffect(${cIdx}, ${eIdx})" title="移除此效果">${window.icon('close')}</button>
            </div>
            ${renderConditionBuilder(eff.condition || {}, cIdx, eIdx)}
            <div class="param-grid">${renderEffectParams(eff, cIdx, eIdx)}</div>
        </div>
    `).join('');
}

function getAllStatusOptions() {
    let list = [];
    if(typeof STATUS_TYPES !== 'undefined') {
        for(let id in STATUS_TYPES) {
            const sd = STATUS_TYPES[id];
            list.push({ id: id, name: sd.isCustom ? (sd.name + " (自定义)") : sd.name });
        }
    }
    // 兜底: 未合并进 STATUS_TYPES 的自定义状态
    if(window.customStatusDatabase) {
        window.customStatusDatabase.forEach(s => { if(!list.find(x => x.id === s.id)) list.push({id: s.id, name: s.name + " (自定义)"}); });
    }
    return list;
}

// §3.10b 积木模板表（Wiki 语序槽位）
const BLOCK_TEMPLATES = {
  apply_status: [
    {txt:"使"},{pill:"target"},{txt:"增加"},{num:"potency_base",suf:"级"},
    {pill:"status",key:"status_id"},{txt:"／"},{num:"count_base",suf:"层"}
  ],
  gain_status: [
    {txt:"使自身获得"},{num:"potency_base",suf:"级"},{num:"count_base",suf:"层"},
    {pill:"status",key:"status_id"}
  ],
  consume_status: [
    {txt:"消耗"},{pill:"target"},{txt:"的"},{num:"count_base",suf:"层"},
    {pill:"status",key:"status_id"}
  ],
  mod_damage_mult: [{txt:"使本技能造成的伤害+"},{num:"value_base",suf:"%"}],
  mod_coin_power: [{txt:"使本技能的硬币威力+"},{num:"value_base",suf:""}],
  mod_coin_dmg: [{txt:"使本硬币造成的伤害+"},{num:"value_base",suf:"%"}],
  mod_base_power: [{txt:"使本技能的基础威力+"},{num:"value_base",suf:""}],
  mod_final_power: [{txt:"使本技能的最终威力+"},{num:"value_base",suf:""}],
  lose_sp: [{txt:"使自身失去"},{num:"value_base",suf:"点理智"}],
  trigger_reuse_coin: [{txt:"重复使用本硬币"}]
};

// ★★★ 监工整改(2026-09-14): 技能详情页顶部「Wiki 风格描述」面板 ★★★
//   句子的唯一权威是 skill-blocks.js 的组装器（与 skill_editor.html 同口径）：
//   editor.html 已引入 js/skill-blocks.js；未引入的页面/测试环境退回本地 getEffectSentence。
function renderWikiDescPanel(s) {
    const esc = (x) => String(x === undefined || x === null ? '' : x)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    let lines = [];
    if (window.SkillBlocks && typeof window.SkillBlocks.describeSkill === 'function') {
        lines = window.SkillBlocks.describeSkill(s) || [];
    } else {
        const tl = (id) => {
            const t = (typeof TRIGGERS !== 'undefined') ? TRIGGERS : {};
            return String(t[id] || id).replace(/^◆\s*/, '').replace(/\s*\(.*?\)\s*$/, '');
        };
        (s.effects || []).forEach((e) => lines.push(tl(e.trigger) + '：' + getEffectSentence(e)));
        (s.coins || []).forEach((c, ci) => {
            const parts = [];
            if (Number(c.ammoCost) > 0) parts.push('消耗' + c.ammoCost + '发弹药');
            (c.effects || []).forEach((e) => parts.push(tl(e.trigger) + '，' + getEffectSentence(e)));
            if (parts.length) lines.push('硬币' + (ci + 1) + '：' + parts.join('；'));
        });
    }
    if (!lines.length) return '';
    return `<div class="cond-box iu2-bc-coinyellow--mb-8px">
        <div class="iu2-fs-066rem--c-coinyellow--ls-005em--mb-4px">技能效果预览</div>
        ${lines.map((l) => `<div class="iu2-fs-078rem--c-d8c9a8--lh-15">${esc(l)}</div>`).join('')}
    </div>`;
}

// §3.10b: 效果语句预览（Wiki 风格中文句子，只读）
function getEffectSentence(eff) {
    // ★★★ 监工整改(2026-09-14): 句子的唯一权威是 skill-blocks.js —— 与积木编辑器/描述面板同口径,
    //   支持动态数值模式(status_potency/stat_diff/multiply/expression 等)。
    //   editor.html 已引入 js/skill-blocks.js；未引入的页面与测试环境退回下方本地实现。
    if (window.SkillBlocks && typeof window.SkillBlocks.effectSentence === 'function') {
        try { const s = window.SkillBlocks.effectSentence(eff); if (s) return s; } catch (e) { /* 退回本地 */ }
    }
    const p = eff.params || {};
    const P = (k,d) => p[k+"_base"] !== undefined ? p[k+"_base"] : (p[k] !== undefined ? p[k] : d);
    const stName = (id) => { try { const d = STATUS_TYPES[id]; return d ? d.name : id; } catch(e) { return id; } };
    const tgt = p.target === "target" ? "目标" : "自身";
    switch(eff.action) {
      case "apply_status": {
        let parts = [];
        if (P("potency_base",0) > 0) parts.push("增加" + P("potency_base",1) + "级" + stName(p.status_id) + "强度");
        if (P("count_base",0) > 0) parts.push("施加" + P("count_base",1) + "层" + stName(p.status_id));
        return "使" + tgt + parts.join(" 并 ");
      }
      case "gain_status": {
        let parts = [];
        if (P("potency_base",0) > 0) parts.push(P("potency_base",1) + "级" + stName(p.status_id) + "强度");
        if (P("count_base",0) > 0) parts.push(P("count_base",1) + "层" + stName(p.status_id));
        return "使自身获得 " + parts.join(" 和 ");
      }
      case "consume_status": return "消耗" + tgt + "的" + P("count_base",1) + "层" + stName(p.status_id);
      case "mod_damage_mult": return "使伤害+" + P("value_base",0) + "%";
      case "mod_coin_power": return "使硬币威力+" + P("value_base",0);
      case "mod_coin_dmg": return "使本硬币伤害+" + P("value_base",0) + "%";
      case "mod_base_power": return "使基础威力+" + P("value_base",0);
      case "mod_final_power": return "使最终威力+" + P("value_base",0);
      case "mod_clash_power": return "使拼点威力+" + P("value_base",0);
      case "lose_sp": return "使自身失去" + P("value_base",0) + "点理智";
      case "heal_sp": return "使自身恢复" + P("value_base",0) + "点理智";
      case "gain_shield": return "获得护盾";
      case "trigger_reuse_coin": return "重复使用本硬币";
      default: return eff.action;
    }
}

function renderEffectParams(eff, cIdx, eIdx) {
    const def = EFFECTS[eff.action];
    if(!def) return '';
    // §3.10b: Wiki 风格语句预览（只读，在参数编辑器上方）
    // 去掉彩色 emoji（原先句首带一个彩色符号）
    const _preview = '<div class="sb-sentence iu2-fs-072rem--c-c9a35c--mb-4px--pad-2px0">'
        + getEffectSentence(eff) + '</div>';
    let updateFnName = `updateEffectParam(${cIdx}, ${eIdx}`;
    if(cIdx === -3) updateFnName = `updateStatusEventParam(${eIdx}`;
    const uniquePrefix = `eff_${cIdx}_${eIdx}`;

    return _preview + def.inputs.map((input, inputIdx) => {
        const key = input.k;
        const type = input.type;
        const params = eff.params || {};
        
        if (type === 'dynamic') {
            const mode = params[`${key}_mode`] || 'fixed';
            const modeDef = VALUE_MODES[mode];
            const isStatusField = (key === 'potency' || key === 'count');
            let block = `<div class="dyn-block" data-dyn-key="${uniquePrefix}_${key}">
                <div class="iu2-d-flex--jc-spacebetween--mb-2px">
                    <span>${key==='potency'?'强度':key==='count'?'层数':(input.label||'')}</span>
                    <select class="iu2-fs-07rem--w-100px" onchange="${updateFnName}, '${key}_mode', this.value)">
                        ${Object.entries(VALUE_MODES).map(([k,v]) => `<option value="${k}" ${mode===k?'selected':''}>${v.name}</option>`).join('')}
                    </select>
                </div>`;
            if (modeDef && modeDef.params) {
                block += `<div class="iu2-d-flex--gap-2px--flexwrap-wrap--ai-center">`;
                modeDef.params.forEach(pKey => {
                    const fullKey = `${key}_${pKey}`;
                    const val = params[fullKey];
                    if (pKey === 'base') block += `<input class="iu2-w-56px" type="number" min="-99999999" max="99999999" step="any" placeholder="数值" value="${val||0}" onchange="${updateFnName}, '${fullKey}', this.value)">`;
                    // ★ 2026-10-22: 基础值 —— 换算结果在它之上累加（可为负）。
                    //   配「等级差(目标-自身) + 基础10 + 每1级×10」就等于 10 + max(0, 目标等级-自身等级)×10。
                    else if (pKey === 'offset') block += `<input class="iu2-w-52px" type="number" min="-99999999" max="99999999" step="any" placeholder="基础" value="${val !== undefined && val !== '' ? val : 0}" onchange="${updateFnName}, '${fullKey}', this.value)" title="基础值：换算结果在它之上累加，可为负">`;
                    else if (pKey === 'formula') block += `<select aria-label="计算方式" onchange="${updateFnName}, '${fullKey}', this.value)">${formulaChoices(val)}</select>`;
                    else if (pKey === 'target') block += `<select class="iu2-w-48px" onchange="${updateFnName}, '${fullKey}', this.value)"><option value="self" ${val==='self'?'selected':''}>自身</option><option value="target" ${val==='target'?'selected':''}>目标</option></select>`;
                    else if (pKey === 'stat') block += `<select class="iu2-w-72px" onchange="${updateFnName}, '${fullKey}', this.value)">${Object.entries(STAT_OPTIONS).map(([k,v]) => `<option value="${k}" ${val===k?'selected':''}>${v}</option>`).join('')}</select>`;
                    else if (pKey === 'status_id') block += `<span class="iu2-fs-062rem--c-888">自身</span><select class="iu2-w-74px" onchange="${updateFnName}, '${fullKey}', this.value)">${getAllStatusOptions().map(s => `<option value="${s.id}" ${val===s.id?'selected':''}>${s.displayName||s.name}</option>`).join('')}</select>`;
                    else if (pKey === 'status_id_b') block += `<span class="iu2-fs-062rem--c-888">目标</span><select class="iu2-w-74px" onchange="${updateFnName}, '${fullKey}', this.value)">${getAllStatusOptions().map(s => `<option value="${s.id}" ${val===s.id?'selected':''}>${s.displayName||s.name}</option>`).join('')}</select>`;
                    else if (pKey === 'per_stack') block += `<input class="iu2-w-42px" type="number" min="1" max="99999999" step="1" placeholder="每N" value="${val||1}" onchange="${updateFnName}, '${fullKey}', this.value)" title="每N点强度/层数折算为1点">`;
                    else if (pKey === 'multiplier') block += `<input class="iu2-w-42px" type="number" min="-99999999" max="99999999" step="0.1" placeholder="×1" value="${val||1}" onchange="${updateFnName}, '${fullKey}', this.value)" title="倍率: 默认1, 0.5=减半, 2=翻倍">`;
                    else if (pKey === 'max_limit') block += `<input class="iu2-w-40px" type="number" min="-99999999" max="99999999" step="any" placeholder="上限" value="${val||''}" onchange="${updateFnName}, '${fullKey}', this.value)">`;
                    else if (pKey === 'factor') block += `<input class="iu2-w-40px" type="number" min="-99999999" max="99999999" step="any" placeholder="系数%" value="${val||100}" onchange="${updateFnName}, '${fullKey}', this.value)">`;
                    else if (pKey === 'percent') block += `<input class="iu2-w-40px" type="number" min="-99999999" max="99999999" step="any" placeholder="%" value="${val||0}" onchange="${updateFnName}, '${fullKey}', this.value)">`;
                    // ★★★ 「乘法值 A×B÷因子」的 A/B 来源与状态选择 ★★★
                    //   缺了这两个, 该模式在界面上根本配不出来 (原先落到"不渲染")。
                    else if (pKey === 'source_a' || pKey === 'source_b') block += `<select class="iu2-w-120px--fs-066rem" onchange="${updateFnName}, '${fullKey}', this.value)" title="${pKey === 'source_a' ? 'A 的来源' : 'B 的来源'}">${Object.entries(MULTIPLY_SOURCE_OPTIONS).map(([k,v]) => `<option value="${k}" ${val===k?'selected':''}>${v}</option>`).join('')}</select>`;
                    else if (pKey === 'status_id_a' || pKey === 'status_id_b') block += `<select class="iu2-w-88px--fs-066rem" onchange="${updateFnName}, '${fullKey}', this.value)" title="对应的状态"><option value="">-状态-</option>${getAllStatusOptions().map(s => `<option value="${s.id}" ${val===s.id?'selected':''}>${s.displayName||s.name}</option>`).join('')}</select>`;
                });
                block += `</div>`;
            }
            block += `</div>`;
            return block;
        } 
        
        const val = params[key] || '';
        if (type === 'select_target') return `<select class="iu2-w-60px" onchange="${updateFnName}, '${key}', this.value)"><option value="self" ${val==='self'?'selected':''}>自身</option><option value="target" ${val==='target'?'selected':''}>目标</option></select>`;
        if (type === 'select_status') {
            const sid = val;
            // 给select加id用于联动
            return `<div><select class="iu2-fl-1--fs-07rem" id="sel_${uniquePrefix}" onchange="${updateFnName}, '${key}', this.value);toggleStatusDynFields('${uniquePrefix}')"><option value="">-选择状态-</option>${getAllStatusOptions().map(s => `<option value="${s.id}" ${sid===s.id?'selected':''}>${s.displayName||s.name}</option>`).join('')}</select>
            <script>setTimeout(function(){toggleStatusDynFields('${uniquePrefix}')},100);</script></div>`;
        }
        if (type === 'number') return `<span class="iu2-d-inlineflex--ai-center--gap-4px--m-04px">`
            + `<span style="font-size:0.66rem;color:var(--gold,\x27#c9a35c\x27);">${input.label||key}</span>`
            + `<input class="iu2-w-60px" type="number" min="-99999999" max="99999999" step="any" placeholder="${input.label||key}" value="${val}" onchange="${updateFnName}, '${key}', this.value)"></span>`;

        // ★★★ 其余一切非数字参数一律用下拉框, 不用自由文本 ★★★
        //   此前 'text' 类型落到函数末尾的 `return ''` —— 参数在界面上**完全不显示**,
        //   而 select_resource 是自由文本。两者都会让用户"看得见效果名、却填不了参数"。
        const sel = (opts) => `<select class="iu2-w-118px--fs-07rem" onchange="${updateFnName}, '${key}', this.value)">`
            + `<option value="">-选择-</option>`
            + Object.entries(opts).map(([k, v]) => `<option value="${k}" ${val === k ? 'selected' : ''}>${v}</option>`).join('')
            + `</select>`;

        if (type === 'select_sin')            return sel(SIN_TYPES);
        if (type === 'select_resource')       return sel(SIN_TYPES);          // E.G.O/罪孽资源 = 七宗罪
        if (type === 'select_dmg_type')       return sel(DMG_TYPE_OPTIONS);
        if (type === 'select_sp_kind')        return sel(SP_KIND_OPTIONS);
        // ★ 2026-10-15 (任务#6): mod_sp_delta 的 op —— 原缺此分支 ⇒ 参数静默不渲染 (用户配不出拦截方式)。
        if (type === 'select_sp_op')          return sel(SP_OP_OPTIONS);
        if (type === 'select_flag')           return sel(UNIT_FLAG_OPTIONS);
        if (type === 'select_tremor_variant') return sel(getTremorVariantOptions());
        if (type === 'select_trait')          return sel(getAllTraitOptions());
        if (type === 'select_skill') {
            return `<select class="iu2-w-132px--fs-07rem" onchange="${updateFnName}, '${key}', this.value)">${skillRefOptions(val)}</select>`;
        }
        if (type === 'select_status_multi') {
            const picked = String(val || '').split(',').map((s) => s.trim()).filter(Boolean);
            return `<select class="iu2-w-150px--fs-07rem" multiple size="4" title="${input.label||key}" onchange="${updateFnName}, '${key}', Array.from(this.selectedOptions).map(function(o){return o.value}).join(','))">`
                + getAllStatusOptions().map((s) => `<option value="${s.id}" ${picked.indexOf(s.id) >= 0 ? 'selected' : ''}>${s.displayName||s.name}</option>`).join('')
                + `</select>`;
        }
        return '';
    }).join('');
}

// ★★★ 动态下拉框数据源 —— 从实时数据里取, 新增角色/状态后选项自动出现, 无需改代码 ★★★
function getAllTraitOptions() {
    const out = {};
    const scan = (effs) => (effs || []).forEach((e) => {
        if (e && e.action === 'set_unit_trait' && e.params && e.params.trait) out[e.params.trait] = e.params.trait;
    });
    (window.unitDatabase || []).forEach((u) => {
        (u.traits || []).forEach((t) => { if (t) out[t] = t; });
        (u.skills || []).forEach((s) => { scan(s.effects); (s.coins || []).forEach((c) => scan(c.effects)); });
        (u.passives || []).forEach((p) => scan(p.effects));
    });
    return out;
}
function getAllSkillOptions() {
    const out = {};
    (window.unitDatabase || []).forEach((u) => (u.skills || []).forEach((s) => { if (s.name) out[s.name] = s.displayName||s.name; }));
    return out;
}

// ★ 2026-10-25 掌柜裁决：「消耗的东西不一定是子弹 ammo，甚至也有可能是状态」
//   技能消耗是**战斗资源/状态层数**，不是弹药专用字段（数据结构仍沿用 skill.ammoType/ammoCost，
//   引擎按 status_id 扣层数，故不必新增字段；此处只把可选项从「两种弹」放宽到「任意状态」）。
//   分组：弹药(AMMO_TYPE_OPTIONS) → 资源类(category=resource) → 其它状态。
function getCostResourceOptions() {
    const groups = { ammo: {}, resource: {}, status: {} };
    Object.entries(AMMO_TYPE_OPTIONS || {}).forEach(([k, v]) => { groups.ammo[k] = v; });
    if (typeof STATUS_TYPES !== 'undefined') {
        Object.keys(STATUS_TYPES).forEach((id) => {
            const sd = STATUS_TYPES[id] || {};
            if (groups.ammo[id]) return;
            const nm = sd.name || id;
            if (sd.category === 'resource') groups.resource[id] = nm;
            else groups.status[id] = nm;
        });
    }
    (window.unitDatabase || []).forEach((u) => (u.skills || []).forEach((s) => {
        if (!s.ammoType) return;
        const known = groups.ammo[s.ammoType] || groups.resource[s.ammoType] || groups.status[s.ammoType];
        if (!known) groups.status[s.ammoType] = s.ammoType;
    }));
    return groups;
}
function renderCostResourceOptions(cur) {
    const g = getCostResourceOptions();
    const grp = (label, obj) => {
        const ks = Object.keys(obj);
        if (!ks.length) return '';
        return `<optgroup label="${label}">${ks.map((k) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${obj[k]}</option>`).join('')}</optgroup>`;
    };
    return `<option value="">-无-</option>` + grp('弹药', g.ammo) + grp('资源', g.resource) + grp('状态', g.status);
}
function getTremorVariantOptions() {
    const out = {};
    if (typeof STATUS_TYPES !== 'undefined') {
        Object.keys(STATUS_TYPES).filter((id) => id.indexOf('tremor_') === 0)
            .forEach((id) => { out[id] = STATUS_TYPES[id].name || id; });
    }
    return out;
}

// ★★★ 根据状态的四轴(dims)联动显示/隐藏 强度/层数 字段 ★★★
window.toggleStatusDynFields = function(uniquePrefix) {
    const sel = document.getElementById('sel_' + uniquePrefix);
    if (!sel) return;
    const statusId = sel.value;
    const rt = statusId && window.getStatusRuntime ? window.getStatusRuntime(statusId) : null;
    const potencyOn = rt ? rt.dims.potency.on : true;
    const countOn = rt ? rt.dims.count.on : true;

    const potencyBlock = document.querySelector(`.dyn-block[data-dyn-key="${uniquePrefix}_potency"]`);
    const countBlock = document.querySelector(`.dyn-block[data-dyn-key="${uniquePrefix}_count"]`);

    if (potencyBlock) {
        potencyBlock.style.display = potencyOn ? '' : 'none';
        if (!potencyOn) {
            const baseInput = potencyBlock.querySelector('input[placeholder="数值"]');
            if (baseInput) baseInput.value = '0';
        }
    }
    if (countBlock) {
        countBlock.style.display = countOn ? '' : 'none';
        if (!countOn) {
            const baseInput = countBlock.querySelector('input[placeholder="数值"]');
            if (baseInput) baseInput.value = '0';
        }
    }
}

function renderConditionBuilder(cond, cIdx, eIdx) {
    if (typeof cond !== 'object') cond = {};
    let updateFn = `updateConditionVal(${cIdx}, ${eIdx}`;
    if (cIdx === -3) updateFn = `updateStatusConditionVal(${eIdx}`;
    const type = cond.type || 'none';

    const isDualStatus = ['status_sum','status_count_sum','status_diff','status_count_diff'].includes(type);

    let html = `<div class="iu2-d-flex--gap-2px--mb-5px--ai-center--bg-111--pad-3px">
        <span class="iu2-c-888--fs-07rem">若:</span>
        <select class="iu2-w-118px--fs-07rem" onchange="${updateFn}, 'type', this.value)">
            <option value="none" ${type==='none'?'selected':''}>无条件</option>
            <option value="stat" ${type==='stat'?'selected':''}>属性/资源</option>
            <option value="status_count" ${type==='status_count'?'selected':''}>状态主轴数值</option>
            <option value="status_raw_count" ${type==='status_raw_count'?'selected':''}>状态实际层数（Count）</option>
            <option value="status_potency" ${type==='status_potency'?'selected':''}>状态强度</option>
            <option value="status_sum" ${type==='status_sum'?'selected':''}>强度求和(自+敌)</option>
            <option value="status_count_sum" ${type==='status_count_sum'?'selected':''}>层数求和(自+敌)</option>
            <option value="status_diff" ${type==='status_diff'?'selected':''}>强度差(自-敌)</option>
            <option value="status_count_diff" ${type==='status_count_diff'?'selected':''}>层数差(自-敌)</option>
            <option value="gained_status" ${type==='gained_status'?'selected':''}>本次获得的状态</option>
            <option value="consumed_amount" ${type==='consumed_amount'?'selected':''}>本次消耗的状态量</option>
            <option value="ammo_used" ${type==='ammo_used'?'selected':''}>本硬币消耗了弹药</option>
            <option value="coin_is_last" ${type==='coin_is_last'?'selected':''}>本硬币是最后一枚</option>
            <option value="coin_is_first" ${type==='coin_is_first'?'selected':''}>本硬币是首枚</option>
            <option value="skill_type" ${type==='skill_type'?'selected':''}>正在结算的技能类型</option>
            <option value="rupture_dealt" ${type==='rupture_dealt'?'selected':''}>本硬币造成了破裂伤害</option>
            <option value="skill_uses_ammo" ${type==='skill_uses_ammo'?'selected':''}>本技能消耗弹药</option>
            <option value="skill_uses_minus_coin" ${type==='skill_uses_minus_coin'?'selected':''}>本技能是减算硬币技能</option>
            <option value="ammo_is_last" ${type==='ammo_is_last'?'selected':''}>本技能耗尽最后的弹药</option>
            <option value="skill_name" ${type==='skill_name'?'selected':''}>使用指定技能时</option>
            <option value="trait" ${type==='trait'?'selected':''}>单位标签</option>
            <option value="has_tag" ${type==='has_tag'?'selected':''}>单位标签(包含匹配)</option>
            <option value="sin_resource" ${type==='sin_resource'?'selected':''}>罪孽资源持有量</option>
            <option value="level_compare" ${type==='level_compare'?'selected':''}>等级比较</option>
            <option value="sp_change_kind" ${type==='sp_change_kind'?'selected':''}>理智变动来源</option>
            <option value="coin_ammo_used" ${type==='coin_ammo_used'?'selected':''}>本硬币消耗过弹药</option>
        </select>`;

    if (type !== 'none') {
        if (type === 'trait') {
            // ★★★ 单位标签条件: 在自定义角色页给单位打标签后, 效果即可"只对某类单位生效" ★★★
            //   例: { type:'trait', target:'target', trait:'鸿璐', op:'==', value:0 } → 目标不是鸿璐时才生效
            //   标签用下拉框 (从单位库现有标签汇总), 不用自由文本 —— 避免拼写不一致导致条件永不成立。
            html += `<select class="iu2-w-50px--fs-07rem" onchange="${updateFn}, 'target', this.value)"><option value="self" ${cond.target==='self'?'selected':''}>自身</option><option value="target" ${cond.target==='target'?'selected':''}>目标</option></select>`;
            const traitOpts = getAllTraitOptions();
            html += `<select class="iu2-w-110px--fs-07rem" onchange="${updateFn}, 'trait', this.value)"><option value="">-标签-</option>`
                 + Object.keys(traitOpts).map(t => `<option value="${t}" ${cond.trait===t?'selected':''}>${t}</option>`).join('')
                 + `</select>`;
        } else if (type === 'gained_status') {
            // ★★★ 本次事件中"刚获得的状态"是否为指定状态 (用于"首次获得X时") ★★★
            html += `<select class="iu2-w-98px--fs-07rem" onchange="${updateFn}, 'status_id', this.value)"><option value="">-状态-</option>${getAllStatusOptions().map(s => `<option value="${s.id}" ${cond.status_id===s.id?'selected':''}>${s.displayName||s.name}</option>`).join('')}</select>`;
        } else if (type === 'ammo_used') {
            // ★★★ 「若本枚硬币效果消耗了<弹药>，则…」(Wiki《默尔索拇指东部指挥官IIII》) ★★★
            //   引擎读 self._coinAmmoUsed —— 无额外参数, 只要用下面的 op/value 比较即可,
            //   常规写法: op:'==' value:1。
            html += `<span class="iu2-fs-062rem--c-888">(本枚硬币已消耗弹药)</span>`;
        } else if (type === 'coin_is_last') {
            // ★★★ 「…**最后一枚硬币命中前**…」★★★
            //   引擎读 context.remaining_coins: 最后一枚硬币时它等于 1 (不是 0)。
            //   常规写法: op:'==' value:1。
            html += `<span class="iu2-fs-062rem--c-888">(仅本技能最后一枚硬币，选择等于 1 表示满足)</span>`;
        } else if (type === 'coin_is_first') {
            // ★★★ 「自身**基础攻击技能的首枚硬币**命中时」★★★
            //   引擎读 context.coin_index === context.first_coin_index。
            //   常规写法: op:'==' value:1。
            html += `<span class="iu2-fs-062rem--c-888">(仅本轮首枚硬币，选择等于 1 表示满足)</span>`;
        } else if (type === 'skill_type') {            // ★★★ 「仅适用于自身的基础攻击技能」这类限定 ★★★
            //   引擎读 context.skill_type (正在结算的技能的类型), 而不是单位自身技能 ——
            //   反击/援护防御场景下两者不同, 必须用前者。
            html += `<select class="iu2-w-96px--fs-07rem" onchange="${updateFn}, 'skill_type', this.value)">
                <option value="attack" ${cond.skill_type==='attack'?'selected':''}>基础攻击技能</option>
                <option value="ego" ${cond.skill_type==='ego'?'selected':''}>E.G.O技能</option>
                <option value="guard" ${cond.skill_type==='guard'?'selected':''}>守备技能</option>
                <option value="counter" ${cond.skill_type==='counter'?'selected':''}>反击技能</option>
                <option value="evade" ${cond.skill_type==='evade'?'selected':''}>闪避技能</option>
            </select>`;
        } else if (type === 'skill_name') {
            // ★★★ 按技能名收窄 (「使"快刀乱麻"中的所有硬币转化为不可摧毁」) ★★★
            //   技能名用下拉框 (候选来自实时技能库), 不做自由文本 —— 避免拼写不一致导致条件永不成立。
            html += `<select class="iu2-w-118px--fs-07rem" onchange="${updateFn}, 'skill_name', this.value)">${skillRefOptions(cond.skill_name)}</select>`;
        } else if (type === 'rupture_dealt' || type === 'skill_uses_ammo' || type === 'skill_uses_minus_coin' || type === 'ammo_is_last') {            // ★★★ 三个"是/否"型技能与裁决判定口 (无额外参数, 用下面的 op/value 比较) ★★★
            //   rupture_dealt        —— 本枚硬币打出了[破裂]伤害 (浮士德支援「快刀」)
            //   skill_uses_ammo      —— 正在结算的技能消耗[弹药] (默尔索支援「猛虎暴跃」)
            //   skill_uses_minus_coin—— 正在结算的技能是减算硬币技能 (罗佳支援「为所有绝望之人…」)
            //   常规写法: op:'==' value:1
            html += `<span class="iu2-fs-062rem--c-888">(是/否，选择等于 1 表示满足)</span>`;
        } else if (type === 'consumed_amount') {
            // ★★★ 「若消耗了N层<状态>」/「每消耗N层<状态>」★★★
            //   不选状态 = 本次技能累计消耗总量 (context.consumedTotal);
            //   选了状态 = 该状态本次技能的消耗量 (含 after_attack 阶段的 _perSkillCounters 回退)。
            html += `<select class="iu2-w-98px--fs-07rem" onchange="${updateFn}, 'status_id', this.value)"><option value="">-不限(合计)-</option>${getAllStatusOptions().map(s => `<option value="${s.id}" ${cond.status_id===s.id?'selected':''}>${s.name}</option>`).join('')}</select>`;
        } else if (type === 'stat') {
            html += `<select class="iu2-w-50px--fs-07rem" onchange="${updateFn}, 'target', this.value)"><option value="self" ${cond.target==='self'?'selected':''}>自身</option><option value="target" ${cond.target==='target'?'selected':''}>目标</option></select>`;
            html += `<select class="iu2-w-72px--fs-07rem" onchange="${updateFn}, 'stat', this.value)">
                <option value="hp_percent" ${cond.stat==='hp_percent'?'selected':''}>HP%</option>
                <option value="sp" ${cond.stat==='sp'?'selected':''}>SP</option>
                <option value="speed" ${cond.stat==='speed'?'selected':''}>速度</option>
                <option value="speed_diff" ${cond.stat==='speed_diff'?'selected':''}>速度差</option>
                <option value="res_count" ${cond.stat==='res_count'?'selected':''}>[当前]层数</option>
                <option value="res_potency" ${cond.stat==='res_potency'?'selected':''}>[当前]强度</option>
            </select>`;
        } else if (isDualStatus) {
            // 双状态: 自身状态A 与 目标状态B
            html += `<span class="iu2-fs-062rem--c-888">自身</span>`;
            html += `<select class="iu2-w-70px--fs-07rem" onchange="${updateFn}, 'status_id', this.value)"><option value="">-状态-</option>${getAllStatusOptions().map(s => `<option value="${s.id}" ${cond.status_id===s.id?'selected':''}>${s.name}</option>`).join('')}</select>`;
            html += `<span class="iu2-fs-062rem--c-888">目标</span>`;
            html += `<select class="iu2-w-70px--fs-07rem" onchange="${updateFn}, 'status_id_b', this.value)"><option value="">-状态-</option>${getAllStatusOptions().map(s => `<option value="${s.id}" ${cond.status_id_b===s.id?'selected':''}>${s.name}</option>`).join('')}</select>`;
        } else if (type === 'has_tag') {
            // ★ 2026-10-15 (任务#6): 引擎 case 'has_tag' —— subject(默认目标/可切自身) 的 traits **包含** cond.tag。
            //   与上面 'trait'(单位标签) 的区别: trait 用精确匹配、has_tag 用子串包含(如 "远野汉娜" 命中 "远野汉娜(残)")
            html += `<select class="iu2-w-50px--fs-07rem" onchange="${updateFn}, 'target', this.value)"><option value="self" ${cond.target==='self'?'selected':''}>自身</option><option value="target" ${cond.target==='target'?'selected':''}>目标</option></select>`;
            html += `<select class="iu2-w-110px--fs-07rem" onchange="${updateFn}, 'tag', this.value)"><option value="">-标签-</option>`
                 + Object.keys(getAllTraitOptions()).map(t => `<option value="${t}" ${cond.tag===t?'selected':''}>${t}</option>`).join('')
                 + `</select>`;
        } else if (type === 'sin_resource') {
            // ★ 2026-10-15 (任务#6): 引擎 case 'sin_resource' —— 读 battleGlobals.sinResources[resource_id]。
            //   例: {type:'sin_resource', resource_id:'envy', op:'>=', value:2}
            html += `<select class="iu2-w-98px--fs-07rem" onchange="${updateFn}, 'resource_id', this.value)"><option value="">-罪孽-</option>`
                 + Object.entries(SIN_TYPES).map(([k, v]) => `<option value="${k}" ${cond.resource_id===k?'selected':''}>${v}</option>`).join('')
                 + `</select>`;
        } else if (type === 'level_compare') {
            // ★ 2026-10-15 (任务#6): 引擎 case 'level_compare' —— 等级比较 (下拉化, 替代 formula 自由文本框)。
            //   语义:「比较方」的等级 [op] 「另一方」的等级。side 缺省 self。
            html += `<select class="iu2-w-98px--fs-07rem" onchange="${updateFn}, 'side', this.value)">
                <option value="self" ${cond.side==='self'?'selected':''}>自身等级</option>
                <option value="target" ${cond.side==='target'?'selected':''}>目标等级</option>
            </select><span class="iu2-fs-062rem--c-888">对比另一方</span>`;
        } else if (type === 'sp_change_kind') {
            // ★ 2026-10-15 (任务#6): 引擎 case 'sp_change_kind' —— 本次理智变动的来源 (on_sp_gain/on_sp_loss 的 context.kind)。
            //   例: {type:'sp_change_kind', kind:'hit'} —— 仅对"攻击命中"来源的理智恢复生效。
            html += `<select class="iu2-w-118px--fs-07rem" onchange="${updateFn}, 'kind', this.value)"><option value="">-来源-</option>`
                 + Object.entries(SP_KIND_OPTIONS).map(([k, v]) => `<option value="${k}" ${cond.kind===k?'selected':''}>${v}</option>`).join('')
                 + `</select>`;
        } else if (type === 'coin_ammo_used') {
            // ★ 2026-10-15 (任务#6): 引擎 case 'coin_ammo_used' —— 本枚硬币**实际扣减了弹药**时才成立
            //   (Wiki 默尔索「天退星刀」: 使消耗[虎标弹]的硬币威力+1, 仅在该硬币有剩余弹药可消耗时)。无额外参数。
            html += `<span class="iu2-fs-062rem--c-888">(本枚硬币实际消耗了弹药，选择等于 1 表示满足)</span>`;
        } else {
            // 单状态: 需选目标
            html += `<select class="iu2-w-50px--fs-07rem" onchange="${updateFn}, 'target', this.value)"><option value="self" ${cond.target==='self'?'selected':''}>自身</option><option value="target" ${cond.target==='target'?'selected':''}>目标</option></select>`;
            html += `<select class="iu2-w-70px--fs-07rem" onchange="${updateFn}, 'status_id', this.value)"><option value="">-状态-</option>${getAllStatusOptions().map(s => `<option value="${s.id}" ${cond.status_id===s.id?'selected':''}>${s.displayName||s.name}</option>`).join('')}</select>`;
        }

        html += `<select class="iu2-w-40px--fs-07rem" onchange="${updateFn}, 'op', this.value)">
            ${Object.entries(CONDITION_OPS).map(([k,v]) => `<option value="${k}" ${cond.op===k?'selected':''}>${v}</option>`).join('')}
        </select>
        <input class="iu2-w-40px--fs-07rem" type="number" min="-99999999" max="99999999" step="any" value="${cond.value||0}" onchange="${updateFn}, 'value', this.value)">`;
    }
    html += `</div>`;
    return html;
}

window.updateEffectVal = (cIdx, eIdx, k, v) => {
    let effects;
    if (cIdx === -4) effects = window.unitDatabase[editingUnitIndex].passives[editingPassiveIndex].effects;
    else if (cIdx === -3) effects = window.customStatusDatabase[editingStatusIndex].events;
    else { 
        const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex];
        effects = (cIdx === -1) ? s.effects : s.coins[cIdx].effects;
    }
    effects[eIdx][k] = v; window.saveData(); window.saveStatusData();
    if (cIdx === -3) renderStatusEvents(); 
    else if(cIdx !== -4) editSkillDetail(editingSkillIndex);
    else editPassiveDetail(editingPassiveIndex);
}
window.updateEffectParam = (cIdx, eIdx, k, v) => {
    if (cIdx === -4) {
        const effects = window.unitDatabase[editingUnitIndex].passives[editingPassiveIndex].effects;
        if(!effects[eIdx].params) effects[eIdx].params={};
        effects[eIdx].params[k]=v; window.saveData();
        if (k.endsWith('_mode')) editPassiveDetail(editingPassiveIndex);
        return;
    }
    const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex];
    const effects = (cIdx === -1) ? s.effects : s.coins[cIdx].effects;
    if(!effects[eIdx].params) effects[eIdx].params={};
    effects[eIdx].params[k]=v; window.saveData();
    if (k.endsWith('_mode')) editSkillDetail(editingSkillIndex);
}
window.updateConditionVal = (cIdx, eIdx, k, v) => {
    let effects;
    if (cIdx === -4) effects = window.unitDatabase[editingUnitIndex].passives[editingPassiveIndex].effects;
    else { const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex]; effects = (cIdx === -1) ? s.effects : s.coins[cIdx].effects; }
    if(!effects[eIdx].condition) effects[eIdx].condition={};
    effects[eIdx].condition[k]=v; window.saveData(); 
    if(cIdx !== -4) editSkillDetail(editingSkillIndex); else editPassiveDetail(editingPassiveIndex);
}
window.updateStatusConditionVal = (eIdx, k, v) => {
    const events = window.customStatusDatabase[editingStatusIndex].events;
    if(!events[eIdx].condition) events[eIdx].condition={};
    events[eIdx].condition[k]=v; window.saveStatusData(); renderStatusEvents();
}
window.addEffect = (cIdx) => {
    const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex];
    const newEff = { trigger:'on_use', action:'mod_coin_power', params:{value_base:1, value_mode:'fixed'}, condition:{type:'none'} };
    if (cIdx === -1) { if(!s.effects) s.effects=[]; s.effects.push(newEff); }
    else { if(!s.coins[cIdx].effects) s.coins[cIdx].effects=[]; s.coins[cIdx].effects.push(newEff); }
    window.saveData(); editSkillDetail(editingSkillIndex);
}

// ★★★ 快速预设效果 ★★★
window.addQuickEffect = function(trigger, action, statusId) {
    const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex];
    if(!s.effects) s.effects = [];
    let eff = { trigger: trigger, action: action, params:{}, condition:{type:'none'} };
    
    if (action === 'apply_status' || action === 'gain_status') {
        // 模板按钮不预设状态（statusId 为空）→ 交给效果卡里的状态下拉去选
        eff.params = { status_id: statusId || '', potency_base: 2, potency_mode: 'fixed', count_base: 2, count_mode: 'fixed' };
    } else if (action === 'consume_status') {
        eff.params = { status_id: statusId || '', count_base: 1, count_mode: 'fixed' };
    } else if (action === 'add_global_resource') {
        eff.params = { resource_id: statusId || '', value_base: 1, value_mode: 'fixed' };
    } else if (action === 'fixed_damage') {
        eff.params = { value_base: 2, value_mode: 'fixed' };
    } else if (action === 'trigger_reuse_coin') {
        eff.params = { chance: 50, max_times: 1, per_skill_max: 0, per_turn_max: 0 };
    } else if (action === 'mod_coin_power' || action === 'mod_final_power' || action === 'mod_clash_power' || action === 'mod_base_power') {
        eff.params = { value_base: 1, value_mode: 'fixed' };
    } else if (action === 'mod_damage_mult') {
        eff.params = { value_base: 10, value_mode: 'fixed' };
    }
    
    s.effects.push(eff);
    window.saveData(); 
    editSkillDetail(editingSkillIndex);
}
window.removeEffect = (cIdx, eIdx) => {
    const s = window.unitDatabase[editingUnitIndex].skills[editingSkillIndex];
    if (cIdx === -1) s.effects.splice(eIdx, 1); else s.coins[cIdx].effects.splice(eIdx, 1);
    window.saveData(); editSkillDetail(editingSkillIndex);
}

function outfitLabel(item) {
    const u = item.id && window.unitDatabase.find(x => x.officialId != null && String(x.officialId) === String(item.id));
    return u?.displayName || u?.name || item.name;
}
function outfitControl(unit,side,index) {
    const pool=window.SD_LIBRARY || [];
    const selected=pool.findIndex(x=>x.src===unit._outfit);
    return `<label class="outfit-choice">时装<select aria-label="时装" ${window.isBattleRoundRunning?.()?'disabled':''}
      onfocus="fillOutfits(this)" onpointerdown="fillOutfits(this)" onchange="chooseOutfit('${side}',${index},this.value)">
      <option value="-1">默认外观</option>${selected<0?'':'<option selected value="'+selected+'">'+outfitLabel(pool[selected])+'</option>'}</select></label>`;
}
window.fillOutfits = el => {
    if (el.dataset.ready) return;
    const old=el.value;
    const groups={};
    el.replaceChildren(new window.Option('默认外观','-1'));
    (window.SD_LIBRARY || []).forEach((x,i)=>{
        if(!groups[x.tag]) {
            const group=document.createElement('optgroup');
            group.label=({chibi:'战斗形象',sd:'头像',extra:'其他'})[x.tag]||'其他';
            groups[x.tag]=group;
            el.appendChild(group);
        }
        groups[x.tag].appendChild(new window.Option(outfitLabel(x),String(i)));
    });
    el.value=old; el.dataset.ready='1';
};
window.chooseOutfit = (side, index, value) => {
    const u=(side==='ally'?window.allyTeam:window.enemyTeam)[index];
    if (!u || window.isBattleRoundRunning?.() || !window.getBattleRules?.().outfits) return;
    if(value==='-1') delete u._outfit;
    else if(window.SD_LIBRARY?.[Number(value)]) u._outfit=window.SD_LIBRARY[Number(value)].src;
    else return;
    window.saveTeamsState?.();
    window.renderTeamPanels?.();
    window.renderBattleStage?.();
};

function freshInternalKey(kind) {
    return kind+'_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,10);
}
function booleanOptions(v) {
    return '<option value="false" '+(!v?'selected':'')+'>否</option><option value="true" '+(v?'selected':'')+'>是</option>';
}
function nextTraitKey() {
    const pool=getAllTraitOptions();
    let i=1; while (pool['自定义标签 '+i]) i++;
    return '自定义标签 '+i;
}
function optionMarkup(value,label,current) {
    const esc=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
    return '<option value="'+esc(value)+'" '+(value===current?'selected':'')+'>'+esc(label)+'</option>';
}
function skillRefOptions(value,skills) {
    const options=skills?Object.fromEntries(skills.map(sk=>[sk.name,sk.displayName||sk.name])):getAllSkillOptions();
    if (value&&!Object.hasOwn(options,value)) options[value]='保留原有技能';
    return optionMarkup('','未选择',value)+Object.entries(options).map(([k,v])=>optionMarkup(k,v,value)).join('');
}
function formulaChoices(value) {
    const options=[['','请选择计算方式'],['clash_count','拼点次数'],['10+(clash_count-1)*2','首次 10，之后每次增加 2'],['self.sp','自身理智'],['target.sp','目标理智'],['floor(self.sp/2)','自身理智的一半（向下取整）']];
    if (value&&!options.some(([k])=>k===value)) options.unshift([value,'沿用已保存的计算方式']);
    return options.map(([k,v])=>optionMarkup(k,v,value)).join('');
}
function cleanLabel(input) {
    const v=input.value.trim().replace(/[<>&"']/g,'').slice(0,60);
    input.value=v||input.defaultValue;
    return input.value;
}
window.setDisplayName = (kind,input) => {
    const unit=window.unitDatabase[editingUnitIndex];
    const obj=kind==='Unit'?unit:kind==='Skill'?unit.skills[editingSkillIndex]:unit.passives[editingPassiveIndex];
    obj.displayName=cleanLabel(input);
    window.saveData();
    renderUnitList(window._unitListKeyword);
    if (kind==='Unit') window.startEditUnit(editingUnitIndex);
    else if (kind==='Skill') window.editSkillDetail(editingSkillIndex);
    else window.editPassiveDetail(editingPassiveIndex);
};
