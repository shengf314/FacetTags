# 更新记录 · Changelog

## v1.0.0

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
