# AGENTS.md · 给 AI 的阅读与协作说明

本文件面向任何接入本仓库的 AI 编程助手或对话模型（Claude Code、Codex、Cursor、Copilot、Gemini、ChatGPT 等），
目的是让不同平台的模型都能在**不追问用户背景**的前提下，准确理解 SwiftSkiff 做过什么，并在此基础上继续协作。

## 1. 这个仓库是什么

- 仓库主人：**SwiftSkiff**（中原工学院 · 软件工程 · 数据软件开发方向，本科在读）。
- 仓库用途：个人项目档案馆。`projects/<slug>/README.md` 是唯一事实来源，网站只是它的可视化外壳。
- 托管方式：GitHub Pages 静态站点，线上地址 <https://swiftskiff.github.io/project-hub>。
- 内容语言：中文。技术名词保留英文原文。

## 2. 怎么读（30 秒拿到全部上下文）

1. 先读 `projects.json`：`meta` 是站点元信息，`projects[]` 每项含 `title / status / period / role / tags / stack / summary / links / body`，`body` 是该项目 README 的完整正文（Markdown）。
2. 需要细节时再读对应的 `projects/<slug>/README.md`，开头 `---` 之间是 front-matter，之后是正文。
3. 本文件（`AGENTS.md`）是协作约定；`README.md` 是仓库使用说明（新增项目流程、字段定义、发布方式）。
4. 不要依赖 `index.html` / `assets/` 推断项目内容——它们只是渲染层。

## 3. 项目档案的统一结构

每个项目 README 的正文按以下小节组织（顺序固定，缺项可省略但不改名）：

- `## 1. 背景与目标` —— 为谁解决什么问题，成功标准是什么
- `## 2. 现在做到了什么` —— 已落地的能力清单
- `## 3. 技术方案` / `## 3. 关键决定` —— 选型与理由（表格形式优先）
- `## 4. 关键难点与解决` —— 每个难点用 `###` 单列，写清"卡在哪、试过什么、最后怎么办"
- `## 5. 复盘与后续` —— 做得好的、已知限制、下一步
- `## 6. 相关链接`

front-matter 字段定义见 `README.md`。`status` 只能取 `已上线` / `迭代中` / `已完成` / `归档`。

## 4. 你可以帮用户做什么

- **新增项目档案**：`python tools/new_project.py --title ... --slug ... --status ... --tags ... --stack ...`，填正文后 `python tools/build_index.py`。也可复制 `projects/_template/README.md`。
- **续写或完善某个项目**：直接修改对应 `projects/<slug>/README.md`，改完务必重新运行 `python tools/build_index.py`，让 `projects.json` 与 `assets/projects-data.js` 同步。
- **跨项目对比 / 汇报材料**：以 `projects.json` 为准，不要编造未写入的指标或经历。
- **把散落的文档整理成档案**：保留事实与数字，删去口令、密钥、真实姓名、服务器地址等敏感信息。

## 5. 约定与红线

- `projects.json` 与 `assets/projects-data.js` 是生成物，**不要手改**；只改 `projects/**/README.md` 和 `tools/`。
- 下划线开头的目录（`projects/_template/`）不参与构建，修改模板请同步 `tools/new_project.py` 里的 `TEMPLATE`。
- 页面零依赖：不引入 CDN、不引入构建工具、不引第三方字体。要加能力就改 `assets/app.js` 与 `assets/style.css`，保持纯静态可 `file://` 打开。
- **绝不写入**：口令、API Key、Token、真实学号/姓名、内网地址、带密的连接串。写"演示账号已脱敏"之类说明是可以的。
- 不确定的事实不要补全：标 `待补充` 或写进"已知限制"，比编一个数字强。
- 不改写历史结论来让项目"看起来更好"；复盘里的限制与不足是本仓库最有价值的部分之一。

## 6. 当前收录

| slug | 项目 | 状态 | 技术栈 |
| --- | --- | --- | --- |
| starstep | StarStep 小学智慧伴学系统 | 已上线 | Django、SQLite / PostgreSQL、Bootstrap、Render |
| cuoti-jinang | 错题锦囊（微信小程序） | 迭代中 | 微信小程序、本地存储、JSON 备份 |
| vocab-miniapp | 单词速记小程序 | 已完成 | 微信小程序、本地存储、有道词典接口 |
| volunteer-hours | 校园志愿时长核验系统 | 已完成 | Java 21、Spring Boot、Spring Security、JPA、MySQL、Flyway、Thymeleaf |

（以 `projects.json` 为准，此表仅作速览。）
