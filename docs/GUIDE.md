# FacetTags 使用指南

[返回首页](../README.md)

**在 Zotero 里给论文找关键词，用关键词找回论文。**

Zotero 7–11 桌面版 · 免费开源 · [MPL-2.0](../LICENSE) · 中文 / English · [English quick start](#english-quick-start) · [隐私说明](../PRIVACY.md) · [更新记录](../CHANGELOG.md) · [本地构建](BUILD.md)

导入论文后，在右侧「信息」查看离线建议。先点 `SIBs`，再点 `XRD`，主列表就会只显示同时匹配两个词的论文。即使没有写入标签，也能这样筛选。

![Zotero 主窗口按 SIBs 和 XRD 筛选出三篇示例论文，右侧显示可编辑的标签](images/library-zh.png)

**安装**　[下载 v1.2.0 安装包](https://github.com/shengf314/FacetTags/releases/download/v1.2.0/FacetTags-1.2.0.xpi)，在 Zotero「工具 → 插件 → 齿轮 → 从文件安装插件」中选择下载的 `.xpi` 文件。

也可在 [Zotero 插件市场](https://github.com/syt2/zotero-addons/blob/main/doc/README-CN.md) 或 [中文社区插件商店](https://zotero-chinese.com/plugins/) 搜索 `FacetTags` 安装。在「设置 → FacetTags」管理词表与自动化。离线功能无需 API 密钥或额外软件。

**第一次使用**　建议标签和自适应学习默认开启。自动写入标签、自动归档与模型服务默认关闭。适用于个人文库。本插件及全部内置功能免费。按需启用的外部模型服务可能另行收费。文中截图取自独立测试库，文献题名均为演示数据。

## 导入后看建议，读完直接改

新文献有题名或摘要后，主列表和右侧「信息 → 文献标签」自动显示离线建议，带 ◇ 的词尚未保存。没有已存标签且没有命中词表时，插件会尝试从题名提取一个短语、缩写或化学式，只用于主界面预览和筛选。这类候选可能不够准确，无法识别时保留「＋」。只导入了 PDF 附件时需要先有对应的父文献条目。

在右侧双击一个标签或将焦点移到标签后按 F2，可在原位编辑。点末尾「＋」可新增。按 Enter 或点 ✓ 保存，按 Esc、留空或点击别处取消。建议原样确认后也会保存。右侧单击等待约半秒以区分双击，列表单击仍即时筛选。标签多时这一行会自然换行。

每次只改当前文献的一个 Zotero 原生标签，不影响其他论文或公共词表。完全匹配唯一标准短名时自动沿用全名，例如 XRD 对应「表征/XRD」，自定义标签保留原文。已改掉的建议在本机按文献记录，不再自动补回。手动编辑不进入批量撤销记录，可再次双击修改。开启 Zotero 同步后，已保存的标签会随文献同步。

## 排序和颜色

在「设置 → FacetTags」选择优先显示的标签数，范围为 1–8，默认 4 个。列宽较窄时能放下的标签会更少。在右侧「信息 → 文献标签」点击「…」展开其余标签，隐藏的标签仍可参与筛选。

1. **单篇排序**　把标签拖到想要的位置，或选中标签后按 Alt + ← / →。想把末尾的「精读」放在最前面，可以先展开再拖到第一个标签上，也可以右键选「移到这篇的首位」。
2. **全库优先**　右键标签，选「全库优先显示」。最近设为优先的标签在前。已拖动过的文献沿用自己的顺序，右键选「恢复这篇的默认排序」即可重新跟随全库优先级。
3. **自定义颜色**　右键标签选色，或输入六位色号（如 `#AEEBCA`）并点「应用」。同一标签在列表、信息栏和筛选条件中使用同一种颜色。点「默认」恢复系统配色。键盘可以用 Shift + F10 打开菜单。

这些设置保存在当前 Zotero 配置中，原有标签、原生颜色标记和论文内容保持不变。使用过本地试用版的用户请手动覆盖安装正式包一次。

<img src="images/priority-zh.png" width="345" alt="Zotero 信息栏中精读标签排在首位，右键菜单里选中了薄荷绿">

## 自适应词表

默认开启。在「设置 → FacetTags → 自适应词表」查看进度、当前词和支持每个词的文献数。新装时，插件在主文库空闲后分批读取可编辑个人文献的题名、摘要和已有标签。再次启动会先用上次的本机缓存，再核对现有文库。日常导入、元数据更新、标签变化、移至回收站和恢复只让相关条目重新计票。连续操作或在主窗口阅读 PDF 时，学习会延后。

同一篇文献对同一个词最多投一票。重复使用的标签通常需要两篇，缩写和化学式通常需要两篇且至少一次出现在题名。只在摘要中出现的缩写需要三篇。中英文题名短语和英文长词通常需要三至四篇。有明确上下文或多篇同类标签支持的术语，最快两篇就能入选。英文名词的常见规则单复数形式合并计票，手工保存的拼写保持原样。自定义词表和标准别名优先。自学词表容量随文库规模从 128 个增长到最多 768 个。每篇最多匹配 6 个自学或合并词，另可显示最多 6 个单篇线索。命中只说明出现了这个词，低频、拼写不一或跨语言的术语可能漏掉。

**配色与来源**　主题色取决于词的用途。浅蓝表示结构与组成，青色表示研究对象，绿色表示方法，粉色表示指标，紫色表示问题或现象，橙色表示条件。多篇题名反复出现、用途暂不明确的短语可归为靛色的文库主题。中性的关键词显示为灰色。自己的颜色和排序始终优先。悬停可区分 Zotero 普通标签、Zotero 自动标签、FacetTags 自动写入、文库自学和单篇提取。Zotero 普通标签也可能由其他工具写入，标记类型无法追溯写入者。

例如 `/done` 是一种阅读状态写法。插件不会从题名自动创建该状态，也不会学习这种标记。Zotero 条目已有的状态可以显示在信息栏，默认排在内容词之后。

**建议分类**　优先使用现有分类规则。规则没有唯一结论时，可根据题名匹配的文库词给出候选，供你在「建议分类」列或归档预览中查看。自学分类需要勾选确认，不会自行新建或移动目录。只有单篇证据的短语不会触发自动写入或归档。

例如先导入一篇讨论 LLM 和 QXRT 的论文，之后再导入一篇题名含 QXRT 的论文，第一篇也会出现 QXRT 建议。旧文献在显示和筛选时使用最新词表。悬停可看来源，点击可与其他标签取交集。支持不足的词会退出自适应词表，已保存标签始终保留。单篇的临时题名提示独立于自学词表。

自学词只作建议，即使打开自动写入也需要你在右侧确认或手动批量写入。关闭自适应词表会停止学习并隐藏这层建议。已有的人工规则、已保存标签、分类目录和本机纠正记录都会保留。插件会沿用以前记录的人工修改和排除，并记住运行期间观察到的 Zotero 原生标签删除或改名。安装前或停用时删除且没有历史记录的标签无法追溯。

学习不读取 PDF 和笔记，不发送网络请求。仅将自学词及其计数、匹配方式等信息缓存到当前配置，分文献计票只存在于内存。词表导出只包括手动维护的规则。自学词和本机纠正记录不会跟随安装包分发。

### 离线推荐同义词

打开「设置 → FacetTags → 自适应词表 → 建议合并」。每组带 ✓ 的词是当前准备保留的名称。先显示三组，点「查看更多」可展开。已有多个写法的建议排在前面。标有「补充别名」时，统一名称来自内置词典，可能还没在文库中使用。

![在同义词建议中选择 SIBs，确认合并前还可以改选或自定义](images/merge-zh.png)

- **保留已有写法**　例如在「钠离子电池」这组点 `SIBs`，再点「确认合并」。旧文献和新导入文献的匹配建议会使用 `SIBs`，原名称和其他别名仍可用于 FacetTags 检索和标签筛选。
- **自定义名称**　点「＋ 自定义」，输入名称，再点「确认合并」。输入时可以改选，按 Esc 返回上次选中的词。名称最多 64 个字符，不能使用已停用或属于其他组的词。
- **修改决定**　在「已合并」里编辑或取消合并。Zotero 已保存的标签保留原文，逐篇纠正记录继续有效。
- **忽略**　只跳过这一组推荐，保留每个标签。「恢复已忽略的建议」会重新检查全部已忽略组。停用某个词仍用自学词旁边的 ×。
- **来源**　内置中英对照词典与常见表征缩写、单复数和部分英美拼写变体、题名或摘要里的中英文括注及缩写定义。括注后的数字表示有这种写法的不同文献篇数。同一个标准词下的多组括注可能来自同一篇论文，合并显示时用「至少」标出其中单组的最高篇数，避免重复累加。举例来说，`原子力显微镜（Atomic force microscopy, AFM）` 在有足够依据时可成组推荐。不同全称争用同一缩写会被跳过，常常同时出现不算同义依据。
- **范围**　沿用后台学习的空闲时段。每篇最多检查题名前 520 字符、摘要前 2,800 字符和前 64 个已有标签，至多保留 8 条不同括注。每轮最多列出 48 组，确认或忽略后重新排序。词典覆盖有限，未识别的对照仍可手动添加。推荐不读取 PDF，不调用模型，不上传数据。忽略与合并记录保留在当前本机个人文库配置中。

### 编辑自学词

在「设置 → FacetTags → 自适应词表」操作。修改只影响当前配置的个人文库，不改已有 Zotero 标签、目录或手写规则。

- **全库停用**　点词旁边的 ×，立即从建议中移除。重新启动、继续导入、重建词表和单篇题名提示都不会再推荐这个词。常见英文单复数一起停用。在「已停用」点词旁的「恢复」即可重新参与学习。右侧文献信息中的 × 仍仅排除当前文献。
- **改名或合并**　点一个或多个词，填写「统一名称」后点「保存合并」。比如选 `layered oxide`，统一名称填 `层状氧化物`。也可以点「＋ 合并同义词」，在「其他写法」输入多个词，用 `|` 分隔。用简短名称即可。保留英语缩写时，直接选它做统一名称。
- **筛选**　匹配任一写法的旧文献和新文献都会用统一名称显示建议。已保存的标签保留原始拼写，在主界面点任一种写法筛选时会合并匹配，仍能和其他标签取交集。插件检索支持任一写法。此前逐篇排除或改掉的词不会因合并而以另一写法回来。
- **重新调整**　在「已合并」可编辑名称和其他写法。改名会把旧名称保留为别名。点「取消合并」即可拆开，满足学习门槛的词会分别回来。已停用词要先恢复才能加入合并。每个词只能归入一组。

合并组按字面匹配，由你指定对应关系，不调用翻译服务。自适应词表开关控制合并建议。全库停用记录在关闭学习时仍会屏蔽同名题名提示。合并规则、停用记录仅保存在本机，不随手写词表导出。Zotero 自带标签选择器仍显示原始标签。

## 单击切换文献

「优先显示选中行」已内置在安装包里，默认开启。在「设置 → FacetTags → 显示与归档」可关闭，升级时保留手动选择。开启后，单击另一篇普通文献时先移动选中条，再更新右侧信息。快速连点会合并同一帧的详情刷新。编辑时、多选、附件和重复条目视图保留 Zotero 原来的处理方式。若遇到其他插件的右栏信息不同步，可关闭此项，建议标签和交集筛选不受影响。

## 显示建议与自动写入

想先读再决定，打开「在列表和信息栏显示建议标签」，保持「自动写入题名命中的标签」关闭即可。新导入的文献会按需在本机匹配题名和摘要，点建议就能在个人文库里筛选，再点不同的标签取交集。只有附件时，先在 Zotero 建立父文献条目。建议不会进入原生标签选择器，也不会随文库同步。

需要自动保存时，再打开「自动写入题名命中的标签」。它只向新增或更新的文献追加符合规则的题名匹配，摘要独有的建议和临时提取的题名短语仍需手动确认。关闭这个开关会停止后续自动写入，已经保存的标签会保留。

## 让一篇论文不再显示某个自动标签

在右侧「信息 → 文献标签」把鼠标移到带 ◇ 的建议上，原来的菱形会变成 ×。点 × 即可移除，点文字仍然筛选，双击文字仍然编辑。移除建议只在当前 Zotero 配置中记录这篇文献和这个标签的组合。其他文献、公共词表和原有分类不变。重新打开 Zotero、更新摘要或重跑匹配时仍会跳过它。需要加回来时点「＋」输入原词即可手动保存。

如果开启了自动写入，0.7 起由本机插件自动保存的标签在右栏用 ◆ 标注。点它的 × 会同时从本篇文献移除已写入的 Zotero 标签，此改动可随文献同步。双击后按回车确认可将它转为手动保留。手动标签、导入标签和无法确认来源的旧版已保存标签没有 ×。不再建议的记录仅保存在本地，不随文库同步。若把同篇论文当成全新条目重新导入，条目标识会改变。

## 在主窗口点标签筛选

直接点击列表或右侧「信息 → 文献标签」里的彩色文字，主列表就会显示个人文库中匹配的文献。再点一个不同的标签，只保留同时包含两个标签的文献。例如先点 SOH，再点 PINN。离线建议和已保存标签都参与，比较时用完整标签，避免同名短标签混在一起。

列表上方会显示条件和篇数。再点相同标签或条件上的 × 可撤销单个条件。点「清除」或取消最后一个条件可返回之前的分类和文献。直接在左侧换分类也会结束筛选。主界面筛选期间可以用 Zotero 快速搜索进一步缩小范围。仅支持个人文库，多个分类同时选中时返回第一个。建议从普通分类进入，避免打断高级检索编辑。

用鼠标悬停可查看标签全称、来源及命中词。没有自定义顺序时，已保存的具体标签优先，其次是题名和摘要建议。`/done` 等阅读标记和过于宽泛的标签排在内容标签后面。显示数量可在[排序和颜色](#排序和颜色)中查看。

列表会在已显示的 Zotero Style / Ethereal Style「标签」列里补充彩色文字，保留原有的彩色标记。列表中有点状下划线的是建议。拖宽列可多看几项，最多显示设置中选定的数量。也可右键表头勾选独立的「文献标签」列。Style 原列的排序仍由 Style 控制。

点选、滚动或更新文献信息会刷新显示。建议仅在本机预览，写入后才可通过 Zotero 的原生标签选择器筛选及同步。若只想看已保存的标签，在 Zotero「设置 → FacetTags」关闭「在列表和信息栏显示建议标签」。

## 快速检索

打开「工具 → FacetTags · 文献分类与标签…」即可搜索个人文库。也可右键选中的文献进入管理窗口，点「‹ 检索」切换至简洁检索。两个入口都能切换范围。检索会匹配尚未写入文库的建议。

- 输入 `XRD CNN`、`高钠 液滴`、作者或 DOI。多个词用空格连接，须同时满足。中文、英文全称和常用缩写可按词表匹配，如 `LLM` 和 `大语言模型`。
- 点结果旁的标签可追加筛选，点上方的「×」移除对应条件。搜索框为空时按退格可移除最后一个标签条件。
- 点击题名，或按 ↑ ↓ 选择后回车，直接回到 Zotero 定位。按 Esc 可以退出。
- 点「管理」可归档或写入标签，检索词和已选标签会保留。点「‹ 检索」回到简洁页，管理窗口的状态、主类和仅已保存限制会重置。

## 短标签规则

每个标签代表一个有依据的概念。文献同时提到健康状态、剩余寿命和物理信息神经网络时可显示 `SOH`、`RUL`、`PINN`。只命中相变时只建议「相变」，出现层滑移才增加「层滑移」。中子衍射与中子粉末衍射分别对应 `ND`、`NPD`。保留 `ICP-MS`、`P2-O3` 等完整术语，`in situ XRD` 可分为「原位」和 `XRD`，`operando` 由单独的条件规则识别。显示空间足够时，主列表会排入更多完整短标签。

## 安装与词表设置

1. 打开 Zotero 的「工具 → 插件」，点齿轮，选择「从文件安装插件」，选中 `FacetTags-1.2.0.xpi`。
2. 右键选中的文献，点「FacetTags · 文献分类与标签…」直接管理分类与标签。单篇时隐藏批量操作，多篇时可点「筛选」展开条件。
3. 在 Zotero「设置」左栏下方选择「FacetTags」，或在管理窗口点「设置」。显示与归档开关即时生效。展开「标签词表」，选择「电池材料」「临床与公卫」或「社科」，点「加入词表」后再点「保存词表」。也可自行编写、导入或导出 JSON 词表。保存设置不会整理旧文献。
4. 点题名可在 Zotero 中定位文献。装入电池词表后，可在检索框尝试 `高钠 液滴`、`P2 Sb`，也可在「文献分类」中按主类筛选。
5. 如需按列查看单独维度，右键文献列表的列标题，按需勾选「建议分类」「研究问题」「特征标签」。建议分类按当前词表计算，不能用来判断一篇论文是否已经归档。后两列仅显示当前词表中的标准标签。

升级时，匹配旧版通用预设或通用加电池预设的词表会在内存中使用新版规则。用户编辑过的词表继续按原内容使用。自定义词表可先导出备份，再手动合并新版规则并检查旧的同义条目。已有文库标签和归档目录不做批量重命名。

## 分类归档和标签筛选

**文献分类**　悬停在主类上可查看命中依据。仅摘要命中的主类需手动勾选。多个主类并列或无匹配时可点「选择分类」手动指定。默认把已有问题标签和勾选的问题建议作为子目录，最多两个。若只需主类，在「设置 → FacetTags」关闭「按研究问题建立二级目录」。

例如题名含有 `Droplet-like Na/vacancy ordering` 和 `ultrahigh-Na-content P2-type oxide` 时，可预览以下归档结果。两个问题目录平级，同一条文献可在主类和两个子目录找到。

```text
FacetTags
└─ 钠基层状氧化物
   ├─ 高钠
   └─ 有序
```

点「确认归档」并再次确认，才会在个人文库的 FacetTags 目录下创建或复用相应分类。插件只追加目录关系，保留原来的分类，不复制论文，也不写标签。重新归档不会重复添加已有关系。若改变了主类，原有关系仍会保留。归档没有批量撤销功能，如需调整，请在 Zotero 中从相应分类移除条目，保留文库条目。

**标签**　多篇时展开「筛选」，用「＋ 组合标签」逐个添加条件，例如 `结构/P2` 和 `元素/Sb`。结果须同时满足所有条件。默认将建议也计入组合筛选，勾选「仅已保存」可将组合筛选限定到已有标签。检查证据后点「写入标签」并确认。此操作只追加原生 Zotero 标签，斜杠是标签名的一部分。已保存的标签可在 Zotero 左下角选择器中使用。

**批量处理前注意**　两个写入按钮都只处理当前筛选结果内的勾选项，包含结果的所有页。数量超过一时，「确认归档」显示篇数，「写入标签」显示标签数。清除筛选会重新纳入之前隐藏的勾选项。只想处理几篇时，可先在 Zotero 选定文献，或点「取消全选」再逐个选择。切换文献范围或保存词表会重新计算建议。

## 离线工作流

- **题名、摘要**　同义词归到同一个标准名。兼容 Unicode 下标、英文词边界、常见连字符与大小写。元素短符号区分大小写。题名优先，命中长度次之。预览默认勾选最多 2 个研究问题和 8 个特征，已有的斜杠标签占用相应名额。用户可以手动增减。
- **本地 PDF**　「标签 → 补查 PDF」仅处理当前页最多 8 条文献。使用 Zotero 返回的首选本地 PDF 文本，最多取前 60,000 个字符，尝试去掉参考文献段。首选附件不是 PDF、未下载、图片型或没有可提取文字时会跳过。不包含 OCR。全文可能提及其他研究，来自 PDF 的新增建议不默认勾选。
- **发现新词**　在设置的「标签词表 → 提取短语与合并同义词」中选择范围，点「发现短语」，按不同文献计数，来源是当前选择或个人文库的题名和已有无前缀标签。英文使用短语、缩写，中文使用连续字串。只列出至少两篇都出现的候选，最多 32 条。点击加入草稿，合并同义词并保存。单篇特有的新术语需要手动补录。
- **自动化**　在「设置 → FacetTags」中分别控制自动归档与自动写入标签，默认都关闭。确认启用后监听新条目和题名、摘要等字段变更，等待约 1.6 秒再检查。只自动归入题名明确命中的主类，自动追加的标签也限于题名命中。不会后台调用模型、读取 PDF、删除旧分类或在启动时重写旧条目。离线规则随 Zotero 在本机运行。插件关闭期间的漏项可用「个人文库」里的「有建议主类」「有新建议」和「待判断」筛查。
- **边界**　仅处理可编辑的个人文库常规文献。排除附件、笔记、批注、回收站及群组库。匹配表示出现过这个词，不代表本文证实了这一机制。题名明确写有 `Co-Ni-free` 等情况时，会排除相关元素的正向建议。这只是有限的词汇规则，无法可靠判断一般否定、因果、精确化学计量或区分讨论对象与对照组。

## 自定义词表

每行一条规则。`分类/` 和 `Category/` 指定主目录，不生成同名标签。四种问题前缀为 `问题/`、`研究问题/`、`Topic/` 和 `Question/`。其他前缀都归入特征列。建议选择一致的标签语言，避免为同一概念创建双语名称。

```text
分类/钠基层状氧化物 = layered & sodium | P2 & oxide | O3 & cathode
Category/Climate policy = climate & policy | carbon pricing
问题/因果推断 = causal inference | causal effect
方法/双重差分 = difference in differences | difference-in-differences
研究地区/长三角 = Yangtze River Delta
Topic/Climate adaptation = adaptation to climate change
Method/Remote sensing = satellite remote sensing
表征/NPD = 中子粉末衍射 | neutron powder diffraction | powder neutron diffraction
方法/LLM = 大语言模型 | LLMs | large language model | large language models
结构/O2 = ~ | O2-type | O2 stacking | O2相
类型/综述 = ~ | +review | +综述 | !systematic review | !系统综述
```

名称本身默认参与匹配。竖线 `|` 表示任选其一。两侧带空格的 ` & ` 要求各词同时命中同一字段，例如同在题名中。单独的 `~` 关闭默认名称匹配，`+` 限定题名，`!` 在当前检索文本中排除含该词的条目。`#` 开头是注释。每条规则最多 40 个匹配项，每份词表最多 500 条、65,536 个字符。

「生成草稿」按所选范围提取最多 12 个候选，可更改类别及名称。「合并」把不同写法合到同一条规则。「检查已有标签」列出明确对应的旧标签及篇数，不会修改原标签。内置词表与导入的规则都会并入草稿，同名规则追加别名。点「保存词表」生效，或点「撤销未保存修改」还原草稿。「导出 JSON」只保存编辑框里的词表，分享前请检查内容。

## 写入与恢复

手动写入前会再次检查文献标识、题名、摘要和已有标签。变动过的条目会跳过。保留原始标签、其他插件标签和所有目录关系。规范化指新建议使用统一名称，旧的别名不会被删除或合并。避免给已经删除过的插件标签再次自动打标，插件会在当前配置中按条目标识记录已追加过的标签名。需要恢复时可用右栏的「＋」手动加回。

「标签」中的「撤销」仅在本次插件运行期间有效，只移除该批新增、且检查时题名、摘要和标签列表仍与写入后相同的条目的新增标签。自动追加不在此撤销范围内。重启、禁用或升级插件后手动撤销记录失效。批量写入逐篇保存，失败时检查提示并重新扫描。建议大批量处理前保留文库备份。

## 可选模型

没有 API Key 也能完整使用上述离线功能。模型仅根据已保存的标准标签名提议词表内标签。模型建议需要原文引句，且默认不勾选。引句存在不等于判断正确。

| 模式 | Base URL | 模型 ID | API Key |
|---|---|---|---|
| 本机 | `http://127.0.0.1:11434/v1` | 已下载并可在本地运行的模型名 | 通常留空 |
| OpenAI | `https://api.openai.com/v1` | 账户可用且支持 Chat Completions 的模型名 | 用户自己的 API Key |
| 兼容服务 | 自有服务的 HTTPS 基址，通常以 `/v1` 结尾 | 服务提供的具体模型名 | 按服务要求 |

插件追加 `/chat/completions`，请勿重复填写。支持非流式 Chat Completions，模型必须在 `choices[0].message.content` 返回 JSON 数组，例如 `[{"tag":"方法/访谈","quote":"in-depth interviews"}]`。不需要 Codex 登录或 CLI。不读取其他插件的令牌。不要将密钥填入网址或打包到项目中。

在「设置 → FacetTags → 模型服务」选择模式，填写 Base URL 和模型名称。需要密钥时勾选「每次请求时输入 API Key」，然后点「保存模型设置」。在管理窗口点「标签 → 模型建议」，核对当前页和服务地址后确认。每篇独立请求，限当前页，每次最多 8 篇。每条发送题名前 600 字符、摘要前 4,000 字符和标准标签列表。不会另行发送 PDF、作者字段、笔记、现有标签或其他条目。模型服务可能收费或留存请求内容。每批请求单独输入密钥，不保存在设置中。无后台模型请求、无自动云端回退。本机模式只连接回环地址，只有在服务本身也不转发数据且模型已下载时才是完全离线推理。

## English quick start

**Visibility and color.** In Info, drag a tag onto another tag to change its position on this paper, or use Alt + Left/Right. Right-click (Shift + F10) to prioritize a tag across My Library or choose a color from eight presets or a six-digit hex value. A paper's custom order takes precedence until you reset it. Choose 1–8 visible tags in Settings → FacetTags (default 4). Expand the list in Info to see the rest. All tags remain available for filtering. These preferences are local. If you installed a local test build, install the official XPI manually once.

FacetTags is free and open source under the [Mozilla Public License 2.0](../LICENSE). [Download the v1.2.0 XPI for Zotero 7–11](https://github.com/shengf314/FacetTags/releases/download/v1.2.0/FacetTags-1.2.0.xpi). You can also search for `FacetTags` in the [Zotero Add-on Market](https://github.com/syt2/zotero-addons) or the [Chinese community catalog](https://zotero-chinese.com/plugins/). Offline features work without a model. Third-party model providers may charge for requests.

**Adaptive vocabulary → Suggested merges** shows possible aliases from an offline bilingual glossary, spelling variants and explicit definitions in titles and abstracts. Choose a spelling such as **SIBs**, or select **＋ Custom** and enter your own. The choice is a draft until you click **Merge**. All other forms remain searchable in FacetTags. Use **Merged** to edit or undo a decision. “New alias” marks a name from the glossary that may be new to the library. Click **Merge** to confirm a group or **Ignore** to skip it locally. Ignoring keeps the individual tags. Restore ignored suggestions in the same section. This feature never renames native tags or contacts a model.

In **Settings → FacetTags → Adaptive vocabulary**, select × beside a term to stop suggestions across My Library, or restore it under **Stopped**. The × in the Info pane still applies to just one paper. Select terms or choose **Merge synonyms**, enter a preferred name and other spellings separated by `|`, then save. Under **Merged**, edit or unmerge groups at any time. Click either language in the main window to filter on both. Saved Zotero tags retain their original spelling. These preferences stay local.

**Settings → FacetTags → Adaptive vocabulary** is enabled by default. It learns recurring terms offline from titles, abstracts and tags in your personal library. It defers work during interaction and while reading PDFs in the main window. New evidence updates suggestions for old papers too. Hover over a chip for its source and supporting paper count. The cache grows from 128 to 768 learned terms. Each paper can match up to six learned terms or aliases plus up to six paper-specific cues. Colors reflect role, including subject, structure, method, measure, phenomenon, context and recurring themes. Your own colors and order take precedence. Workflow markers such as `/done` are not learned. Hover to distinguish saved Zotero tags from local suggestions. When category rules do not resolve a paper, a repeated title term may suggest a category. Confirm it before filing. Manual rules and aliases take precedence. Learned terms require manual confirmation even if automatic writing is enabled.

Saved tags remain intact. Corrections, dismissals and native tag removals observed while the plugin runs are remembered locally per paper. Unrecorded changes from before installation or while disabled cannot be reconstructed. Switching learning off hides its suggestions and stops indexing. The local cache stays available for the next run.

Install `FacetTags-1.2.0.xpi` through Tools → Plugins → Install Plugin From File in Zotero 7–11. Filters on separate Zotero 11 library tabs are independent. **Highlight the selected row first** is on by default. A regular click selects a paper before refreshing Info. It works with the built-in Zotero list and requires no extra plugins, vocabulary packs or API keys. To restore the original timing, turn it off in **Settings → FacetTags → Display and filing**. Updates respect a saved opt-out.

In **Info → Paper tags**, hover over a suggested keyword (◇) and click × to dismiss it on this paper. Local exclusions survive restarts and metadata changes. Use ＋ to add it back manually. For a tag automatically saved by this plugin since version 0.7 (◆), × also removes that native tag from this paper. Manually saved tags and older tags with uncertain origin have no removal button. Local exclusions do not sync between devices.

New items receive offline keyword previews from titles and abstracts. If no rule matches an untagged item, a short title clue may appear. Double-click a tag under **Info → Paper tags** or press F2 to edit. Use **＋** to add one. Press Enter or click ✓ to save a native tag for this paper only. Escape or clicking away cancels. Earlier suggestions you changed are suppressed locally for this item.

Click a colored tag in the main item list or the Info pane to filter My Library. Click another to require both. Saved and suggested tags work offline. Click a selected tag or × to remove it. **Clear** returns to the original collection and paper. Choosing a different collection ends filtering. Group libraries are excluded.

Open **Tools → FacetTags · Classify & tag…** to search My Library. Type words separated by spaces and click a tag to narrow results. Use ↑ ↓ and Enter or click the title to locate a paper. Choose **Manage** to file papers or review tags. The item context menu opens management directly for your selection. Open **Settings → FacetTags** to configure suggestions, filing, automation, vocabulary and the optional model service.

Select a paper to see **Paper tags** in the Info section. The library also shows compact chips in the visible Style Tags column. Without Style, enable **Paper tags** from the column header menu. Hover over a chip for its source. A dotted underline in the list or ◇ in Info marks a local suggestion. Only saved tags are available to Zotero's native tag selector and sync. Viewing a paper never files it or saves suggestions.

Select regular personal-library items, then right-click **FacetTags · Classify & tag…**. Open **Settings → FacetTags → Vocabulary** to edit, import or export rules. Use `Category/Name = term & term | alias` for a collection, `Topic/Name = alias | alias` for a topic, and other prefixes such as `Method/Name` for features. Right-click the library column header to enable **Suggested category**, **Research topics** and **Feature tags**.

Use **Classify** to preview a primary collection and up to two topic subcollections. **File** adds memberships under FacetTags and preserves existing collections. Review suggestions under **Tags** and choose **Apply tags** to save them separately. Each action covers checked entries across all pages of the current filtered results. Automatic filing and automatic tagging are separate and off by default. Undo covers only the last manual tag batch in this session. Filing has no batch undo. PDF and model suggestions require manual review. The optional model receives each title, abstract excerpt and list of canonical tags after confirmation. Use only a trusted endpoint. No API key is bundled or persisted.

## 技术参考

[Zotero 11 多文库页](https://www.zotero.org/support/dev/zotero_11_for_developers) · [Zotero 10 插件变更](https://www.zotero.org/support/dev/zotero_10_for_developers) · [Zotero 插件开发与更新清单](https://www.zotero.org/support/dev/zotero_7_for_developers) · [OpenAI Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create) · [Ollama 兼容接口](https://docs.ollama.com/api/openai-compatibility)

同类项目中，[ZotFlag](https://pmartinolli.github.io/ZotFlag/) 展示了本地表格匹配，[Auto-Tag](https://github.com/shaexys/zotero-auto-tag) 使用层级词表限制模型结果，[Actions & Tags](https://github.com/windingwind/zotero-actions-tags) 支持事件驱动的标签操作。本项目独立实现，不依赖这些插件。
