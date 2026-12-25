# Lexrill

**[在线练习 · lexrill.pages.dev](https://lexrill.pages.dev/)**

中文界面的英语拼写、听读和键盘训练网站。支持跟打、默写、错词复习和短句练习。Vue 3、TypeScript、Pinia、Vite、原生 CSS。所有运行资源随静态站点分发，无需账号或应用服务器。

Lexrill 基于 [Qwerty Learner](https://github.com/RealKai42/qwerty-learner) 的学习流程开发。感谢 Kaiyi（RealKai42）和原项目贡献者。界面和 Vue 代码独立编写，采用自有标识，未打包原站代码、Logo、词库或录音。

[下载 v1.3.1 完整源码](https://github.com/Cimk3/Lexrill/archive/refs/tags/v1.3.1.zip) · [GPL-3.0](./LICENSE) · [版权与变更记录](./public/NOTICE.txt)

## 手机练习

手机端默认显示内置英文键盘，直接点按字母即可开始。按 ↑ 切换下一字母的大小写，按 `123` 输入数字和符号，再按 `#+=` 查看更多符号。短句保留空格和标点，句首需要大写时会预先打开大写键。

在右上角「设置 → 内置英文键盘」中关闭后，点按单词即可使用系统输入法。此选择只保存在当前浏览器，导入词库等表单始终使用系统键盘。

## 交互音效

在「设置 → 交互音效」中调节音量（默认 28%），分别开关或预听按键、错误和完成音。实际删除字符时的回弹声跟随按键音。仅完成整词或整句才响铃。朗读时自动降低音效音量，关闭音效不会影响英语朗读。浏览器不支持 Web Audio 或素材加载失败时可继续练习。

## 版本与许可

**2026-12-25 · v1.3.1 · Cimk3**

页脚新增 [Cimk3 个人官网](https://cimk3-me.a2034379061.workers.dev/#/) 入口。

**2026-12-25 · v1.3.0 · Cimk3**

在「设置 → 字体风格」中切换默认和衬线模式。衬线模式采用本地加载的 Source Serif 4，中文使用设备可用的宋体或衬线字体。默写保留固定字位，统计数字继续使用等宽字体。字体选择随学习设置保存在本机并纳入备份。

**2026-12-25 · v1.2.0 · Cimk3**

新增机械打字机音效和预听设置。切换释义改用 Ctrl+Shift+Y，词条菜单改用 Ctrl+Shift+X。

**2026-12-24 · v1.1.0 · Cimk3**

新增触屏专用键盘、手机横屏布局和输入方式开关。练习时可避开系统输入法的自动纠错和联想，保留外接键盘支持。

**2026-12-24 · v1.0.0 · Cimk3**  
重新设计练习界面和键盘操作，实现整词重打与退格纠错、默写、短句、跨练习错词复习、IndexedDB 断点恢复和备份。新增词库生成与校验、自动化测试、Windows 启动器和静态构建流程。

Lexrill 原创代码、标识及自编教材采用 GNU GPL 第 3 版（GPL-3.0-only），按原样提供，无担保。仓库保留[上游 GPL 全文](https://github.com/RealKai42/qwerty-learner/blob/master/LICENSE)。第三方材料分别保留原许可。

| 材料 | 来源与使用范围 |
| --- | --- |
| 词条、音标和释义 | [ECDICT](./public/data/SOURCES.md)，Copyright (c) 2025 Linwei，附 [MIT 原文](./public/data/ECDICT-LICENSE.txt)。汇编来源无法逐条追溯，详见来源说明。 |
| 音频 | 打字机音效取自 yottasounds 和 khwez 的 CC0 录音，详见[素材及剪辑清单](./public/sounds/CREDITS.txt)。Web Speech API 在访问时调用系统或浏览器语音，部分语音需要联网，使用受相应提供方条款约束。 |
| 界面图标 | Phosphor Icons Vue 2.2.1，MIT。站点标识为项目自制 SVG。 |
| 字体 | JetBrains Mono、Manrope 和 Source Serif 4，SIL OFL 1.1，随站点本地分发。 |

[图标、字体与运行依赖的完整声明](./public/notices.txt)由构建脚本按锁文件生成。发布时从对应标签执行 `npm ci` 和 `npm run build`，部署完整 `dist`。发布新版本前同步更新网页底部和 README 的版本链接，并公开对应标签、全部源文件、锁文件及构建脚本。

## 启动

Windows 下双击 `启动 Lexrill.cmd`。脚本会在必要时安装依赖和构建，优先打开 [127.0.0.1:4173](http://127.0.0.1:4173/)。重复双击会复用已运行的同一版本。首次启动服务的窗口请保持运行，结束时按 Ctrl+C。

若其他程序占用了 4173，脚本会自动选择备用端口并打开实际地址。不同端口的学习进度相互独立。要继续之前的练习，请使用原来的地址，或在原地址导出备份后到新地址恢复。

开发和测试使用 Node.js 22.12+ 或 24，当前工程在 Node.js 24 验证。首次安装依赖需联网。运行网站本身不需要 Python。

```powershell
npm.cmd ci
npm.cmd run dev
```

按终端打印的地址访问。要使用本地生产预览，运行以下命令。

```powershell
npm.cmd run build
npm.cmd run preview -- --host 127.0.0.1 --port 4173
```

请通过 HTTP 访问。直接双击 HTML 会影响浏览器模块和 JSON 词库加载。开发与预览端口不同，学习进度也相互独立。

## 开始练习

1. 顶栏选择词库和章节。每章 1 至 200 条，可选择顺序或章内随机。修改章大小或顺序后使用独立进度，原记录保留。
2. 用英文输入法直接键入。正确字符变粉，错误显示下划线和错键提示。默认整词重打，可在设置改为退格纠错。短句区分大小写，逐个检查空格和标点。
3. 章末可进入下一章、默写、重练本章错词或再练一次。点击“错词”进入长期复习。切换词库、模式后可返回原进度。
4. 点击底部时间或顶部统计图标查看学习记录。词库、设置、备份等面板支持键盘焦点和 Esc 关闭。右击当前词或按 Ctrl+Shift+X 打开词条菜单。

| 操作 | 快捷键 |
| --- | --- |
| 重听 | Enter |
| 隐藏或显示释义 | Ctrl+Shift+Y |
| 暂停或继续 | Esc |
| 退格 | Backspace |
| 移动焦点 | Tab |

点击单词可重新聚焦。组合输入期间不计分，粘贴不计入练习。朗读使用浏览器 Web Speech API，优先选用所选口音的系统英语语音，部分音色可能联网。无可用英语语音时会显示提示，默写自动保留中文线索。

## 统计和错词

- 标准化 WPM 用有效字符数除以 5，再除以有效分钟数。已完成题目的字符和当前正确前缀计入，重打不重复计数，短句包含空格和标点。练习满一秒后显示实时值。
- 首次按键正确率为每个位置第一次答对的次数除以已尝试位置数。重打不会改写首次结果。未产生统计时显示占位符。
- 练习时间从有效输入或主动继续开始，暂停、失焦、打开面板、后台和结算停表。悬停本章时间或打开学习记录可见累计时间。
- 本章错误随时可查。同一词在两次不同练习中答错才进入长期错词本。每题重打多次只算一次答错，连续两次复习没有出错后移出，历史保留。相同词条在不同考试库间共享错词记录，技术词单列。

## 导入、备份与恢复

通过“设置 → 导入词库”选择 UTF-8 CSV 或 JSON 数组。文件上限 10 MiB，每次最多 20,000 条。拼写或短句用 1 至 300 个可打印 ASCII 字符，中文提示必填。短句用 sentence 字段，单词用 word 字段。单词和短句分别导入。缺少音标或词性时会提示，重复拼写保留第一条。示例文件见 [CSV](./examples/words.csv) 和 [JSON](./examples/sentences.json)。

IndexedDB 持续保存进度、错词、记录、个人词库和设置。快速刷新的待写状态会尽量通过本标签页的 sessionStorage 临时恢复。浏览器突然终止、存储空间不足或禁用存储时，可能丢失尚未完成的写入。遇到并发标签页冲突时请先导出备份。

“设置 → 备份与恢复”导出带版本号的 JSON。恢复前校验词库版本、格式和引用，明确确认后以事务替换本机记录。备份明文包含自定义内容，请妥善保存。清理站点数据、更换浏览器或从本机迁往线上域名前，先导出备份，再在目标站点恢复。

## 词库与来源

五类词库共有 6,815 种去重拼写，另有 80 条日常和技术短句。[来源、许可与实收数量](./public/data/SOURCES.md)和[第三方声明](./public/notices.txt)随站点发布。正式 JSON 已包含在工程内，构建无需重新下载词库。

如需复现数据，使用 Python 3 在项目根目录执行以下命令。脚本会核验原始文件的 SHA-256 后再生成 JSON。

```powershell
New-Item -ItemType Directory -Path .cache -Force
curl.exe -fL https://raw.githubusercontent.com/skywind3000/ECDICT/39cfb9672c0906b63569e0453c2e6abfb9ab182a/ecdict.csv -o .cache/ecdict.csv
python scripts/dictionaries.py
npm.cmd run check:data
```

## 验证与目录

```powershell
npm.cmd test
npm.cmd run build
npm.cmd run test:e2e
```

浏览器测试使用已安装的 Chrome。PowerShell 中可设置 `$env:BROWSER_CHANNEL='msedge'` 改用 Edge。Playwright 自行启动生产预览并在测试结束后关闭，需要本机 4287 端口空闲。测试临时截图保存在 `artifacts/`，不随站点发布。

- `src/core/` 包括输入状态机、有效时钟、统计、复习、词库解析和备份校验。
- `src/adapters/` 包括词库加载、浏览器语音和 IndexedDB 事务。
- `src/stores/` 负责调度和进度切换，`src/components/` 负责交互，`src/*.css` 负责布局、主题和动效。
- `tests/` 包括 Vitest 单元测试及 Playwright 浏览器回归。
- [实施方案及验收口径](./Lexrill-Plan.md)记录了前期调研和设计。

## Cloudflare Pages

按 [Pages 构建配置](https://developers.cloudflare.com/pages/configuration/build-configuration/) 使用项目根目录、构建命令 `npm run build`、输出目录 `dist`。建议构建环境使用 Node.js 24。无需环境密钥、Functions 或 Docker。

也可通过 [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/) 上传 `dist` 目录或以 `index.html` 为根文件的静态 ZIP。若希望后续由 Git 自动部署，初次建项目时选择 Git 集成。上线后检查词库加载、刷新续练及语音权限。
