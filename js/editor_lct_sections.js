/**
 * js/editor_lct_sections.js —— 人格编辑器 LCT 12 节分区重排（2026-11-09）
 *
 * 背景：editor_system.js 的 startEditUnit 只有 7 个分区（UNIT_SECTIONS），
 *       与参考程序 LCT 终端人格自制器的 12 节对不上。本文件在不修改
 *       editor_system.js 的前提下，把渲染好的表单重排为 LCT 的 12 节。
 *
 * 做法：包装 window.startEditUnit —— 先让原函数完整渲染（含原分区装饰、
 *       spRules 积木区、技能卡片），再对 #editor-area 做 DOM 级重排。
 *       所有原有控件都是「移动节点」而非重建，内联 onchange 绑定随之保留。
 *
 * 12 节对照（LCT → 本项目内容来源）：
 *   01 人格立绘        ← 原「头像」块（文件上传 + URL）
 *   02 基础信息        ← 名称 / 类型 + 标签（标签从原「理智与标签」行拆出）
 *   03 官方档案补充    ← 理智值规则（spRules，LCT 03 即含理智增减条件）；
 *                        登场时间 / 获取方式：本项目无对应字段，仅标注
 *   04 官方数据字段    ← 【新增】攻击等级修正 offenseOffset、防御等级修正 defenseVar
 *   05 能力值          ← HP / Lv / 速度 / 混乱阈值 +【新增】攻防等级派生显示
 *   06 物理抗性 与 E.G.O资源 ← 抗性倍率 + E.G.O 资源归属说明
 *   07 攻击技能        ← 技能列表中 type = attack / ego 的卡片
 *   08 防御技能        ← 技能列表中 type = guard / evade / counter 的卡片
 *   09 战斗被动        ← 原被动列表
 *   10 支援被动        ← 说明性分区（本项目无替补席机制）
 *   11 人格自定义代码  ← 说明性分区（本项目为积木式，无代码沙箱）
 *   12 恐慌状态        ← 恐慌类型 + 拥有士气低落效果
 *
 * 约束：不改 editor_system.js / core_logic.js；不新增无战斗意义的数据字段。
 */
