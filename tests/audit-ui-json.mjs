// 审计: EFFECTS 里该用下拉却用了自由文本的输入 + select 选项覆盖度
import fs from 'node:fs';
const seg = fs.readFileSync('js/constants.js', 'utf8');
const eStart = seg.indexOf('const EFFECTS = {');
const eEnd = seg.indexOf('\n};', eStart);
const block = seg.slice(eStart, eEnd);

console.log('=== EFFECTS 中 type:"text" 的输入（应改下拉？） ===');
let textCount = 0;
const actionRe = /"([a-z_0-9]+)":\s*\{[\s\S]*?inputs:\s*\[([\s\S]*?)\]/g;
let m;
while ((m = actionRe.exec(block)) !== null) {
  const aid = m[1], inputs = m[2];
  if (inputs.includes("type:'text'") || inputs.includes('type:"text"')) {
    textCount++;
    console.log('  ⚠ ' + aid + ' 有 type:text 输入');
  }
}
if (textCount === 0) console.log('  ✓ 无 —— 所有参数都是 select/number/dynamic/status');

console.log('\n=== select 选项来源检查（引用变量=✓，硬编码数组=看数量） ===');
let selectCount = 0, lowOpts = 0;
const actionRe2 = /"([a-z_0-9]+)":\s*\{[\s\S]*?inputs:\s*\[([\s\S]*?)\]/g;
while ((m = actionRe2.exec(block)) !== null) {
  const aid = m[1], inputs = m[2];
  const selRe = /type:'select'[^}]*opts:\s*(\[[^\]]*\]|[A-Z_]+)/g;
  let sm;
  while ((sm = selRe.exec(inputs)) !== null) {
    selectCount++;
    const opts = sm[1].trim();
    if (opts.startsWith('[')) {
      const count = (opts.match(/,/g) || []).length + 1;
      if (count < 2) { lowOpts++; console.log('  ⚠ ' + aid + ' select 只有 ' + count + ' 选项: ' + opts.slice(0, 60)); }
    }
    // 引用变量（如 STATUS_KEYS）= ✓ 不检查
  }
}
console.log('  select 总数: ' + selectCount + (lowOpts === 0 ? ' · 全部 ≥2 选项 ✓' : ' · 低选项数: ' + lowOpts));

// === 检查 JSON 导入导出 ===
console.log('\n=== JSON 导入导出系统 ===');
// 搜索 main.js 或 editor_system.js 中的导入导出函数
const mainJs = fs.readFileSync('js/main.js', 'utf8');
const editorJs = fs.readFileSync('js/editor_system.js', 'utf8');
const allJs = mainJs + '\n' + editorJs;

const exportFns = [];
const importFns = [];
for (const pat of [
  { name: 'exportData / 导出', re: /export.*JSON|导出.*JSON|downloadJSON|exportJSON|JSON\.stringify.*download/i },
  { name: 'importData / 导入', re: /import.*JSON|导入.*JSON|FileReader|readAsText|JSON\.parse.*file/i },
  { name: 'saveData / 存档', re: /saveData|localStorage\.setItem/ },
  { name: 'loadData / 载入', re: /loadData|localStorage\.getItem/ },
]) {
  const found = pat.re.test(allJs);
  console.log('  ' + (found ? '✓' : '✗') + ' ' + pat.name);
  if (pat.name.includes('export')) exportFns.push(found);
  if (pat.name.includes('import')) importFns.push(found);
}

// 检查具体的导出/导入函数
const exportMatch = allJs.match(/function\s+(export\w+|download\w+)/gi);
const importMatch = allJs.match(/function\s+(import\w+|loadFromFile\w*)/gi);
console.log('  导出函数: ' + (exportMatch ? exportMatch.join(', ') : '(未找到具名函数)'));
console.log('  导入函数: ' + (importMatch ? importMatch.join(', ') : '(未找到具名函数)'));

// 检查 data_manager.html
const dmHtml = fs.readFileSync('data_manager.html', 'utf8');
const dmExport = /export|导出|download/i.test(dmHtml);
const dmImport = /import|导入|FileReader|readAsText/i.test(dmHtml);
console.log('  data_manager.html: 导出=' + dmExport + ' 导入=' + dmImport);
