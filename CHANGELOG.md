# 更新记录 · Changelog

## v1.2.0 · Zotero 7–11 兼容性

- 同一个安装包支持 Zotero 7–11 桌面版。早期 Zotero 7 使用兼容菜单、标签列和信息栏。
- 修复 Zotero 7–9 中点击标签后列表未筛选的问题。Zotero 11 的每个文库页单独保存筛选条件，关闭页签时释放对应的监听器。
- 后台词表刷新时，信息栏单击会重新核对当前文献和标签。切换页签后，延迟点击会取消。

在 Windows x64 的 Zotero 7.0、7.0.32、8.0、8.0.4、9.0、9.0.6、10.0、10.0.11 和 11.0 中验证了标签显示、筛选、编辑和设置。macOS 与 Linux 尚未实测。

One package supports Zotero 7–11. This update restores tag filtering on 7–9, supports the original Zotero 7 menus and Info pane, and keeps each Zotero 11 library tab's filters separate.

## v1.1.0 · 离线学习、分类与配色

- 单篇题名和摘要可提供短标签。跨文献计票学习术语的用途，结合原有规则推荐分类和颜色。
- 既有状态标签不参与学习。悬停可区分 Zotero 普通标签、自动标签和 FacetTags 建议。保留人工颜色、排序、合并和按篇纠正。
- 词表随文库规模增长，设置页分批显示。自学分类需手动确认归档。

FacetTags now learns recurring terms and their roles offline. It suggests short tags on first import, colors them by role and proposes categories for review. Native workflow tags remain intact. Hover over a tag to check its source.

## v1.0.0

### 2026-12-22 · 显示更新

在信息栏拖动标签调整单篇顺序，右键设置全库优先和颜色。支持 8 个预设、六位色号和自动黑白文字。显示数量可选 1–8，收起的标签仍能筛选。版本号沿用 v1.0.0，早期用户请下载最新 XPI 覆盖安装。

Drag tags in Info to reorder a paper. Right-click for library priority or a custom color. Show 1–8 tags and expand to see the rest. All tags still participate in filters. This build retains v1.0.0. Install the new XPI manually over the earlier build.

### 首个正式版

首个正式版，支持 Zotero 10.0.x。可以离线生成建议、按多个标签筛选、在信息栏编辑标签，并从个人文库学习常用术语。

First stable release for Zotero 10.0.x. Preview tags offline, combine filters, edit tags in Info and learn terms from My Library.

- 在「自适应词表 → 建议合并」点选保留名，也可输入自定义名称。点「确认合并」才会应用。切换到其他建议时保留同组草稿。
- 原名称、其他缩写和已有个人别名仍然参与匹配和筛选。合并沿用逐篇纠正记录，已保存的 Zotero 标签保持原文。
- 已停用、名称冲突或不符合格式的目标会在当前建议中提示。词表已变化时拒绝旧的确认请求。

Choose any proposed spelling or enter a custom name before merging. Other forms remain searchable. A merge preserves saved tags and per-paper corrections. Invalid names and stale confirmations are rejected.

## 0.11.1

同一组可以包含中英文全称与多个缩写。遇到有多种含义的缩写时，减少容易混淆的建议。

A proposal can combine bilingual names and multiple abbreviations. Ambiguous acronyms are filtered out.

## 0.11.0

加入离线同义词建议、证据来源和忽略与恢复操作。

Added offline synonym proposals, evidence summaries and local ignore controls.

## 0.10.0

支持停用、恢复和手动合并个人词表中的术语。

Added local controls to stop, restore and merge terms.

## 0.9.0

从个人文库离线学习术语。后台分批更新，刷新旧文献的建议。

Added incremental vocabulary learning and refreshed suggestions for existing papers.
