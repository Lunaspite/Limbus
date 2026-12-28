/* LCT 12 节编辑器重排 —— 真浏览器验证（跑完即删） */
const { chromium } = require('D:/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');
const errs = [];
const out = (k, v) => console.log('  ' + k + ': ' + (typeof v === 'string' ? v : JSON.stringify(v)));

(async () => {
    const b = await chromium.launch();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
    const p = await ctx.newPage();
    p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
    p.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE-ERR: ' + m.text().slice(0, 200)); });

    await p.goto('file:///E:/limbussimPro/editor.html', { waitUntil: 'load' });
    await p.waitForTimeout(1500);

    console.log('\n===== 1. 选中 10305 单位 =====');
    await p.evaluate(() => {
        const c = Array.from(document.querySelectorAll('[data-unit-idx]')).find(x => x.innerText.indexOf('Cinq协会 南部5科科长') >= 0);
        if (c) c.click();
    });
    await p.waitForTimeout(1200);

    console.log('\n===== 2. 12 节是否全部渲染 =====');
    const secs = await p.evaluate(() => {
        const r = [];
        for (let i = 1; i <= 12; i++) {
            const id = 'sec-' + String(i).padStart(2, '0');
            const el = document.getElementById(id);
            r.push({
                id: id,
                exists: !!el,
                title: el ? (el.querySelector('.sec-name') || {}).textContent : null,
                blocks: el ? el.children.length - 1 : 0,
                text: el ? el.innerText.replace(/\s+/g, ' ').slice(0, 90) : ''
            });
        }
        return r;
    });
    secs.forEach(s => out(s.id + ' ' + (s.exists ? 'OK' : 'MISSING') + ' [' + s.title + '] 块数=' + s.blocks, s.text));

    console.log('\n===== 3. 顶部导航项 =====');
    const nav = await p.evaluate(() => {
        const n = document.getElementById('sec-nav');
        return n ? Array.from(n.querySelectorAll('.sec-nav-item')).map(a => a.textContent.trim()) : [];
    });
    out('导航项数', nav.length);
    out('导航', nav.join(' | '));

    console.log('\n===== 4. 关键字段归位检查 =====');
    const place = await p.evaluate(() => {
        const has = (id, sel) => { const e = document.getElementById(id); return e ? !!e.querySelector(sel) : false; };
        const txt = (id) => { const e = document.getElementById(id); return e ? e.innerText.replace(/\s+/g, ' ') : ''; };
        return {
            '01 含头像file输入': has('sec-01', 'input[type=file]'),
            '02 含名称输入': has('sec-02', 'input[value]'),
            '02 含标签': txt('sec-02').indexOf('标签') >= 0,
            '03 含spRules积木': has('sec-03', '#sp-rules-host'),
            '04 含offenseOffset': txt('sec-04').indexOf('offenseOffset') >= 0,
            '04 含defenseVar': txt('sec-04').indexOf('defenseVar') >= 0,
            '05 含HP': txt('sec-05').indexOf('HP') >= 0,
            '05 含派生攻击等级': has('sec-05', '#lct-off-level'),
            '05 含混乱阈值': txt('sec-05').indexOf('混乱阈值') >= 0,
            '06 含抗性': txt('sec-06').indexOf('斩击') >= 0,
            '07 技能卡片数': (document.getElementById('sec-07') || { querySelectorAll: () => [] }).querySelectorAll('.skill-card').length,
            '08 技能卡片数': (document.getElementById('sec-08') || { querySelectorAll: () => [] }).querySelectorAll('.skill-card').length,
            '09 含被动': txt('sec-09').indexOf('崇高决斗') >= 0,
            '12 含恐慌类型': txt('sec-12').indexOf('恐慌类型') >= 0,
            '12 含士气低落': txt('sec-12').indexOf('士气低落') >= 0
        };
    });
    Object.keys(place).forEach(k => out(k, place[k]));

    console.log('\n===== 5. 技能类型拆分正确性 =====');
    const split = await p.evaluate(() => {
        const u = window.unitDatabase[window.unitDatabase.findIndex(x => Number(x.officialId) === 10305)];
        const get = (id) => {
            const el = document.getElementById(id);
            if (!el) return [];
            return Array.from(el.querySelectorAll('.skill-card')).map(c => {
                const m = /editSkillDetail\((\d+)\)/.exec(c.innerHTML);
                const i = m ? Number(m[1]) : -1;
                return i >= 0 ? u.skills[i].name + '(' + u.skills[i].type + ')' : '?';
            });
        };
        return { s07: get('sec-07'), s08: get('sec-08') };
    });
    out('07 攻击技能', split.s07);
    out('08 防御技能', split.s08);

    console.log('\n===== 6. 新字段读写 + 派生值联动 =====');
    const rw = await p.evaluate(() => {
        const idx = window.unitDatabase.findIndex(x => Number(x.officialId) === 10305);
        const before = {
            offenseOffset: window.unitDatabase[idx].offenseOffset,
            defenseVar: window.unitDatabase[idx].defenseVar,
            derivedOff: (document.getElementById('lct-off-level') || {}).value,
            derivedDef: (document.getElementById('lct-def-level') || {}).value
        };
        // 模拟用户在 04 输入框改值
        window.lctSetNum('offenseOffset', 5);
        window.lctSetNum('defenseVar', 3);
        const after = {
            offenseOffset: window.unitDatabase[idx].offenseOffset,
            defenseVar: window.unitDatabase[idx].defenseVar,
            derivedOff: (document.getElementById('lct-off-level') || {}).value,
            derivedDef: (document.getElementById('lct-def-level') || {}).value,
            saved: (function () { try { return JSON.parse(localStorage.getItem('lc_sim_units_v40') || 'null') ? 'has-save' : 'no-save'; } catch (e) { return 'ls-err'; } })()
        };
        return { before, after, level: window.unitDatabase[idx].level };
    });
    out('等级', rw.level);
    out('改前', rw.before);
    out('改后（offenseOffset=5, defenseVar=3）', rw.after);

    console.log('\n===== 7. 改回并验证可逆 =====');
    await p.evaluate(() => { window.lctSetNum('offenseOffset', 0); window.lctSetNum('defenseVar', -2); });
    const rev = await p.evaluate(() => ({
        off: (document.getElementById('lct-off-level') || {}).value,
        def: (document.getElementById('lct-def-level') || {}).value
    }));
    out('还原后派生值', rev);

    console.log('\n===== 8. 添加防御技能 =====');
    await p.evaluate(() => { window.lctAddDefenseSkill(); });
    await p.waitForTimeout(1200);
    const added = await p.evaluate(() => {
        const el = document.getElementById('sec-08');
        return {
            sec08Cards: el ? el.querySelectorAll('.skill-card').length : -1,
            lastSkill: (function () {
                const idx = window.unitDatabase.findIndex(x => Number(x.officialId) === 10305);
                const sk = window.unitDatabase[idx].skills;
                return sk[sk.length - 1].name + '/' + sk[sk.length - 1].type;
            })(),
            sec12StillThere: !!document.getElementById('sec-12')
        };
    });
    out('08 卡片数', added.sec08Cards);
    out('新技能', added.lastSkill);
    out('重渲染后 12 节仍在', added.sec12StillThere);

    console.log('\n===== 9. 报错汇总 =====');
    if (!errs.length) console.log('  无 pageerror / console.error');
    else errs.slice(0, 15).forEach(e => console.log('  ' + e));

    await b.close();
})().catch(e => { console.error('SCRIPT-FATAL: ' + e.stack); process.exit(1); });
