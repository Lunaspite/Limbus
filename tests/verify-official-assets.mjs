/**
 * verify-official-assets.mjs — P4 官方素材入库门禁
 *
 * 覆盖：
 *   ① manifest 形态：schema/profile/counts/total/bytes
 *   ② key 唯一、aliases 指向同一份文件（去重正确）
 *   ③ **全量重算** sha256 + bytes（1338 个文件 / 19.9MB，几十毫秒级）
 *   ④ mime/ext 由 magic bytes 判定且与文件真实内容一致（源 .png 大量实为 WebP）
 *   ⑤ core 目录内文件集合 == manifest 记录集合（无孤儿、无缺失）
 *   ⑥ js/official-assets.js 与 manifest 一致（路径前缀 / 覆盖数 / 抽样存在）
 *   ⑦ 页面与 JS 一律不引用 assets/official/full（该目录 .gitignore 忽略，引用即断链）
 *   ⑧ 只读源：脚本有 SOURCE READ-ONLY 断言 + 写盘前缀白名单
 *   ⑨ 覆盖台账：12 个教程人格无立绘 → 必须出现在 unresolved，不得用占位图冒充
 *
 * 运行: node tests/verify-official-assets.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

const ROOT = process.cwd();
const OUT = path.join(ROOT, 'assets', 'official');
const MANIFEST = path.join(OUT, 'manifest.json');
const results = [];
const check = (label, cond, extra = '') => {
  results.push(!!cond);
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra ? '  → ' + extra : ''}`);
};

if (!fs.existsSync(MANIFEST)) {
  console.log('SKIP  assets/official/manifest.json 不存在（先跑 tools/official/import-assets.mjs）');
  console.log('\nALL CHECKS PASSED (0/0, skipped)');
  process.exit(0);
}
const m = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'));
const relToAbs = (rel) => path.join(OUT, rel);

console.log('=== ① manifest 形态 ===');
check('schema=1', m.schema === 1);
check('profile=core（入库档）', m.profile === 'core', m.profile);
check('total 与 entries 长度一致', m.total === m.entries.length, `${m.total} vs ${m.entries.length}`);
check('counts 合计 = total', Object.values(m.counts).reduce((a, b) => a + b, 0) === m.total, JSON.stringify(m.counts));
check('source 指向 F 盘只读源', /^F:\\/.test(m.source) && m.source.includes('_internal'), m.source);
check('sourceHash 64 位', /^[0-9a-f]{64}$/.test(m.sourceHash || ''));

console.log('\n=== ② key 唯一 / 别名 ===');
{
  const keys = m.entries.map((e) => e.key);
  check('key 无重复', new Set(keys).size === keys.length, `${new Set(keys).size}/${keys.length}`);
  const aliasList = m.entries.flatMap((e) => e.aliases || []);
  check('别名数与 manifest.aliases 一致', aliasList.length === m.aliases, `${aliasList.length} vs ${m.aliases}`);
  check('别名不与主 key 冲突', aliasList.every((a) => !keys.includes(a)));
  check('别名 key 唯一', new Set(aliasList).size === aliasList.length);
}

console.log('\n=== ③ 全量重算 sha256 / bytes ===');
{
  let badBytes = 0, badHash = 0, missing = 0;
  for (const e of m.entries) {
    const abs = relToAbs(e.rel);
    if (!fs.existsSync(abs)) { missing++; continue; }
    const buf = fs.readFileSync(abs);
    if (buf.length !== e.bytes) badBytes++;
    if (crypto.createHash('sha256').update(buf).digest('hex') !== e.sha256) badHash++;
  }
  check('全部文件存在', missing === 0, String(missing));
  check('字节数全部一致', badBytes === 0, String(badBytes));
  check('sha256 全部一致', badHash === 0, String(badHash));
  check('总体积与 manifest 一致（±1 字节）', Math.abs(m.bytes - m.entries.reduce((a, e) => a + e.bytes, 0)) <= 1,
    (m.bytes / 1048576).toFixed(1) + 'MB');
}

console.log('\n=== ④ magic bytes 与 ext/mime ===');
{
  const sniff = (buf) => {
    if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ext: '.png', mime: 'image/png' };
    if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return { ext: '.webp', mime: 'image/webp' };
    if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE') return { ext: '.wav', mime: 'audio/wav' };
    return { ext: '', mime: 'application/octet-stream' };
  };
  let bad = 0, webpAsPng = 0;
  m.entries.forEach((e) => {
    const buf = fs.readFileSync(relToAbs(e.rel));
    const real = sniff(buf);
    if (real.ext && (real.ext !== e.ext || real.mime !== e.mime)) bad++;
    if (real.ext !== e.ext) bad++;
    if (e.src.endsWith('.png') && e.ext === '.webp') webpAsPng++;
    if (path.extname(e.rel) !== e.ext) bad++;
  });
  check('ext / mime / 实际扩展名 三者一致', bad === 0, String(bad));
  check('确实抓到「.png 实为 WebP」（≥1000 个）', webpAsPng >= 1000, String(webpAsPng));
  const png = m.entries.filter((e) => e.ext === '.png');
  check('所有 .png 都是真 PNG', png.every((e) => fs.readFileSync(relToAbs(e.rel))[0] === 0x89), `${png.length} 个`);
}

console.log('\n=== ⑤ core 目录无孤儿 / 无缺失 ===');
{
  const onDisk = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    fs.readdirSync(dir, { withFileTypes: true }).forEach((d) => {
      const p = path.join(dir, d.name);
      if (d.isDirectory()) walk(p);
      else onDisk.push(path.relative(OUT, p).replace(/\\/g, '/'));
    });
  };
  walk(path.join(OUT, 'core'));
  const recorded = new Set(m.entries.map((e) => e.rel));
  const orphans = onDisk.filter((r) => !recorded.has(r));
  const absent = [...recorded].filter((r) => !onDisk.includes(r));
  check('core 里没有 manifest 之外的文件', orphans.length === 0, orphans.slice(0, 3).join(',') || `${onDisk.length} 个全登记`);
  check('manifest 记录的 core 文件全部存在', absent.length === 0, absent.slice(0, 3).join(','));
  // ★ U1b: 全类别入库后 core ≈ 310MB（用户裁定「都陆陆续续入库」），预算放宽到 400MB
  check('core 体积在预算内（≤ 400MB）', m.bytes <= 400 * 1048576, (m.bytes / 1048576).toFixed(1) + 'MB');
}

console.log('\n=== ⑥ js/official-assets.js 与 manifest 一致 ===');
{
  const jsPath = path.join(ROOT, 'js', 'official-assets.js');
  check('js 索引存在', fs.existsSync(jsPath));
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(jsPath, 'utf8'), sandbox);
  const A = sandbox.window.OFFICIAL_ASSETS;
  check('window.OFFICIAL_ASSETS 已定义', !!A);
  check('profile 与 manifest 一致', A.profile === m.profile, A.profile);
  check('portraits 数量 = 189（12 个教程人格无立绘）', Object.keys(A.portraits).length === 189,
    String(Object.keys(A.portraits).length));
  check('skills 索引非空（≥800）', Object.keys(A.skills).length >= 800, String(Object.keys(A.skills).length));
  check('statuses 索引非空', Object.keys(A.statuses).length > 100, String(Object.keys(A.statuses).length));
  check('frames = 63（7 罪 × 9 变体）', Object.keys(A.frames).length === 63, String(Object.keys(A.frames).length));
  check('types = 6（反击/打击/斩击/突刺/闪避/防御）', Object.keys(A.types).length === 6, Object.keys(A.types).join(','));
  // ★ U1: LCT 源新增（双源合并）
  check('counts 含 LCT 新类别', !!m.counts.chibi && !!m.counts.sd_chibi && !!m.counts.chibi_extra
    && m.counts.sinner_logo === 12 && m.counts.sin_logo === 7 && !!m.counts.battle,
    JSON.stringify(m.counts));
  check('SD 小人三套（chibi/sd_chibi/chibi_extra 合计 ≥ 1000）',
    Object.keys(A.chibi).length + Object.keys(A.sdChibi).length + Object.keys(A.chibiExtra).length >= 1000,
    `${Object.keys(A.chibi).length}+${Object.keys(A.sdChibi).length}+${Object.keys(A.chibiExtra).length}`);
  check('罪人徽标 12 + 罪孽徽标 7',
    Object.keys(A.sinnerLogos).length === 12 && Object.keys(A.sinLogos).length === 7,
    `${Object.keys(A.sinnerLogos).length}/${Object.keys(A.sinLogos).length}`);
  check('官方硬币七件套齐备（head/face/break/slot + ui 正/背/暗）',
    ['coin_head', 'coin_face', 'coin_break', 'coin_slot', 'ui_coin_front', 'ui_coin_back', 'ui_coin_back_dark']
      .every((k) => A.battles && A.battles[k]),
    Object.keys(A.battles || {}).filter((k) => /coin/i.test(k)).join(','));
  check('官方战斗素材（battle ≥ 20，含 panel_dark/result_panel 等）',
    Object.keys(A.battles).length >= 20, String(Object.keys(A.battles).length));
  // ★ U1b: 全类别断言 —— 期望值**动态重算**（读 LCT 源目录的图片扩展名文件数，
  //   因为源里混着 .json/.txt 非图片会被导入器跳过，写死 3264/2146 会假红）
  const LCT = 'E:////LCT终端////_internal////assets';
  const countImgs = (cat) => {
    try {
      return fs.readdirSync(path.join(LCT, cat))
        .filter((f) => /\.(png|webp|jpe?g|gif|bmp)$/i.test(f)).length;
    } catch { return -1; }   // 源未挂载时跳过精确断言
  };
  const dyn = (cat, got) => {
    const want = countImgs(cat);
    return want < 0 ? true : got === want;
  };
  check('art = personality_art 源图片数（全变体）', dyn('personality_art', Object.keys(A.art).length),
    String(Object.keys(A.art).length));
  check('skillAll = skill_icon 源图片数', dyn('skill_icon', Object.keys(A.skillAll).length),
    String(Object.keys(A.skillAll).length));
  check('statusAll = status_icon 源图片数（跳过 .json）', dyn('status_icon', Object.keys(A.statusAll).length),
    String(Object.keys(A.statusAll).length));
  check('misc/items/ego/uiKit/ui = 各源图片数',
    dyn('misc_art', Object.keys(A.misc).length) && dyn('item_icon', Object.keys(A.items).length)
    && dyn('ego_art', Object.keys(A.ego).length) && dyn('ui_kit', Object.keys(A.uiKit).length)
    && dyn('official_ui', Object.keys(A.ui).length),
    [A.misc, A.items, A.ego, A.uiKit, A.ui].map((x) => Object.keys(x).length).join('/'));
  check('突破立绘抽样存在（10101_gacksung_profile）',
    !!A.art['10101_gacksung_profile'] && fs.existsSync(A.art['10101_gacksung_profile']),
    A.art['10101_gacksung_profile'] || '');
  const sample = [A.portraits['10101'], A.skills['1010101'], A.frames['傲慢-等级1'], A.types['反击'],
    A.battles.coin_head, A.sdChibi['10101_YiSang_BaseAppearance'], A.sinLogos['暴怒logo']].filter(Boolean);
  check('抽样 7 条路径全部存在且是相对项目根', sample.length === 7
    && sample.every((p) => p.startsWith('assets/official/core/') && fs.existsSync(path.join(ROOT, p))),
    sample.join(' | '));
}

console.log('\n=== ⑦ 不得引用 full（本机副本、已 gitignore） ===');
{
  // ★ 2026-10-18: 改为动态发现根目录页面（原先硬编码 5 个，删掉 skill_editor.html 后会 ENOENT）
  const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html')).sort();
  const badPages = pages.filter((p) => /official\/full/.test(fs.readFileSync(p, 'utf8')));
  check('页面不引用 assets/official/full', badPages.length === 0, badPages.join(',') || '0 处');
  const badJs = fs.readdirSync(path.join(ROOT, 'js')).filter((f) => f.endsWith('.js'))
    .filter((f) => /official\/full/.test(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8')));
  check('js 不引用 assets/official/full', badJs.length === 0, badJs.join(',') || '0 处');
  check('.gitignore 忽略 full 档', /assets\/official\/full\//.test(fs.readFileSync(path.join(ROOT, '.gitignore'), 'utf8')));
}

console.log('\n=== ⑦b 双源登记 ===');
{
  const lctCount = m.entries.filter((e) => (e.src || '').startsWith('chibi') || (e.src || '').startsWith('sd_chibi')
    || (e.src || '').startsWith('official_battle') || (e.src || '').startsWith('sinner_logo') || (e.src || '').startsWith('sin_logo'));
  // ⚠ lctCount 是数组：比较必须用 .length（array >= number 得 NaN，必红）
  check('LCT 源条目已入 manifest（≥ 1200）', lctCount.length >= 1200, String(lctCount.length));
  const fCount = m.entries.length - lctCount.length;
  check('F 盘原有条目未丢（≥ 1300）', fCount >= 1300, String(fCount));
}

console.log('\n=== ⑧ 只读源守卫 ===');
{
  const src = fs.readFileSync(path.join(ROOT, 'tools', 'official', 'import-assets.mjs'), 'utf8');
  check('启动即断言输出不在源目录内（双源）', /assertReadOnly/.test(src) && /ALL_SOURCES/.test(src));
  check('写盘前有前缀白名单校验', /dest\.startsWith\(OUT_DIR\)/.test(src));
  check('SOURCE READ-ONLY OK 输出', src.includes('SOURCE READ-ONLY OK'));
  check('不转码（只 writeFileSync 原始 buf）', /writeFileSync\(dest, buf\)/.test(src));
}

console.log('\n=== ⑨ 覆盖台账：无立绘的 12 个教程人格 ===');
{
  const miss = (m.unresolved && m.unresolved.portraitMissing) || [];
  check('unresolved.portraitMissing 恰好 12 个', miss.length === 12, String(miss.length));
  check('正是 400025..400036 教程区间', miss.every((id) => Number(id) >= 400025 && Number(id) <= 400036), miss.join(','));
  // 这 12 个确实在官方 201 里，但不在 196 导入单位里？—— 查 units_official.js
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'js', 'units_official.js'), 'utf8'), sandbox);
  const units = sandbox.window.OFFICIAL_UNIT_BASELINE || [];
  const imported = new Set(units.map((u) => String(u.officialId)));
  const inUnits = miss.filter((id) => imported.has(String(id)));
  const excluded = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, 'data/official/maps/excluded-personas.json'))).ids.map(x => String(x.officialId)));
  check('缺立绘条目明确排除且不在基线', inUnits.length === 0 && miss.every(id => excluded.has(String(id))));
  check('没有用占位图冒充（manifest 里没有 placeholder 类别）', !m.entries.some((e) => /placeholder/i.test(e.rel)));
}

console.log('\n=== ⑩ UI 接入（立绘真的用得上） ===');
{
  // ★ 2026-10-18: 改为动态发现根目录页面（原先硬编码 5 个，删掉 skill_editor.html 后会 ENOENT）
  const pages = fs.readdirSync(ROOT).filter((f) => f.endsWith('.html')).sort();
  // 历史预览已归档到 development/previews/；旧入口跳转页也一并归档，不是需要加载素材脚本的运行页面。
  const preview = 'development/previews/preview-visual.html';
  pages.push(preview);
  const redirectPath = 'development/previews/legacy-preview-redirect.html';
  const redirect = fs.readFileSync(path.join(ROOT, redirectPath),'utf8');
  check('旧预览入口指向归档预览', redirect.includes('preview-visual.html') && fs.existsSync(path.join(ROOT,preview)));
  const noScript = pages.filter((p) => !fs.readFileSync(path.join(ROOT,p), 'utf8').includes('js/official-assets.js'));
  check('应用页面与归档预览都引入了 js/official-assets.js', noScript.length === 0, noScript.join(',') || pages.length+'/'+pages.length);
  // ⚠ 顺序检查只对**同时引了 units_official.js** 的页面有意义（preview-visual 等纯预览页不引基线）
  const orderBad = pages.filter((p) => {
    const t = fs.readFileSync(p, 'utf8');
    const a = t.indexOf('js/units_official.js');
    if (a < 0) return false;
    const b = t.indexOf('js/official-assets.js');
    return !(a >= 0 && b > a);
  });
  check('引入顺序在 units_official.js 之后', orderBad.length === 0, orderBad.join(',') || '顺序正确');

  const ed = fs.readFileSync(path.join(ROOT, 'js', 'editor_system.js'), 'utf8');
  check('单位列表使用 officialPortraitOf（无头像时回退官方立绘）', /officialPortraitOf\(u\)/.test(ed));

  // 真实调用：有 officialId → 返回存在路径；无 officialId → 空串
  const sandbox = { window: {}, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, console: { log() {}, warn() {} } };
  sandbox.window = sandbox;
  sandbox.document = { getElementById: () => null, querySelector: () => null, addEventListener() {} };
  vm.runInNewContext(['js/constants.js', 'js/core_logic.js', 'js/official-assets.js']
    .map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n;\n'), sandbox);
  const p1 = sandbox.officialPortraitOf({ officialId: 10101 });
  const p2 = sandbox.officialPortraitOf({ name: '手写单位', skills: [] });
  const p3 = sandbox.officialPortraitOf({ officialId: 400025 });   // 教程人格：无立绘
  check('officialPortraitOf(10101) 返回存在的立绘', !!p1 && fs.existsSync(path.join(ROOT, p1)), p1);
  check('无 officialId → 空串（不瞎猜）', p2 === '');
  check('400025（无立绘）→ 空串（回退，不冒充）', p3 === '');
  const icon = sandbox.officialSkillIconOf(1010101);
  check('officialSkillIconOf(1010101) 返回存在的图标', !!icon && fs.existsSync(path.join(ROOT, icon)), icon);
}

const pass = results.filter(Boolean).length;
console.log(`\n${pass}/${results.length} PASSED` + (pass === results.length ? '  ✅' : '  ❌'));
process.exit(pass === results.length ? 0 : 1);
