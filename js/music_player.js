/**
 * js/music_player.js - 战斗 BGM 播放器
 * 支持导入本地音频文件, 播放/暂停/切歌/进度/音量/列表循环
 *
 * 2026-09-15 修复（用户报「BGM 现在不能正常播放」）：
 *   原实现所有播放调用都写成 `audio.play().catch(() => {})` —— 错误被**完全吞掉**。
 *   于是当浏览器拒绝播放（音频格式不被支持 NotSupportedError / 自动播放被拦截 NotAllowedError）
 *   时，界面照样显示「♪ 正在播放: xxx」、按钮变 ⏸、FAB 脉冲，却**一点声音都没有**，
 *   用户完全无从判断发生了什么 —— 这就是"不能正常播放"却查不出原因的根因。
 *   现在：失败会被显式翻译成人话并显示在播放器面板里，同时把播放态 UI 复位。
 *   另补 `error` 事件处理（解码失败时 <audio> 不一定 reject play()，而是触发 error）。
 */
(function () {
    // 预设曲目：音频取自本地 LCT 终端资源（E:\LCT终端\_internal\assets\audio）的 WAV 文件，
    // 仅作本地演示预设；版权归原出处，公开分发前请替换为自有或已获授权的音频。
    const PRESET_TRACKS = [
        { name: 'bgm_ambient', url: 'assets/audio/bgm_ambient.wav' },
        { name: 'opening_bgm', url: 'assets/audio/opening_bgm.wav' }
    ];
    let playlist = PRESET_TRACKS.map(t => ({ name: t.name, url: t.url, preset: true }));   // {name, url, preset?}
    let curIdx = 0;
    let loop = true;
    const audio = new Audio();
    audio.volume = 0.7;

    const $ = (id) => document.getElementById(id);

    /** 统一呈现"是否正在播放"：文案 + 按钮字形 + FAB 脉冲，三处永远一致 */
    function setPlayingUI(playing) {
        const el = $('music-now');
        const btn = $('music-play-btn');
        const fab = $('music-fab');
        if (el && playlist[curIdx]) el.textContent = (playing ? '♪ 正在播放: ' : '♪ ') + playlist[curIdx].name;
        if (btn) btn.textContent = playing ? '⏸' : '▶';
        if (fab) { if (playing) fab.classList.add('playing'); else fab.classList.remove('playing'); }
    }

    /** 失败提示：把「点了没反应」变成看得见的原因 */
    function showError(msg) {
        setPlayingUI(false);
        const el = $('music-now');
        if (el) el.textContent = '⚠ 播放失败: ' + msg;
    }

    /** 把浏览器给的错误名翻译成用户能看懂的一句话 */
    function humanize(e) {
        const name = (e && e.name) || '';
        if (name === 'NotAllowedError') return '浏览器拦截了自动播放，请再点一次播放按钮';
        if (name === 'NotSupportedError') return '该音频格式不被浏览器支持（建议 MP3 / OGG / WAV）';
        if (name === 'AbortError') return '播放被中止';
        return (e && e.message) || '未知错误';
    }

    /** 播放当前曲目。乐观呈现播放态（点了立刻有反馈），失败则复位并给出原因。 */
    function playSafe() {
        setPlayingUI(true);
        try {
            const p = audio.play();
            if (p && typeof p.catch === 'function') p.catch((e) => showError(humanize(e)));
        } catch (e) {
            showError(humanize(e));
        }
    }

    window.toggleMusicPanel = function () {
        const p = $('music-panel');
        if (p) p.classList.toggle('open');
    };

    window.musicLoadFiles = function (files) {
        if (!files || files.length === 0) return;
        // 释放旧 blob（预设曲目是普通相对路径，不 revoke）
        playlist.forEach(t => { if (t.url.startsWith('blob:')) URL.revokeObjectURL(t.url); });
        playlist = Array.from(files).map(f => ({ name: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f) }));
        curIdx = -1;
        renderList();
        playIndex(0);
    };

    /** 恢复预设曲目列表（导入本地音乐后可用它切回预设） */
    window.musicUsePresets = function () {
        playlist.forEach(t => { if (t.url.startsWith('blob:')) URL.revokeObjectURL(t.url); });
        playlist = PRESET_TRACKS.map(t => ({ name: t.name, url: t.url, preset: true }));
        curIdx = 0;
        audio.pause();
        audio.removeAttribute('src');
        if (typeof audio.load === 'function') audio.load();
        renderList();
        setPlayingUI(false);
    };

    function renderList() {
        const el = $('music-list');
        if (!el) return;
        el.innerHTML = playlist.map((t, i) =>
            `<div class="music-item${i === curIdx ? ' active' : ''}" onclick="musicPlayAt(${i})" title="${t.name}">${i + 1}. ${t.name}</div>`
        ).join('');
    }

    window.musicPlayAt = function (i) { playIndex(i); };

    function playIndex(i) {
        if (!playlist.length) return;
        curIdx = ((i % playlist.length) + playlist.length) % playlist.length;
        audio.src = playlist[curIdx].url;
        renderList();
        playSafe();
    }

    window.musicTogglePlay = function () {
        if (!playlist.length) { const inp = $('music-file-input'); if (inp) inp.click(); return; }
        if (audio.paused) {
            // 预设曲目在首次点击前还没有装载 src，先装载再播放
            if (!audio.src) { playIndex(curIdx); return; }
            playSafe();
        } else {
            audio.pause();
            setPlayingUI(false);
        }
    };

    window.musicNext = function () { if (playlist.length) playIndex(curIdx + 1); };
    window.musicPrev = function () { if (playlist.length) playIndex(curIdx - 1); };

    window.musicSeek = function (v) {
        v = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
        const field = $('music-seek');
        if (field && field.value !== '') field.value = v;
        if (audio.duration && isFinite(audio.duration)) {
            audio.currentTime = (v / 100) * audio.duration;
        }
    };

    window.musicSetVolume = function (v) {
        v = Math.max(0, Math.min(100, Math.round(Number(v) || 0)));
        const field = $('music-vol');
        if (field && field.value !== '') field.value = v;
        audio.volume = v / 100;
        const label = $('music-vol-label');
        if (label) label.textContent = v;
    };

    window.musicToggleLoop = function () {
        loop = !loop;
        const btn = $('music-loop-btn');
        if (btn) btn.textContent = loop ? '循环:开' : '循环:关';
    };

    // 进度条同步
    audio.addEventListener('timeupdate', () => {
        const seek = $('music-seek');
        if (seek && audio.duration && isFinite(audio.duration) && !seek.matches(':active')) {
            seek.value = Math.round(audio.currentTime / audio.duration * 100);
        }
    });
    // 解码/加载失败：<audio> 在部分失败路径上不会 reject play()，而是触发 error
    audio.addEventListener('error', () => {
        const code = audio.error && audio.error.code;
        const map = { 1: '加载被中止', 2: '网络错误', 3: '解码失败（格式不被支持）', 4: '音频格式或地址不可用' };
        showError(map[code] || '音频加载失败');
    });
    // 播放结束 → 下一首 (循环)
    audio.addEventListener('ended', () => {
        if (loop || playlist.length > 1) playIndex(curIdx + 1);
        else setPlayingUI(false);
    });

    // 初始渲染预设曲目（不自动播放：避免被浏览器自动播放策略拦截）
    if (playlist.length) {
        renderList();
        const el = $('music-now');
        if (el) el.textContent = '♪ 点击播放: ' + playlist[curIdx].name;
    }
})();
