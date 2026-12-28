// P2-④c 撤回上一步的 113 处前置逗号, 再用「剥掉行尾注释后再判逗号」的规则重做
import fs from 'node:fs';
const p = 'js/constants.js';
let lines = fs.readFileSync(p, 'utf8').split('\n');

// ① 撤回: 行首逗号 + 空白 + dims/decay/settle/primary:
let reverted = 0;
for (let i = 0; i < lines.length; i++) {
  if (/^,\s*(dims|decay|settle|primary):/.test(lines[i])) { lines[i] = lines[i].replace(/^,/, ''); reverted++; }
}
console.log('撤回:', reverted);

// ② 重做: 剥掉行尾 // 注释后再判断上一行是否以 , { ( 结尾
function codePart(line) {
  // 找不在引号内的 // (本文件无 http:// 字面量于这些行, 简单处理: 取最后出现的 " //" 或行首 //)
  let cut = -1;
  for (let k = line.indexOf('//'); k !== -1; k = line.indexOf('//', k + 1)) {
    const before = line[k - 1];
    if (k === 0 || before === ' ' || before === '\t') { cut = k; break; }   // 粗略: 前一个字符是空白视为注释
  }
  return cut === -1 ? line : line.slice(0, cut);
}
let fixed = 0;
for (let i = 1; i < lines.length; i++) {
  const t = lines[i].trim();
  if (!/^(dims|decay|settle|primary):/.test(t)) continue;
  const prevCode = codePart(lines[i - 1]).trimEnd();
  if (!prevCode) continue;
  if (/[,{(]$/.test(prevCode) || prevCode.endsWith(',')) continue;
  lines[i] = ',' + lines[i];
  fixed++;
}
fs.writeFileSync(p, lines.join('\n'));
console.log('补前置逗号:', fixed);
