/**
 * probe-happy-dom.mjs —— 先验证 happy-dom 的层叠/特异性是否可信，再决定能不能拿它当"视觉零变化"的裁判。
 * 只读，不改项目文件。
 */
import path from 'node:path';
import url from 'node:url';
import { pathToFileURL } from 'node:url';

const HERE = path.dirname(url.fileURLToPath(import.meta.url));
const mod = pathToFileURL(path.join(HERE, 'domenv', 'node_modules', 'happy-dom', 'lib', 'index.js')).href;
const { Window } = await import(mod);

let pass = 0, fail = 0;
const check = (name, got, want) => {
  const ok = String(got) === String(want);
  ok ? pass++ : fail++;
  console.log(`${ok ? '✅' : '❌'} ${name}  got=${JSON.stringify(got)} want=${JSON.stringify(want)}`);
};

const w = new Window({ url: 'http://127.0.0.1/' });
w.document.write(`<!DOCTYPE html><html><head><style>
  .a { color: red; font-size: 10px; }
  .b { color: blue; }
  .wrap .a { line-height: 2; }
  #x  { font-size: 30px; }
  .imp { color: green !important; }
</style></head><body>
  <div class="wrap"><div class="a b" id="x">t1</div></div>
  <div class="a" id="y" style="color: purple; font-size: 12px;">t2</div>
  <div class="a imp" id="z" style="color: purple;">t3</div>
</body></html>`);
w.happyDOM?.waitUntilComplete?.();

const cs = (id) => w.getComputedStyle(w.document.getElementById(id));

// 1. 同特异性 → 后者胜（.b 在 .a 之后）
check('同特异性按顺序：.a vs .b → blue', cs('x').color, 'blue');
// 2. 后代选择器（.wrap .a）正常生效
check('后代选择器 .wrap .a → line-height 2', cs('x').lineHeight, '2');
// 3. #id 压过 class（.wrap .a 的特异性低于 #x，不该影响 font-size）
check('#id → 30px（不被更高层后代选择器干扰）', cs('x').fontSize, '30px');
// 4. 内联 style 压过 class
check('内联 style 压过 class → purple', cs('y').color, 'purple');
check('内联 style 压过 class(font-size) → 12px', cs('y').fontSize, '12px');
// 5. 作者 !important 压过内联
check('作者 !important 压过内联 → green', cs('z').color, 'green');

console.log(`\n${fail ? '❌' : '✅'} happy-dom 层叠探针 ${pass} passed / ${fail} failed`);
process.exit(fail ? 1 : 0);
