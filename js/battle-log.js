/* Presentation-only, chronological event journal. Existing engine log markup is retained. */
(function () {
    const el = id => document.getElementById(id);
    const entries = [];
    let round = 0, seq = 0;
    const limit = 5000;
    function kind(text, type) {
        if (/拼点|\[Clash\]|硬币|^Clash /i.test(text)) return 'clash';
        if (type === 'warn') return 'warn';
        if (/伤害|回复|治疗|护盾|恢复.*HP|HP.*[+-]/i.test(text)) return 'damage';
        if (/状态|层数|强度|理智|资源|弹药|施加|消耗/.test(text)) return 'status';
        return 'system';
    }
    function matches(item) {
        const filter = el('log-filter')?.value || 'all';
        const search = (el('log-search')?.value || '').trim().toLowerCase();
        return (filter === 'all' || filter === item.kind) && (!search || item.text.toLowerCase().includes(search));
    }
    function row(item) {
        const node = document.createElement('div');
        node.className = 'log-entry log-' + item.type;
        node.dataset.sequence = String(item.seq);
        const stamp = document.createElement('span');
        stamp.className = 'log-stamp';
        stamp.textContent = (item.round ? 'R' + item.round : '—') + ' · ' + String(item.seq).padStart(3, '0');
        const body = document.createElement('span');
        body.className = 'log-text';
        body.innerHTML = item.html;
        node.append(stamp, body);
        return node;
    }
    function refreshCount() {
        if (el('log-count')) el('log-count').textContent = entries.length + ' 条';
    }
    function follow() {
        const area = el('combat-log');
        if (area && el('log-follow')?.value !== 'false') area.scrollTop = area.scrollHeight;
    }
    function rebuild() {
        const area = el('combat-log');
        if (!area) return;
        area.replaceChildren(...entries.filter(matches).map(row));
        refreshCount();
        follow();
    }
    window.appendBattleLog = function (html, type) {
        const area = el('combat-log');
        if (!area) return;
        const parsed = document.createElement('div');
        parsed.innerHTML = String(html);
        const text = parsed.textContent || '';
        const entry = { seq: ++seq, round, type: ['ally','enemy','warn','turn'].includes(type) ? type : 'info', kind: kind(text, type), html: String(html), text };
        entries.push(entry);
        if (entries.length > limit) {
            const expired = entries.shift();
            area.querySelector('[data-sequence="' + expired.seq + '"]')?.remove();
        }
        if (matches(entry)) area.appendChild(row(entry));
        refreshCount();
        follow();
    };
    window.beginBattleLogRound = function () {
        round++;
        window.appendBattleLog('第 ' + round + ' 回合 · 开始', 'turn');
    };
    window.resetBattleLog = function (resetRound) {
        entries.length = 0;
        if (resetRound) { round = 0; seq = 0; }
        rebuild();
    };
    window.getBattleLogEntries = () => entries.map(({html, ...entry}) => ({...entry}));
    function init() {
        el('log-filter')?.addEventListener('change', rebuild);
        const filter = el('log-search');
        if (filter) {
            function fill() {
                const prev = filter.value;
                const units = [...(window.allyTeam||[]), ...(window.enemyTeam||[])];
                const names = new Set(units.flatMap(u=>[u,...(u.skills||[])]).map(x=>x.displayName||x.name).filter(Boolean));
                if (prev) names.add(prev);
                filter.replaceChildren(new window.Option('所有单位与技能',''), ...Array.from(names,n=>new window.Option(n,n)));
                filter.value = prev;
            }
            filter.addEventListener('focus', fill);
            filter.addEventListener('change', rebuild);
            window.refreshLogChoices=fill;
        }
        el('log-follow')?.addEventListener('change', follow);
        el('log-export')?.addEventListener('click', () => {
            const content = ['战斗日志（全部事件）', ...entries.map(e => '[' + (e.round ? 'R' + e.round : '准备') + ' #' + e.seq + '] ' + e.text)].join('\n');
            const url = URL.createObjectURL(new Blob([content], {type:'text/plain;charset=utf-8'}));
            const a = document.createElement('a');
            a.href = url; a.download = 'battle-log.txt'; a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
