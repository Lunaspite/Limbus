/**
 * Strict input audit (AGENTS.md). Report only; legacy names and placeholders require
 * manual review. Static inspection cannot prove that a display name is logic-free.
 * Nonzero exit means open input forms still exist, not a failed battle simulation.
 */
import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const files = [
  ...fs.readdirSync(root).filter(f => f.endsWith('.html')),
  ...fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f),
];
const findings = [];
for (const file of files) {
  const src = fs.readFileSync(path.join(root, file), 'utf8');
  for (const match of src.matchAll(/<(input|textarea)\b([^>]{0,2000})>/gi)) {
    const a = match[2], tag = match[1].toLowerCase();
    const type = a.match(/\btype\s*=\s*["']([a-z-]+)["']/i)?.[1]?.toLowerCase() || 'text';
    if (/\breadonly\b|\bdisabled\s*=\s*["']disabled["']/i.test(a)) continue;
    if (tag === 'input' && ['number','file','hidden','button','submit','reset','image'].includes(type)) continue;
    let kind = tag === 'textarea' ? '开放文本' : type;
    if (/\blist\s*=/.test(a)) kind = '可输入 datalist';
    else if (/update(?:UnitKV|SkillKV|PassiveKV|PanicField|CurrentStatus)\(['"]name['"]/.test(a)) kind = '名称需核验逻辑独立性';
    findings.push({file, line:src.slice(0,match.index).split('\n').length,kind});
  }
}
for(const x of findings) console.log(x.file+':'+x.line+' '+x.kind);
console.log('静态扫描候选共 '+findings.length+' 处；需核验动态控件及名称依赖。');
process.exitCode= Number(findings.length > 0);
