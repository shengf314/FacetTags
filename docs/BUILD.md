# 构建与验证 · Build and verify

运行插件需要 Zotero 7–11 桌面版。开发测试使用 Node.js 18+ 和 Python 3.9+ 的标准库。以下命令在项目根目录执行，无需安装依赖或登录服务。

```sh
node --test test/compat.cjs test/core.cjs test/classification.cjs test/inline.cjs test/filter.cjs test/editor.cjs test/selection.cjs test/learning.cjs test/synonyms.cjs test/display.cjs test/facets.cjs
python build.py
python test/package.py
```

本地 XPI 和源码压缩包位于 `dist/`。两者均包含 MPL-2.0 许可全文。XPI 内的 `SOURCE.txt` 说明源码获取方式，请将同次构建的源码包与 XPI 一同分发。本地包的更新地址使用保留域名 `facettags.invalid`，仅用于手动安装。构建从清单读取版本，并按清单列出的项目文件打包。请只向仓库加入源码包里的文件，避免把个人 Zotero 配置、测试文库、密钥或临时目录带入仓库。

## 桌面兼容性检查

每个版本分别创建测试配置和空数据目录，关闭同步。不要让旧版 Zotero 读取日常文库。

1. 在 Zotero 7.0、7 系列末期版本、8、9、10、11 中安装同一份 XPI。确认工具菜单、条目菜单、设置、文献标签列和右侧信息栏可用。
2. 导入多篇有共同术语的文献。检查自动学习和配色，依次点两个标签取交集，再清除条件并检查列表恢复。
3. 在信息栏新增、改名、改色、删除建议，检查重新学习后不会恢复已删建议。改变设置里的显示数量，再禁用、启用插件，检查控件和设置没有重置或重复。
4. 在 Zotero 11 打开第二个文库页，分别筛选两页，清除第一页、关闭第二页，核对各页结果与条件。参考 [Zotero 11 开发文档](https://www.zotero.org/support/dev/zotero_11_for_developers)。
5. 在 Zotero 10.0.x 从 v1.1.0 覆盖升级，核对插件 ID、个人词表和手动纠正记录。

## 正式包

主仓库的正式包使用以下命令构建。维护分支的开发者应将账号和仓库名替换为自己的项目地址。

```sh
python build.py --repo shengf314/FacetTags
```

此命令仅生成文件。检查 `dist/release/` 中当前版本的 XPI、源码包、`updates.json` 和 `SHA256SUMS`。更新清单的下载地址使用以 v 开头的版本标签。正式 XPI 中的更新地址指向该仓库最新正式发行版的 `updates.json`。同版本的手动试用包与正式包因清单不同而具有不同的校验值。

发布前检查插件 ID、许可、作者、版本标记与下载地址。用隔离配置测试从旧版升级、保留个人词表、安装和禁用。发布后核验未登录访问、清单中的 SHA-256 和实际跨版本升级。本地试用用户需手动安装一次正式包。

## English

Run the test and build commands above with Python 3.9+ and Node.js 18+. The default package supports manual installation. Supply the verified GitHub owner and repository to generate release assets with update metadata in `dist/release/`. The builder runs locally and never uploads files. Test an upgrade with a separate Zotero profile before distributing a release. Verify the public update URL and file hashes after publishing.
