/* =========================================================
   个人站点首页生成器
   改 apps.json → node build.mjs → 自动生成 index.html
   ========================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'apps.json'), 'utf8'));
const esc = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const cards = cfg.apps.map((a) => {
  const tags = (a.tags || []).map((t) => `<span>${esc(t)}</span>`).join('');
  return `<a class="app" href="${esc(a.path)}" style="--c:${esc(a.color || '#a5382a')}">
      <div class="top"><span class="ico">${a.icon || '📄'}</span><span class="arrow">↗</span></div>
      <h2>${esc(a.title)}</h2>
      <p class="desc">${esc(a.desc)}</p>
      <div class="tags">${tags}</div>
    </a>`;
}).join('\n    ');

const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(cfg.site.name)}</title>
<meta name="description" content="${esc(cfg.site.tagline)}">
<meta name="theme-color" content="#a5382a">
<link rel="icon" type="image/svg+xml" href="favicon.svg">
<style>
:root{
  --bg:#e9e1d1;--paper:#fbf7ec;--ink:#1f1a14;--ink2:#6a6052;--ink3:#948875;
  --line:rgba(140,110,70,.28);--red:#a5382a;--gold:#a97b21;
  --serif:"Songti SC","STSong","Noto Serif SC","Source Han Serif SC",Georgia,serif;
  --sans:-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;
}
*{box-sizing:border-box}
html,body{margin:0;min-height:100%}
body{
  font-family:var(--sans);color:var(--ink);
  background:
    radial-gradient(1200px 700px at 10% -10%,#f7f0e1 0,transparent 60%),
    radial-gradient(900px 600px at 100% 0%,#efe4cf 0,transparent 55%),
    radial-gradient(1000px 800px at 50% 120%,#ded2bb 0,transparent 60%),
    var(--bg);
  padding:0 clamp(16px,4vw,32px);-webkit-font-smoothing:antialiased;
}
.grain{
  position:fixed;inset:0;pointer-events:none;z-index:0;opacity:.5;
  background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='3' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='.22'/></svg>");
  mix-blend-mode:multiply;
}
.wrap{max-width:1040px;margin:0 auto;position:relative;z-index:1}
header{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:38px 0 22px;border-bottom:1px solid var(--line)}
.brand{display:flex;align-items:center;gap:14px;min-width:0}
.mark{
  width:46px;height:46px;flex:0 0 auto;border-radius:5px;background:var(--red);color:#fbf3e4;
  display:flex;align-items:center;justify-content:center;font-family:var(--serif);font-size:26px;
  box-shadow:0 8px 18px -10px rgba(120,40,20,.7);transform:rotate(-2deg);
}
h1{font-family:var(--serif);font-size:28px;margin:0;letter-spacing:.14em;font-weight:700}
.brand p{margin:4px 0 0;font-size:11.5px;color:var(--ink3);letter-spacing:.08em}
.gh{
  flex:0 0 auto;text-decoration:none;color:var(--ink2);font-size:12px;
  border:1px solid var(--line);padding:6px 12px;border-radius:99px;background:rgba(255,253,246,.6);
  transition:.2s;white-space:nowrap;
}
.gh:hover{color:var(--ink);background:#fffdf6;border-color:var(--ink3)}
.lead{display:flex;align-items:baseline;gap:10px;margin:26px 0 16px;font-size:12px;color:var(--ink3);letter-spacing:.12em}
.lead::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--line),transparent)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:16px}
.app{
  position:relative;display:flex;flex-direction:column;min-height:196px;
  text-decoration:none;color:inherit;background:var(--paper);
  border:1px solid var(--line);border-radius:5px;padding:20px 22px 18px;
  box-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 14px 32px -22px rgba(60,42,20,.55);
  transition:transform .22s cubic-bezier(.2,.8,.2,1),box-shadow .22s,border-color .22s;
  overflow:hidden;
}
.app::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--c);opacity:.9}
.app::after{
  content:"";position:absolute;inset:0;pointer-events:none;opacity:.5;
  background-image:linear-gradient(90deg,rgba(160,120,60,.05) 1px,transparent 1px),linear-gradient(rgba(160,120,60,.04) 1px,transparent 1px);
  background-size:100% 28px,28px 100%;
}
.app:hover{transform:translateY(-4px);border-color:rgba(140,110,70,.5);box-shadow:0 1px 0 rgba(255,255,255,.7) inset,0 24px 40px -24px rgba(60,42,20,.6)}
.app:focus-visible{outline:2px solid var(--c);outline-offset:3px}
.top{display:flex;align-items:center;justify-content:space-between}
.ico{font-size:30px;line-height:1;filter:saturate(.95)}
.arrow{font-family:var(--serif);font-size:18px;color:var(--ink3);transition:.2s}
.app:hover .arrow{color:var(--c);transform:translate(2px,-2px)}
h2{font-family:var(--serif);font-size:20px;margin:16px 0 8px;letter-spacing:.06em;font-weight:700;position:relative;z-index:1}
.desc{margin:0;font-size:13px;line-height:1.8;color:var(--ink2);position:relative;z-index:1}
.tags{display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;padding-top:14px;position:relative;z-index:1}
.tags span{font-size:10px;color:var(--ink2);border:1px solid rgba(140,110,70,.28);border-radius:99px;padding:2px 8px;background:rgba(255,255,255,.4);letter-spacing:.04em}
footer{margin:34px 0 44px;padding-top:16px;border-top:1px solid var(--line);display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:11px;color:var(--ink3);letter-spacing:.06em}
footer a{color:inherit}
@media (max-width:640px){
  header{padding:24px 0 16px}
  .mark{width:38px;height:38px;font-size:22px}
  h1{font-size:22px;letter-spacing:.1em}
  .brand p{font-size:10.5px}
  .gh{padding:5px 9px;font-size:11px}
  .grid{grid-template-columns:1fr;gap:12px}
  .app{min-height:0;padding:18px 18px 16px}
  h2{font-size:19px;margin-top:12px}
}
@media (prefers-reduced-motion:reduce){.app{transition:none}}
</style>
</head>
<body>
<div class="grain" aria-hidden="true"></div>
<div class="wrap">
  <header>
    <div class="brand">
      <div class="mark">轩</div>
      <div>
        <h1>${esc(cfg.site.name)}</h1>
        <p>${esc(cfg.site.tagline)}</p>
      </div>
    </div>
    <a class="gh" href="${esc(cfg.site.github)}" target="_blank" rel="noopener">GitHub ↗</a>
  </header>

  <div class="lead">${cfg.apps.length} 个小工具</div>

  <main class="grid">
    ${cards}
  </main>

  <footer>
    <span>持续添加中 · 每个工具一个子目录</span>
    <span>源码：<a href="${esc(cfg.site.github)}" target="_blank" rel="noopener">github.com/xuanxuan2333</a></span>
  </footer>
</div>
</body>
</html>
`;

fs.writeFileSync(path.join(ROOT, 'index.html'), html, 'utf8');
console.log(`已生成 index.html（${cfg.apps.length} 个工具）`);
