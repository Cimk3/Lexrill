# Lexrill 词库来源

## 单词

本版本使用 [ECDICT 普通版](https://github.com/skywind3000/ECDICT/tree/39cfb9672c0906b63569e0453c2e6abfb9ab182a) 的 [ecdict.csv](https://github.com/skywind3000/ECDICT/blob/39cfb9672c0906b63569e0453c2e6abfb9ab182a/ecdict.csv)，版本号 `39cfb96-1`。Copyright (c) 2025 Linwei。按 MIT 许可整理，随站点附带[版权与许可全文](./ECDICT-LICENSE.txt)。

| 词库 | 选词依据 | 去重后候选 | 可练词数 | 未收录 |
| --- | --- | ---: | ---: | ---: |
| CET-4 | cet4 标签 | 3,849 | 3,829 | 20 |
| CET-6 | cet6 标签 | 5,407 | 5,370 | 37 |
| 考研英语 | ky 标签 | 4,801 | 4,791 | 10 |
| 日常交流 | Lexrill 日常场景选词 | 665 | 658 | 7 |
| 计算机专业英语 | Lexrill 计算机主题选词 | 723 | 704 | 19 |

五库合计 15,352 个位置，按小写拼写去重后为 6,815 种。四级和六级重合 3,440 词。标签取自该版数据，适合分类备考，不保证与最新官方考纲一致。

- 以英文拼写去重，筛除非字母拼写、音标缺失或无可解析中文词性的候选。技术词使用独立整理的词性和专业义项，音标取自同一版 ECDICT。
- 从带有词性标记的中文释义提取主要义项，适当缩短，调整部分多义词的常用含义和音标。音标保留部分传统英式记音，朗读由访问者的浏览器提供。
- 日常选词、专业释义、常用义项修订和两套短句由 Lexrill 项目整理或编写。标记为 Lexrill project content 的自编部分随项目以 [GPL-3.0-only](../LICENSE.txt) 发布。来自 ECDICT 的内容继续适用原 MIT 许可。
- 数据源汇编自多种材料，维护者对离线打包及上游溯源限制有[公开说明](https://github.com/skywind3000/ECDICT/issues/134)。未逐条核定全部上游归属或做词典级审校。

## 短句及个人内容

`life.json` 与 `dev.json` 各含 40 组原创英中短句。个人导入的文件只保存到当前站点的浏览器存储中，权利归相应权利人所有，不纳入发布文件。

## 参考与第三方组件

[Qwerty Learner](https://qwerty.kaiyi.cool/) 和[官方仓库](https://github.com/RealKai42/qwerty-learner) 仅用于交互调研。Lexrill 没有打包原站源码、Logo、语音或词典文件。字体、图标与依赖的许可见[第三方声明](../notices.txt)。
