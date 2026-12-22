# FacetTags 隐私说明

适用于 v1.1.0。本文说明插件如何处理个人文库内容。Zotero 本身的同步、更新检查和其他插件由各自的设置管理。

## 默认离线使用

- 标签颜色、全库优先级、每篇的显示顺序和显示数量保存在当前配置中。调整显示无需网络请求，也不会改写 Zotero 原生标签或其颜色。

- 插件在本机处理个人文库的题名、摘要和已有标签，用于匹配、学习和判断同义词。检索时还会使用引文信息和条目标识。
- 自适应学习分批进行。单篇文献的计票索引保存在内存中。词表缓存、用途分类、计数、手动规则、停用词、合并关系、忽略记录、按篇纠正记录和选项保存在当前 Zotero 配置中。记录使用文库或条目标识进行关联。
- 预览标签、点选合并名称和点击筛选不会向文献写入标签。确认合并更新本机词表，已保存的标签保留原文。默认关闭自动写入与自动归档。
- 通过手动保存、确认批量操作或启用自动化写入的原生标签和目录关系可能随 Zotero 同步。卸载插件会保留这些修改。本地偏好也可能保留在配置文件中。
- 按需补查 PDF 时，本机读取 Zotero 提供的附件文本。自适应学习不读取 PDF 或笔记。导出的词表只含手动规则，分享前请检查其中的自定义内容。

## 可选模型服务

模型服务默认关闭。选择服务并保存设置后，仍需在管理窗口主动发起并确认请求。每批最多处理当前页的 8 篇文献，每篇单独发送模型标识、提示、标准标签名称列表，以及题名前 600 个字符和摘要前 4,000 个字符。题名、摘要和自定义标签名称本身可能含敏感信息。请求不会另外附带作者字段、现有文献标签、笔记或 PDF。

服务地址、模型名称和是否询问密钥保存在设置中。需要密钥时按批次输入，仅用于请求授权。请勿把密钥写入服务地址。使用回环地址时也应确认本机服务的数据转发设置。外部服务的数据保留和费用取决于所选提供方。

## English

Tag colors, library priorities, paper-specific orders and the display limit stay in the local profile. Presentation changes do not send requests or modify native Zotero tags or colors.

By default, FacetTags matches titles, abstracts and tags locally in My Library. Search also uses citation details and item identifiers. The per-paper learning index stays in memory. Zotero profile preferences hold cached terms, counts, rules, inferred term roles, local vocabulary decisions, per-item corrections and settings. Manual PDF lookups use local attachment text. Rule exports include your custom rules.

Previewing and filtering leave native tags unchanged. Approving a synonym group changes local matching. Tags and collection memberships saved manually or through optional automation can sync through Zotero and remain after removal. Profile preferences may also remain. Zotero manages its own sync and update checks.

Model access is off by default. After you configure a provider and confirm a batch, each request includes a model ID, prompt, canonical vocabulary labels, up to 600 title characters and 4,000 abstract characters. A batch covers up to eight items on the current page. The plugin omits separate author fields, saved item tags, notes and PDF contents. Check the provider's handling of sensitive text and costs, including any forwarding by a local service. The plugin saves the endpoint and model settings. API keys are entered per batch and kept out of preferences.