(function () {
    'use strict';
    if (window.__lctSectionsLoaded) return;
    window.__lctSectionsLoaded = true;

    var DEF_SKILL_TYPES = { guard: 1, evade: 1, counter: 1 };

    var SECTIONS = [
        { num: '01', name: '人格立绘' },
        { num: '02', name: '基础信息' },
        { num: '03', name: '官方档案补充' },
        { num: '04', name: '官方数据字段' },
        { num: '05', name: '能力值' },
        { num: '06', name: '物理抗性 与 E.G.O资源' },
        { num: '07', name: '攻击技能' },
        { num: '08', name: '防御技能' },
        { num: '09', name: '战斗被动' },
        { num: '10', name: '支援被动' },
        { num: '11', name: '人格自定义代码' },
        { num: '12', name: '恐慌状态' }
    ];

    function curIdx() {
        // editingUnitIndex 是 editor_system.js 顶层的 let（全局词法绑定，不在 window 上）
        return (typeof editingUnitIndex !== 'undefined') ? editingUnitIndex : -1;
    }
    function curUnit() {
        var i = curIdx();
        return (i >= 0 && window.unitDatabase) ? window.unitDatabase[i] : null;
    }
    function esc(s) {
        return String(s === undefined || s === null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    // ---- 数值字段写入：offenseOffset / defenseVar 不在 editor_system 的 numKeys 白名单里，这里自行数值化 ----
    window.lctSetNum = function (key, val) {
        var i = curIdx();
        if (i < 0) return;
        var n = (val === '' || val === null || val === undefined) ? 0 : Number(val);
        if (isNaN(n)) n = 0;
        window.unitDatabase[i][key] = n;
        if (window.saveData) window.saveData();
        refreshDerived();
    };

    // ---- 05 派生值：core_logic.js:2235-2236 baseOffense = level + offenseOffset / baseDefense = level + defenseVar ----
    function refreshDerived() {
        var u = curUnit();
        if (!u) return;
        var lv = Number(u.level) || 0;
        var off = document.getElementById('lct-off-level');
        var def = document.getElementById('lct-def-level');
        if (off) off.value = lv + (Number(u.offenseOffset) || 0);
        if (def) def.value = lv + (Number(u.defenseVar) || 0);
    }

    // ---- 08 添加防御技能（addSkill 固定建 attack，这里自建 guard） ----
    window.lctAddDefenseSkill = function () {
        var i = curIdx();
        if (i < 0) return;
        var u = window.unitDatabase[i];
        if (!Array.isArray(u.skills)) u.skills = [];
        var sk = {
            name: '新防御技能', type: 'guard', dmgType: 'slash',
            basePower: 4, coinPower: 4, coinCount: 1, attackWeight: 1,
            effects: [], coins: []
        };
        for (var k = 0; k < sk.coinCount; k++) {
            sk.coins.push({ coinType: 'plus', isIndestructible: false, coinPower: sk.coinPower, effects: [] });
        }
        u.skills.push(sk);
        if (window.saveData) window.saveData();
        window.startEditUnit(i);
    };

    // ---- DOM 工具 ----
    function labelText(el) {
        var l = el.querySelector('label');
        return l ? l.textContent.trim() : '';
    }
    function makeShell(sec) {
        var d = document.createElement('div');
        d.className = 'lct-sec';
        d.id = 'sec-' + sec.num;
        d.innerHTML = '<div class="sec-divider"><span class="sec-num">' + sec.num + '</span>'
            + '<span class="sec-name">' + esc(sec.name) + '</span><span class="sec-rule"></span></div>';
        return d;
    }
    function noteBox(text) {
        var d = document.createElement('div');
        d.className = 'empty-hint';
        d.textContent = text;
        return d;
    }
    function fieldRow(html) {
        var d = document.createElement('div');
        d.className = 'input-row';
        d.innerHTML = html;
        return d;
    }
    function numGroup(label, key, val, title) {
        return '<div class="input-group"><label title="' + esc(title || '') + '">' + esc(label) + '</label>'
            + '<input type="number" value="' + esc(val) + '" onchange="lctSetNum(\'' + key + '\', this.value)"></div>';
    }

    function rebuild() {
        var area = document.getElementById('editor-area');
        if (!area) return;
        var sec = area.querySelector('.editor-section');
        // 只处理「单位主表单」：技能详情页 / 被动详情页没有 #sp-rules-host
        if (!sec || !sec.querySelector('#sp-rules-host')) return;
        var u = curUnit();
        if (!u) return;

        // 1) 清掉原 7 节装饰（divider + 顶部 nav）
        Array.from(sec.querySelectorAll('.sec-divider')).forEach(function (n) { n.remove(); });
        var oldNav = document.getElementById('sec-nav');
        if (oldNav && oldNav.parentNode) oldNav.parentNode.removeChild(oldNav);

        // 2) 建 12 个分区壳，插到 section-header 之后
        var header = sec.querySelector('.section-header');
        var shells = {};
        var anchor = header || null;
        SECTIONS.forEach(function (s) {
            var sh = makeShell(s);
            shells[s.num] = sh;
            if (anchor) anchor.insertAdjacentElement('afterend', sh);
            else sec.insertBefore(sh, sec.firstChild);
            anchor = sh;
        });
        function put(num, node) { if (node) shells[num].appendChild(node); }

        // 3) 移动原有块（按 label 文本识别；移动而非重建，保留内联绑定）
        var blocks = Array.from(sec.children).filter(function (n) {
            return n !== header && !n.classList.contains('lct-sec');
        });
        blocks.forEach(function (el) {
            var t = labelText(el);
            var sub = el.querySelector('.section-sub');
            var subText = sub ? sub.textContent : '';

            if (el.classList.contains('section-header')) return;
            if (t === '头像') { put('01', el); return; }
            if (t === '名称') { put('02', el); return; }
            if (t === 'HP' || t === '生命成长 / 级' || t === '速度下限' || t.indexOf('混乱阈值') === 0) { put('05', el); return; }
            if (t.indexOf('资料来源') === 0) { put('04',el); return; }
            if (t.indexOf('理智值规则') === 0) { put('03', el); return; }
            if (el.classList.contains('res-group')) { put('06', el); return; }
            if (t.indexOf('拥有士气低落') >= 0) { put('12', el); return; }

            // 「恐慌类型 + 标签」同一行 → 拆到两个分区
            if (t === '恐慌类型') {
                Array.from(el.querySelectorAll(':scope > .input-group')).forEach(function (g) {
                    var gt = labelText(g);
                    if (gt === '恐慌类型') put('12', g);
                    else if (gt === '标签') put('02', g);
                });
                el.remove();
                return;
            }

            // 被动列表
            if (subText.indexOf('被动技能') >= 0) {
                var pSpan = sub ? sub.querySelector('span') : null;
                if (pSpan) pSpan.textContent = pSpan.textContent.replace('被动技能', '战斗被动');
                put('09', el);
                return;
            }

            // 技能列表 → 按类型拆 07 / 08
            if (subText.indexOf('战斗技能') >= 0) {
                var atkCount = 0;
                var cards = Array.from(el.querySelectorAll('.skill-card'));
                cards.forEach(function (card) {
                    var m = /editSkillDetail\((\d+)\)/.exec(card.innerHTML);
                    if (!m) { put('07', card); atkCount++; return; }
                    var sk = (u.skills || [])[Number(m[1])];
                    var isDef = sk && DEF_SKILL_TYPES[sk.type];
                    if (!isDef) atkCount++;
                    put(isDef ? '08' : '07', card);
                });
                // 原标题行（含「＋ 添加技能」）归 07，并改名为「攻击技能 (N)」
                if (sub) {
                    var sSpan = sub.querySelector('span');
                    if (sSpan) sSpan.textContent = '攻击技能 (' + atkCount + ')';
                    put('07', sub);
                }
                el.remove();
                return;
            }

            // 其余（底部占位等）丢弃到 05 之后不影响阅读；空块直接移除
            if (!el.textContent.trim()) { el.remove(); return; }
            put('02', el);
        });

        // 4) 新增内容
        // 04 官方数据字段：两个此前在编辑器里完全没有入口的战斗字段
        put('04', fieldRow(
            numGroup('攻击等级修正 offenseOffset', 'offenseOffset', u.offenseOffset || 0,
                '单位级攻击等级修正；攻击等级 = 等级 + 本值（core_logic.js:2235）')
            + numGroup('防御等级修正 defCorrection', 'defenseVar', u.defenseVar || 0,
                '官方 defCorrection；防御等级 = 等级 + 本值（core_logic.js:2236）')
        ));
        var noField04 = noteBox('赛季 SEASON / 拼点速度 DUEL / 侵蚀补位技能 / 行动槽权重条件：尚无字段；战斗页支持独立多行动槽（见 LCT字段对照表.md）。');
        noField04.classList.add('form-hint');
        put('04', noField04);

        // 05 能力值：派生攻防等级（只读，随 level / 修正值联动）
        var derived = fieldRow(
            '<div class="input-group"><label title="等级 + 攻击等级修正">攻击等级（派生）</label>'
            + '<input id="lct-off-level" type="number" readonly value="0"></div>'
            + '<div class="input-group"><label title="等级 + 防御等级修正">防御等级（派生）</label>'
            + '<input id="lct-def-level" type="number" readonly value="0"></div>'
        );
        // 插到 HP/Lv 之后（LCT 05 顺序：等级/体力 → 攻防等级 → 速度 → 混乱阈值）
        var hpBlock = Array.from(shells['05'].children).find(function (n) { return labelText(n) === 'HP'; });
        if (hpBlock) hpBlock.insertAdjacentElement('afterend', derived);
        else shells['05'].appendChild(derived);

        // 01 人格立绘：说明头像与 SD 小人共用同一字段
        var avatarNote = noteBox('本项目的「头像」同时用作战斗场面的 SD 小人。点左侧列表或战斗场面中的图像，可从 935 张官方图库挑选，或上传本地图。');
        avatarNote.classList.add('form-hint');
        put('01', avatarNote);

        // 03 官方档案补充：无字段项说明
        var noField03 = noteBox('登场时间 RELEASE / 获取方式 OBTAIN：本项目无对应字段（不新增纯展示字段）。理智值增减条件见上方积木区。');
        noField03.classList.add('form-hint');
        put('03', noField03);

        // 06 E.G.O 资源归属说明
        var egoNote = noteBox('E.G.O资源（七罪孽点数）为队内共享资源，战斗时见战斗页左右两栏顶部的罪孽条；不属于单位字段，故此处不提供编辑。');
        egoNote.classList.add('form-hint');
        put('06', egoNote);

        // 08 防御技能：标题 + 专用添加入口（标题带计数，与 07 一致）
        var defCount = shells['08'].querySelectorAll('.skill-card').length;
        var defHead = document.createElement('div');
        defHead.className = 'section-sub';
        defHead.innerHTML = '<span>防御技能 (' + defCount + ')</span>'
            + '<button class="btn btn-add btn-sm iu2-w-auto" onclick="lctAddDefenseSkill()" title="新增一个 guard 类型技能">＋</button>';
        shells['08'].insertBefore(defHead, shells['08'].children[1] || null);

        // 07 / 08 空态提示
        if (!shells['07'].querySelector('.skill-card')) {
            put('07', noteBox('暂无攻击技能，点上方 ＋ 添加。'));
        }
        if (!shells['08'].querySelector('.skill-card')) {
            put('08', noteBox('暂无防御技能，点上方 ＋ 添加；已有技能可在其「配置」里改类型。'));
        }

        // 10 / 11 说明性分区
        put('10', noteBox('本项目没有「替补席」机制，支援被动不生效。若需类似效果，请在 09 战斗被动中用条件积木描述触发范围。'));
        put('11', noteBox('本项目采用积木式效果编辑（trigger / action / params），无 Python 代码沙箱。技能与被动的效果请在对应「配置」里编辑。'));

        // 5) 重建 12 节顶部导航
        var nav = document.createElement('div');
        nav.id = 'sec-nav';
        nav.innerHTML = SECTIONS.map(function (s) {
            return '<a class="sec-nav-item" href="#sec-' + s.num + '">'
                + '<span class="sec-nav-num">' + s.num + '</span>' + esc(s.name) + '</a>';
        }).join('');
        area.insertBefore(nav, sec);

        refreshDerived();
    }

    // ---- 包装 startEditUnit：先原样渲染，再重排 ----
    if (typeof window.startEditUnit === 'function') {
        var origStart = window.startEditUnit;
        window.startEditUnit = function (idx) {
            var r = origStart.apply(this, arguments);
            try { rebuild(); } catch (e) {
                if (window.console && console.warn) console.warn('[lct-sections] 重排失败，保留原表单:', e && e.message);
            }
            return r;
        };
    } else {
        console.warn('[lct-sections] 未找到 startEditUnit，分区重排未启用');
    }
})();
