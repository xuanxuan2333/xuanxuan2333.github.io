/* =========================================================
   构建：合并卡片 → 生成 app/data/cards.js
               → 生成 卡片全集.md
               → 生成 anki-import.txt
   用法：node build.mjs
   ========================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const BUILD = path.join(ROOT, 'build');
const APP_DATA = path.join(ROOT, 'app', 'data');

const MOD_ORDER = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];
const MOD_NAME = {
  A: 'Agent 心法', B: '模型内功', C: '提示词工程', D: '工具与协议', E: 'RAG 检索',
  F: 'Java 落地', G: '生产与评测', H: '后端功力', I: '场景与话术', J: '寓言馆'
};
const REQ = ['id', 'mod', 't', 'lead', 'mnemonic', 'body', 'qa', 'trap', 'gold', 'src'];

/* ---------- 读取 ---------- */
let cards = [];

// A 模块写在 a.js 里（带注释，方便手改）
const aPath = path.join(APP_DATA, 'a.js');
if (fs.existsSync(aPath)) {
  const box = { cards: [] };
  new Function('DECK', fs.readFileSync(aPath, 'utf8'))(box);
  cards.push(...box.cards);
  console.log(`  A 模块（a.js）      ${String(box.cards.length).padStart(3)} 张`);
}

// 其余模块是纯 JSON
if (fs.existsSync(BUILD)) {
  const files = fs.readdirSync(BUILD).filter(f => /^cards-[A-Z]\.json$/.test(f)).sort();
  for (const f of files) {
    try {
      const arr = JSON.parse(fs.readFileSync(path.join(BUILD, f), 'utf8'));
      if (!Array.isArray(arr)) throw new Error('不是数组');
      cards.push(...arr);
      console.log(`  ${f.padEnd(18)} ${String(arr.length).padStart(3)} 张`);
    } catch (e) {
      console.error(`✗ ${f} 解析失败：${e.message}`);
      process.exitCode = 1;
    }
  }
}

/* ---------- 校验 ---------- */
const seen = new Set();
const titles = new Map();
let bad = 0;
cards = cards.filter(c => {
  const miss = REQ.filter(k => !(k in c));
  if (miss.length) { console.error(`✗ ${c.id || '?'} 缺字段：${miss.join(',')}`); bad++; return false; }
  if (seen.has(c.id)) { console.error(`✗ 重复 id：${c.id}`); bad++; return false; }
  if (!Array.isArray(c.mnemonic.points) || c.mnemonic.points.length < 2) {
    console.error(`✗ ${c.id} 口诀要点少于 2 条`); bad++;
  }
  if (!Array.isArray(c.body) || !c.body.length) { console.error(`✗ ${c.id} 没有详解`); bad++; }
  if (titles.has(c.t)) console.warn(`⚠ 标题重复：${c.id} 与 ${titles.get(c.t)} → ${c.t}`);
  titles.set(c.t, c.id);
  seen.add(c.id);
  return true;
});

/* ---------- 排序 ---------- */
cards.sort((a, b) => {
  const ma = MOD_ORDER.indexOf(a.mod), mb = MOD_ORDER.indexOf(b.mod);
  if (ma !== mb) return ma - mb;
  return a.id.localeCompare(b.id, 'zh', { numeric: true });
});

/* ---------- 输出 cards.js ---------- */
fs.mkdirSync(APP_DATA, { recursive: true });
const js = `/* 自动生成，请勿手改。修改内容请改 a.js 或 build/cards-*.json 后重新运行 node build.mjs */\n` +
  `window.DECK.cards = ${JSON.stringify(cards, null, 2)};\n`;
fs.writeFileSync(path.join(APP_DATA, 'cards.js'), js, 'utf8');

/* ---------- 输出 Markdown ---------- */
const byMod = {};
cards.forEach(c => { (byMod[c.mod] = byMod[c.mod] || []).push(c); });

let md = `# 面试卡片全集\n\n`;
md += `> 共 ${cards.length} 张 · 建议每天 3 张，10–20 分钟 · 生成于 ${new Date().toLocaleString('zh-CN')}\n\n`;
md += `> 用法：先只看题目自己复述，再对照口诀；答不出的看「坑」和「追问」。\n\n`;

