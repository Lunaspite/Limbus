// SD 挑图面板（2026-11-09）
// 点编辑器列表里的头像 → 弹出 SD 库 → 挑一张 → 写回该单位的 avatar 字段
// 不改动 editor_system.js 本体，只靠事件委托和它挂在 window 上的函数
(function () {
    'use strict';
    if (!window.SD_LIBRARY || !window.SD_LIBRARY.length) {
        console.warn('[sd-picker] SD_LIBRARY 没加载，跳过');
        return;
    }

    var TAG_LABEL = { chibi: '战斗形象', sd: '头像缩略', extra: '补充' };
    var curIdx = -1;
    var curTag = 'chibi';
    var curKw = '';
    var modal = null;

    // ★ 2026-11-09：写回头像的统一入口。
    // 关键：addToTeam 是深拷贝（core_logic.js:3975），只改 unitDatabase 不会更新已入编队的副本，
    // 所以必须同步 allyTeam/enemyTeam 里同名单位的 avatar，再刷新战斗页卡片与场面。
    function applyAvatar(idx, src) {
        var u = window.unitDatabase && window.unitDatabase[idx];
        if (!u) return;
        u.avatar = src || '';
        ['allyTeam', 'enemyTeam'].forEach(function (key) {
            (window[key] || []).forEach(function (c) {
                if (c && c.name === u.name) c.avatar = src || '';
            });
        });
        if (window.saveData && window.saveData() === false) {
            window.alert('本次头像仅在当前页面生效，请检查浏览器存储空间。');
        }
        if (window.saveTeamsState) { try { window.saveTeamsState(); } catch (_) {} }
        if (window.renderTeamPanels) { try { window.renderTeamPanels(); } catch (_) {} }
        if (window.renderBattleStage) { try { window.renderBattleStage(); } catch (_) {} }
        if (document.getElementById('unit-list-container') && window.renderUnitList) { try { window.renderUnitList(window._unitListKeyword || ''); } catch (_) {} }
        if (document.getElementById('editor-area') && window.startEditUnit) { try { window.startEditUnit(idx); } catch (_) {} }
    }

    // 本地图片压缩到 256px 高再转 base64，避免 localStorage 被一张大图撑爆
    function shrinkToDataURL(file, cb) {
        var img = new Image();
        var url = URL.createObjectURL(file);
        img.onload = function () {
            var maxH = 256;
            var scale = img.height > maxH ? maxH / img.height : 1;
            var cv = document.createElement('canvas');
            cv.width = Math.round(img.width * scale);
            cv.height = Math.round(img.height * scale);
            cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
            URL.revokeObjectURL(url);
            try { cb(cv.toDataURL('image/png')); } catch (_) { cb(''); }
        };
        img.onerror = function () { URL.revokeObjectURL(url); cb(''); };
        img.src = url;
    }

    function css() {
        var s = document.createElement('style');
        s.textContent = [
            '#sd-picker .sd-tab{padding:4px 10px;font-size:.74rem;border:1px solid #33333b;background:none;color:#8b8880;cursor:pointer}',
            '#sd-picker .sd-tab.on{border-color:rgba(201,163,92,.6);color:#c9a35c}',
            '#sd-picker .sd-cell{position:relative;aspect-ratio:1/1;background:#111116;border:1px solid #23232b;display:flex;align-items:center;justify-content:center;cursor:pointer;overflow:hidden}',
            '#sd-picker .sd-cell:hover{border-color:rgba(201,163,92,.7);background:#17171d}',
            '#sd-picker .sd-cell img{height:100%;width:100%;object-fit:contain;padding:3px}',
            '#sd-picker .sd-cell span{position:absolute;left:0;right:0;bottom:0;font-size:.6rem;line-height:1.2;padding:2px 3px;background:rgba(0,0,0,.72);color:#c9c4b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
        ].join('\n');
        document.head.appendChild(s);
    }

    function build() {
        css();
        modal = document.createElement('div');
        modal.id = 'sd-picker';
        modal.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(4,4,7,.88);display:none;align-items:center;justify-content:center';
        modal.innerHTML =
            '<div style="width:min(1080px,92vw);height:min(700px,86vh);background:#0d0d12;border:1px solid rgba(201,163,92,.28);display:flex;flex-direction:column">' +
                '<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;border-bottom:1px solid #23232b">' +
                    '<span id="sd-title" style="color:#c9a35c;letter-spacing:.2em;font-size:.76rem">选择外观</span>' +
                    '<input id="sd-search" type="search" data-ui-search="true" placeholder="搜索名字 / 编号" autocomplete="off" aria-label="按名字或编号搜索形象" style="width:180px;background:#171b1e;color:#efdbb4;border:1px solid #716049;border-radius:2px;padding:4px 7px;font-size:.74rem">' +
                    '<span id="sd-tabs" style="display:flex;gap:6px"></span>' +
                    '<span style="flex:1"></span>' +
                    '<label style="background:none;border:1px solid #3c3c44;color:#c9c4b8;padding:4px 11px;cursor:pointer;font-size:.74rem">上传本地图<input id="sd-upload" type="file" accept="image/*" style="display:none"></label>' +
                    '<button id="sd-clear" style="background:none;border:1px solid #3c3c44;color:#8b8880;padding:4px 11px;cursor:pointer;font-size:.74rem">清掉头像</button>' +
                    '<button id="sd-close" style="background:none;border:1px solid #3c3c44;color:#8b8880;padding:4px 12px;cursor:pointer;font-size:.74rem">关</button>' +
                '</div>' +
                '<div id="sd-grid" style="flex:1;overflow-y:auto;padding:12px;display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:8px;align-content:start"></div>' +
                '<div id="sd-foot" style="padding:7px 14px;border-top:1px solid #23232b;color:#8b8880;font-size:.72rem"></div>' +
            '</div>';
        document.body.appendChild(modal);

        var tabs = modal.querySelector('#sd-tabs');
        Object.keys(TAG_LABEL).forEach(function (t) {
            var n = window.SD_LIBRARY.filter(function (x) { return x.tag === t; }).length;
            if (!n) return;
            var b = document.createElement('button');
            b.className = 'sd-tab' + (t === curTag ? ' on' : '');
            b.dataset.tag = t;
            b.textContent = TAG_LABEL[t] + ' ' + n;
            b.onclick = function () {
                curTag = t; curKw=''; var s=modal.querySelector('#sd-search'); if (s) s.value='';
                [].forEach.call(tabs.children, function (c) { c.classList.toggle('on', c.dataset.tag === t); });
                renderGrid();
            };
            tabs.appendChild(b);
        });

        var search = modal.querySelector('#sd-search');
        if (search) search.oninput = function () { curKw = this.value; renderGrid(); };
        modal.querySelector('#sd-close').onclick = close;
        // ★ 2026-11-09：上传本地图（压缩到 256px 高再存 base64）
        var up = modal.querySelector('#sd-upload');
        if (up) up.onchange = function () {
            var f = this.files && this.files[0];
            if (!f || curIdx < 0) return;
            shrinkToDataURL(f, function (data) {
                if (data) applyAvatar(curIdx, data);
                close();
            });
            this.value = '';
        };
        modal.querySelector('#sd-clear').onclick = function () {
            if (curIdx < 0) return;
            applyAvatar(curIdx, '');
            close();
        };
        modal.onclick = function (e) { if (e.target === modal) close(); };
        document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    }

    function renderGrid() {
        var grid = modal.querySelector('#sd-grid');
        var kw = (curKw || '').trim().toLowerCase();
        var pool = window.SD_LIBRARY.filter(function (x) {
            if (x.tag !== curTag) return false;
            if (!kw) return true;
            return String(x.name || '').toLowerCase().includes(kw) || String(x.id || '').includes(kw);
        });
        // 同名去重：同一个 id 只留一张
        var seen = {};
        pool = pool.filter(function (x) {
            if (seen[x.id]) return false;
            seen[x.id] = 1;
            return true;
        });
        var u = curIdx >= 0 ? window.unitDatabase[curIdx] : null;
        var own = u && u.officialId !== undefined && u.officialId !== null ? String(u.officialId) : '';
        if (own) {
            pool.sort(function (a, b) {
                return (b.id === own ? 1 : 0) - (a.id === own ? 1 : 0);
            });
        }
        grid.innerHTML = pool.slice(0, 400).map(function (x) {
            return '<div class="sd-cell" data-src="' + x.src + '" title="' + x.id + ' ' + x.name + '">' +
                   '<img src="' + x.src + '" loading="lazy" alt="">' +
                   '<span>' + x.name + '</span></div>';
        }).join('');
        grid.onclick = function (e) {
            var cell = e.target.closest('.sd-cell');
            if (!cell || curIdx < 0) return;
            applyAvatar(curIdx, cell.dataset.src);
            close();
        };
        modal.querySelector('#sd-foot').textContent =
            '共 ' + pool.length + ' 张' + (pool.length > 400 ? '（只显示前 400，从下拉框选择更多）' : '') +
            (u ? '　当前单位：' + u.name : '');
    }

    function open(idx) {
        if (!modal) build();
        curIdx = idx;
        curKw = '';
        var s = modal.querySelector('#sd-search'); if (s) s.value = '';
        modal.style.display = 'flex';
        renderGrid();
    }

    function close() { if (modal) modal.style.display = 'none'; }

    // 事件委托：编辑器列表头像 + 战斗页场面小人（.stage-sd）+ 编队卡片头像 点一下就开面板
    document.addEventListener('click', function (e) {
        var img = e.target.closest('#unit-list-container .unit-thumb, #unit-list-container .unit-avatar');
        if (img) {
            var card = img.closest('[data-unit-idx]');
            if (!card) return;
            e.stopPropagation();
            e.preventDefault();
            open(parseInt(card.dataset.unitIdx, 10));
            return;
        }
        // ★ 2026-11-09：战斗页点场面上的人（小人 img 或占位框）直接换图
        var fig = e.target.closest('#battle-stage .stage-sd');
        if (fig && fig.dataset.unitIdx !== undefined) {
            e.stopPropagation();
            e.preventDefault();
            open(parseInt(fig.dataset.unitIdx, 10));
            return;
        }
        // ★ 2026-12-29：战斗页编队卡片上的头像也能点开内置小人库
        var teamAv = e.target.closest('#ally-team-units .unit-avatar, #enemy-team-units .unit-avatar');
        if (teamAv) {
            var mini = teamAv.closest('.unit-card-mini');
            var m = mini && /^unit-(ally|enemy)-(\d+)$/.exec(mini.id || '');
            if (!m) return;
            var team = m[1] === 'ally' ? (window.allyTeam || []) : (window.enemyTeam || []);
            var member = team[parseInt(m[2], 10)];
            if (!member || !window.unitDatabase) return;
            var dbIdx = window.unitDatabase.findIndex(function (d) { return d && d.name === member.name; });
            if (dbIdx < 0) return;
            e.stopPropagation();
            e.preventDefault();
            open(dbIdx);
        }
    }, true);

    window.openSdPicker = open;
})();
