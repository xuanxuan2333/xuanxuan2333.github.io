# xuanxuan2333.github.io

个人静态站点总入口。**所有本地小网页都放这一个仓库**，每个工具一个子目录，不再为每个页面单独建库。

- 首页：https://xuanxuan2333.github.io/

<img src="qr.png" alt="扫码打开小站" width="180">

（手机扫这个码，或在浏览器打开上面的网址）
- 面试卡片：https://xuanxuan2333.github.io/interview-cards/
- AI 放映厅：https://xuanxuan2333.github.io/ai-theater/
- 出门计划 DayFlow：https://xuanxuan2333.github.io/timemanager/
- 代码练功房：https://xuanxuan2333.github.io/leetcode/
- 谱上节奏：https://xuanxuan2333.github.io/staffbeat/

> 手机打开首页，用浏览器菜单「添加到主屏幕」，就能当 App 用。
> 每个子目录都保留了自己独立的 manifest / 图标，可以单独添加到主屏幕。

## 目录

```
xuanxuan2333.github.io/
├── index.html            ← 首页（由 build.mjs 生成，别手改）
├── apps.json             ← 工具清单，加新页面改这里
├── build.mjs             ← 生成首页
├── favicon.svg
├── interview-cards/      ← 面试卡片（完整源码，可重新 build）
├── ai-theater/           ← AI 放映厅
├── timemanager/          ← 出门计划 DayFlow
├── leetcode/             ← 代码练功房（单文件）
└── staffbeat/            ← 谱上节奏（单文件）
```

## 新增一个网页

1. 新建子目录，比如 `my-tool/`，入口文件必须是 `index.html`
2. 在 `apps.json` 的 `apps` 数组里加一条：

```json
{
  "id": "my-tool",
  "title": "我的新工具",
  "desc": "一句话说明它是什么。",
  "icon": "🧰",
  "color": "#a5382a",
  "tags": ["工具"],
  "path": "my-tool/"
}
```

3. 生成首页并发布：

```bash
node build.mjs
git add -A
git commit -m "add my-tool"
git push
```

一两分钟后，首页就会出现新卡片。

## 三条硬规则

1. **资源一律用相对路径**：`./style.css`、`icons/a.png`，不要写 `/style.css`——放到子目录会 404
2. **不要用 `fetch` 读同目录的 JSON**（双击打开会被 CORS 拦），数据用 `<script src="data.js">` 引入
3. **页面要能离线打开**：不依赖后端接口，纯静态

## 面试卡片怎么更新

```bash
cd interview-cards
node build.mjs          # 重新生成 index.html / 面试卡片.html / 卡片全集.md / anki-import.txt
cd ..
git add -A && git commit -m "update cards" && git push
```

卡片内容源：`interview-cards/build/cards-*.json`（B–J 模块）和 `interview-cards/app/data/a.js`（A 模块）。

## 关于旧仓库

以前的两个独立站点仓库（`ai-theater`、`dayflow-pwa`）仍然保留，旧链接也还能用；
但**以后以本仓库为准**，改完推这里。确认不需要后可以把它们归档（Archive）。

## 关于本地进度

面试卡片的经验/连击、DayFlow 的日程都保存在**各自设备的浏览器**里（localStorage），
不随仓库同步。换设备用页面里的「导出 / 导入」迁移。
