# Project Hub · SwiftSkiff 的项目档案馆

一个托管在 GitHub Pages 上的个人项目档案站。每个项目是一份 Markdown 文件，放在 `projects/<slug>/README.md`。
同一个仓库同时服务三类读者：

| 读者 | 入口 | 得到什么 |
| --- | --- | --- |
| 人（浏览器） | <https://swiftskiff.github.io/project-hub> | 可筛选、可搜索、可点开看详情的项目墙 |
| 任意 AI 平台 | `projects.json` / `AGENTS.md` | 无需登录、纯文本的完整上下文 |
| 未来的自己 | `projects/<slug>/README.md` | 带结构化字段的项目复盘，可直接 diff 和复用 |

## 为什么这样设计

换一个 AI 平台（Claude、ChatGPT、Cursor、Codex、Gemini…）时，不需要重新"喂"一遍背景。只要把仓库地址或下面三个地址交给它：

```
https://raw.githubusercontent.com/SwiftSkiff/project-hub/main/projects.json
https://raw.githubusercontent.com/SwiftSkiff/project-hub/main/AGENTS.md
https://raw.githubusercontent.com/SwiftSkiff/project-hub/main/README.md
```

AI 读到的不是网页截图，而是结构化的纯文本：

- **front-matter**：项目名、状态、周期、角色、标签、技术栈、链接、摘要——机器可直接解析；
- **正文**：背景、已做到什么、技术方案、关键难点与解决、复盘——人读得进去，AI 也拿得到细节；
- **`AGENTS.md`**：告诉 AI 这个仓库该怎么读、怎么继续协作、有哪些红线。

## 目录结构

```
project-hub/
├── index.html                # 单页展示界面（纯静态，无构建步骤）
├── assets/
│   ├── style.css             # 样式（浅色/深色自适应）
│   ├── app.js                # 渲染、筛选、搜索、详情抽屉、Markdown 渲染
│   └── projects-data.js      # 自动生成，供页面直接加载
├── projects.json             # 自动生成，全部项目索引（含正文，给 AI / 工具用）
├── projects/
│   ├── _template/README.md   # 新项目模板（下划线开头，构建时跳过）
│   ├── starstep/README.md
│   ├── cuoti-jinang/README.md
│   ├── vocab-miniapp/README.md
│   └── volunteer-hours/README.md
├── tools/
│   ├── build_index.py        # 扫描 projects/ → projects.json + assets/projects-data.js
│   └── new_project.py        # 一条命令生成新项目骨架
├── AGENTS.md                 # 给 AI 的阅读与协作说明
├── README.md
└── .nojekyll                 # 关闭 GitHub Pages 的 Jekyll 处理，原样发布静态文件
```

## 新增一个项目（三步）

```bash
# 1. 生成骨架（在仓库根目录执行）
python tools/new_project.py --title "项目名" --slug my-project --status 迭代中 \
    --tags "Web,Python" --stack "Django,SQLite" --period "2027.01 – 至今"

# 2. 填写 projects/my-project/README.md 的正文，然后重建索引
python tools/build_index.py

# 3. 提交并推送，Pages 自动更新
git add . && git commit -m "add: my-project" && git push
```

也可以直接复制 `projects/_template/README.md` 到新目录再改。`order` 越小越靠前，`featured: true` 会占满整行。

## 本地预览

页面不依赖任何构建工具或外部 CDN，双击 `index.html` 就能看（数据通过 `assets/projects-data.js` 注入，`file://` 下也能工作）。想更接近线上环境：

```bash
python -m http.server 8000
# 打开 http://localhost:8000
```

改完项目后记得先跑 `python tools/build_index.py`，否则页面读到的还是旧索引。

## front-matter 字段说明

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `title` | 是 | 项目名称 |
| `subtitle` | 否 | 一句话定位，显示在标题下方 |
| `slug` | 是 | 与目录名一致，用于详情链接 `#p/<slug>` 与原始地址 |
| `status` | 是 | `已上线` / `迭代中` / `已完成` / `归档` |
| `year` / `period` | 否 | 年份与起止时间，如 `2026.09 – 2026.12` |
| `role` | 否 | 承担的角色 |
| `featured` | 否 | `true` 时在列表里占满整行 |
| `order` | 否 | 排序权重，越小越靠前 |
| `tags` | 否 | 展示与筛选用的标签，`[a, b]` 或块列表 |
| `stack` | 否 | 技术栈，参与搜索与统计 |
| `summary` | 是 | 两三句话的摘要，卡片上显示 |
| `links` | 否 | 列表，每项 `label` + `url` |
| `updated` | 否 | 最近更新日期，用于统计与排序参考 |

## 托管与发布

- 仓库 **Public**，GitHub Pages 从 `main` 分支根目录发布（Settings → Pages → Deploy from a branch → `main` / `(root)`）。
- 仓库根目录的 `.nojekyll` 让 Pages 跳过 Jekyll 处理，`_template` 这类下划线开头的目录也能原样保留。
- 索引由本地命令生成后一并提交，线上不需要任何 CI 或服务端。
- 如果改了仓库名或用户名，重新执行：`python tools/build_index.py --owner <用户名> --repo <仓库名>`，再推送。

## 写档案时的两条自律

1. **不写密钥**：口令、API Key、服务器地址、真实学生姓名一律不写进 Markdown。`build_index.py` 会对疑似口令赋值给出提示，但最终靠人把关。
2. **区分"做到了"和"想做"**：正文里用"已知限制""下一步"把没做到的部分说清楚，比只写亮点更有用——无论对人还是对 AI。
