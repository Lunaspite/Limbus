/**
 * 导出只包含静态运行程序的本地目录，不修改源代码，不访问网络。
 * node tools/export-runtime.mjs
 * node tools/export-runtime.mjs --replace
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist', 'runtime');
const pages = ['index.html','editor.html','status_editor.html','data_manager.html','unit_editor.html','adventure.html','.nojekyll'];
// 图像和素材索引可能由 JS 动态选择，故运行版保留现有可用素材目录，不擅自裁剪角色素材。
const dirs = ['js','css','engine','assets','art','image'];
const excluded = new Set(['assets/ui-prototype.html','assets/official/.dbg.json','engine/README.md']);
for (const item of [...pages,...dirs]) {
    if (!fs.existsSync(path.join(root,item))) throw new Error('缺少运行文件：' + item);
}
if (fs.existsSync(out) && !process.argv.includes('--replace')) {
    console.error('dist/runtime 已存在。若确认它是旧的导出目录，请执行 npm run export:runtime -- --replace。');
    process.exit(1);
}
fs.mkdirSync(path.dirname(out), {recursive:true});
const tmp = fs.mkdtempSync(path.join(path.dirname(out),'runtime-export-'));
try {
    for(const item of [...pages,...dirs]) {
        const source = path.join(root,item);
        fs.cpSync(source,path.join(tmp,item),{
            recursive:true,
            filter(src) {
                const rel = path.relative(root,src).split(path.sep).join('/');
                return !excluded.has(rel) && !rel.endsWith('.bak') && !/\.bak-/.test(rel);
            }
        });
    }
    // 核查每个应用页面的本地入口资源，兼容 query/hash 缓存版本号。
    let checked = 0;
    for(const page of [...pages.filter(x=>x.endsWith('.html')),'engine/index.html','engine/compat.html']) {
        const html = fs.readFileSync(path.join(tmp,page),'utf8');
        for(const m of html.matchAll(/<(?:script|link|a)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/gi)){
            const ref=m[1].split(/[?#]/)[0];
            if(!ref || /^(?:[a-z]+:|\/\/)/i.test(ref)) continue;
            const target=path.resolve(tmp,path.dirname(page),decodeURIComponent(ref));
            if(!target.startsWith(tmp+path.sep) || !fs.existsSync(target)) throw new Error(page+' 引用缺失：'+ref);
            checked++;
        }
    }
    fs.writeFileSync(path.join(tmp,'运行说明.txt'),'请打开 index.html。建议使用本地静态 HTTP 服务：在此目录运行 python -m http.server 8000，然后访问 http://localhost:8000/ 。\n规则配置、旧版编辑器及高级规则工作台均保留。\n');
    if(fs.existsSync(out)) fs.rmSync(out,{recursive:true,force:true});
    fs.chmodSync(tmp,0o755);
    fs.renameSync(tmp,out);
    console.log('运行版已生成：'+out+'；已核查 '+checked+' 条本地入口链接。');
} catch(err) {
    fs.rmSync(tmp,{recursive:true,force:true});
    throw err;
}