for (const m of MOD_ORDER) {
  if (!byMod[m]) continue;
  md += `\n---\n\n## ${m} · ${MOD_NAME[m]}\n\n`;
  for (const c of byMod[m]) {
    md += `### ${c.id} ${c.t}\n\n`;
    if (c.lead) md += `*${c.lead}*\n\n`;
    if (c.fable && c.fable.text) {
      md += `> **寓言 · ${c.fable.title}**\n>\n`;
      md += c.fable.text.split('\n').map(l => '> ' + l).join('\n') + '\n>\n';
      if (c.fable.moral) md += `> *${c.fable.moral}*\n\n`;
    }
    md += `**口诀：${c.mnemonic.line}**`;
    if (c.mnemonic.sub) md += ` —— ${c.mnemonic.sub}`;
    md += `\n\n`;
    for (const p of c.mnemonic.points) md += `- **${p.k}**：${p.v}\n`;
    md += `\n`;
    for (const para of c.body) md += `${para}\n\n`;
    if (c.qa && c.qa.length) {
      md += `**追问**\n\n`;
      for (const q of c.qa) md += `- Q：${q.q}\n  A：${q.a}\n`;
      md += `\n`;
    }
    md += `> ⚠️ **坑**：${c.trap}\n\n`;
    md += `> 💬 **金句**：${c.gold}\n\n`;
    md += `<sub>来源：${c.src || '—'}</sub>\n\n`;
  }
}
fs.writeFileSync(path.join(ROOT, '卡片全集.md'), md, 'utf8');

/* ---------- 输出 Anki ---------- */
const clean = s => String(s || '').replace(/\t/g, ' ').replace(/\r?\n/g, '<br>');
const lines = cards.map(c => {
  const front = `${c.id} · ${c.t}`;
  const back = [
    `<b>口诀：${c.mnemonic.line}</b>`,
    c.mnemonic.points.map(p => `· <b>${p.k}</b>：${p.v}`).join('<br>'),
    '<br>' + c.body.join('<br><br>'),
    `<br>⚠️ 坑：${c.trap}`,
    `<br>💬 「${c.gold}」`
  ].join('<br>');
  return [clean(front), clean(back), `AI-Agent::${c.mod}`].join('\t');
});
fs.writeFileSync(path.join(ROOT, 'anki-import.txt'),
  '#separator:tab\n#html:true\n#tags column:3\n' + lines.join('\n') + '\n', 'utf8');

/* ---------- 单文件版 ---------- */
try {
  const read = (p) => fs.readFileSync(p, 'utf8');
  let html = read(path.join(ROOT, 'app', 'index.html'));
  const css = read(path.join(ROOT, 'app', 'style.css'));
  const deckJs = read(path.join(ROOT, 'app', 'data', 'deck.js'));
  const cardsJs = read(path.join(ROOT, 'app', 'data', 'cards.js'));
  const appJs = read(path.join(ROOT, 'app', 'app.js'));
  const safe = (t) => t.replace(/<\/script/gi, '<\\/script');

  html = html.replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + css + '\n</style>');
  html = html.replace(
    /<script src="data\/deck\.js"><\/script>\s*<script src="data\/cards\.js"><\/script>\s*<script src="app\.js"><\/script>/,
    () => '<script>\n' + safe(deckJs) + '\n</script>\n<script>\n' + safe(cardsJs) + '\n</script>\n<script>\n' + safe(appJs) + '\n</script>'
  );
  if (html.includes('href="style.css"') || html.includes('src="app.js"')) {
    console.warn('⚠ 单文件内联可能不完整，请检查 index.html 的引用标签');
  }
  fs.writeFileSync(path.join(ROOT, '面试卡片.html'), html, 'utf8');
  console.log('已生成：面试卡片.html（单文件版）');

  // GitHub Pages 版：index.html + 添加到主屏幕所需文件
  const pwaTags = `
  <!-- GitHub Pages / 手机主屏幕 -->
  <link rel="manifest" href="manifest.webmanifest">
  <link rel="apple-touch-icon" href="apple-touch-icon.png">
  <link rel="icon" type="image/png" href="favicon.png">
  <meta name="theme-color" content="#a5382a">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="面试卡片">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <meta name="description" content="Java 后端转 AI Agent 面试卡片：每天 3 张，随机抽卡、口诀记忆、打怪升级。">
`;
  fs.writeFileSync(path.join(ROOT, 'index.html'), html.replace('</head>', pwaTags + '</head>'), 'utf8');
  fs.writeFileSync(path.join(ROOT, 'manifest.webmanifest'), JSON.stringify({
    name: '面试卡片 · Java 转 AI Agent',
    short_name: '面试卡片',
    description: '每天 3 张，随机抽卡、口诀记忆、打怪升级',
    start_url: './',
    scope: './',
    display: 'standalone',
    background_color: '#e9e1d1',
    theme_color: '#a5382a',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }
    ]
  }, null, 2) + '\n', 'utf8');
  fs.writeFileSync(path.join(ROOT, '.nojekyll'), '', 'utf8');
  console.log('已生成：index.html（Pages 版）、manifest.webmanifest、.nojekyll');
} catch (e) {
  console.error('单文件生成失败：', e.message);
}

/* ---------- 汇总 ---------- */
console.log('\n模块统计：');
for (const m of MOD_ORDER) {
  if (!byMod[m]) continue;
  console.log(`  ${m} ${MOD_NAME[m].padEnd(10)} ${String(byMod[m].length).padStart(3)} 张`);
}
console.log(`\n总计 ${cards.length} 张${bad ? `，${bad} 处问题` : '，校验通过'}`);
console.log('已生成：app/data/cards.js / 卡片全集.md / anki-import.txt');
