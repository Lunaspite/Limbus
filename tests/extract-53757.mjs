// 从 53757 XML 提取 wikitext 并定位技能块
import fs from 'fs';
const xml = fs.readFileSync('tests/tmp-53757b.xml', 'utf8');
const m = xml.match(/<rev contentformat="text\/x-wiki" contentmodel="wikitext" xml:space="preserve">([\s\S]*?)<\/rev>/);
const txt = m ? m[1] : '';
console.log('wikitext 长度:', txt.length);
fs.writeFileSync('wiki-cache/53757-rodya-wikitext.txt', txt.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));

const raw = txt.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// 打印含目标技能名的行及其后 2 行
const lines = raw.split('\n');
for (let i = 0; i < lines.length; i++) {
  if (/以泪锋之剑|阿卡纳裂泪穿剑|褪色的信条|磨灭的自尊/.test(lines[i])) {
    console.log(`--- L${i} ---`);
    for (let j = Math.max(0, i - 1); j <= Math.min(lines.length - 1, i + 2); j++) {
      console.log(`  ${j}: ${lines[j].slice(0, 220)}`);
    }
  }
}
