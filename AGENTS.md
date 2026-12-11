# AGENTS.md — icons-harmony

本仓把上游官方 SVG 同步进 HAR 资源，产出三个独立 ohpm 包：`@isfk/octicons`（`OctIcon`，填充型 24px）、`@isfk/lucide`（`LucideIcon`，描边型 24×24）与 `@isfk/solar`（`SolarIcon`，6 种风格含 duotone，24×24）。

**这份文件是 agent 的操作手册**：维护流程、构建验收、发布、约定、排错都在这里。
面向使用者的文档是 `README.md`（仓库门面：包一览 / 安装 / 用法）和 `<模块>/README.md`（随 HAR 发布到 ohpm）——那两份不写流程细节；反过来这里也不写安装用法。改文档时守住这条分工线。

## 触发词：更新版本

主人说「更新版本」「同步图标」「同步 octicons / lucide / solar」，把下面的流程走完一遍。
**三套图标集流程完全相同，只换脚本与目标模块**：

| 图标集 | 同步脚本 | 模块 | 发版号 |
| --- | --- | --- | --- |
| Octicons（填充型，24px） | `scripts/sync-octicons.mjs` | `octicons/` | `octicons/oh-package.json5` |
| lucide（描边型，24×24） | `scripts/sync-lucide.mjs` | `lucide/` | `lucide/oh-package.json5` |
| solar（混合，24×24，6 种风格） | `scripts/sync-solar.mjs` | `solar/` | `solar/oh-package.json5` |

下面以 octicons 为例写命令，换成 lucide 就把 `sync-octicons` → `sync-lucide`、`octicons` → `lucide`；solar 同理换成 `sync-solar` / `solar`。
solar 额外多一个 `--styles`（见速查），只用一种风格时可加 `--styles bold_duotone` 裁掉其余风格，否则默认全 6 风格。
**注意 `--styles` 与 `--prune` 组合会删东西**：对已有的全量目录跑单风格同步，其余风格的 svg 全部会被算作「本地多余」，`--prune` 一下就把它们删了。裁完记得把同样的 `--styles` 也给 `--check`，否则会一直报差异。

1. **预检** — `node scripts/sync-octicons.mjs --dry-run`
   完成标准：报出**上游版本 + 新增 / 更新 / 未变 / 本地多余**五个数字，并点名「更新」的图标（这些是上游改版，图形会变，要单独提醒主人）。
   `新增 0 / 更新 0` 即已最新——汇报后停下。
2. **同步** — `node scripts/sync-octicons.mjs`
   完成标准：新增 + 更新的 svg 已落盘，`Index.ets` 与 `octicons/README.md` 的「已同步 vX」都跟着更新。
   走默认参数，保持「原封同步」。
3. **发版号** — `octicons/oh-package.json5` 版本号只递增最后一位（`1.0.4` → `1.0.5`），主人另有指定再按指定。
   完成标准：`octicons/CHANGELOG.md` 顶部新增一条 `# vX.Y.Z Release` + 一行说明（同步的上游版本、新增图标数、改版图标）。
4. **校验** — `node scripts/sync-octicons.mjs --check` 与 `node --test scripts/`
   完成标准：脚本退出码 `0`；单测全绿（12 项）；且 `ls octicons/src/main/resources/base/media/*.svg | wc -l` 等于 `grep -c '^export const' octicons/Index.ets`。
5. **构建** — `hvigorw --mode module -p module=octicons@default -p product=default -p buildMode=release assembleHar --no-daemon`
   完成标准：`BUILD SUCCESSFUL`，且 `octicons/build/default/outputs/default/octicons.har` 是刚生成的。
   必须带 `-p buildMode=release`：否则包内 `debug:true`。
   `ohpm publish` 还会打一条 `WARN the har file "xxx.har" contains source code, which may cause code asset leakage` —— 只要 HAR 带 `ets/sourceMaps.map` 就一定会出现（与 debug/release 无关），是本仓**有意接受**的代价（开源图标库，换消费方可调试），不是错误，别为它去掉 `packSourceMap`。
   release 包里的 `ets/sourceMaps.map` 靠 `<模块>/build-profile.json5` 的 `buildOptionSet.release` → `arkOptions.packSourceMap: true` 带上（hvigor 默认**只在 debug 构建**打包它，release 会跳过）—— **别删这个字段**，删了消费方 debug 构建就报警。
6. **验收** — `node scripts/check-har.mjs --pkg octicons`
   完成标准：退出码 `0`。它断言的项：`ets/modules.abc` 与 `ets/sourceMaps.map` 同在、svg 数 == `Index.ets` 常量数、无 `.DS_Store`、`name`/`version`/`author` 对象/`repository`/`debug:false`/`byteCodeHar` 都对。
   手工等价命令（HAR 是 **gzip + tar** 的 `package/...` 布局，`unzip` 打不开）
   ```shell
   gunzip -c octicons/build/default/outputs/default/octicons.har > /tmp/o.har.tar
   tar -tf /tmp/o.har.tar | grep -c 'base/media/.*\.svg$'                   # == Index.ets 常量数
   tar -tf /tmp/o.har.tar | grep -cE '\.DS_Store'                           # == 0
   tar -tf /tmp/o.har.tar | grep -E 'ets/(modules\.abc|sourceMaps\.map)$'   # 两个都要有
   tar -xOf /tmp/o.har.tar package/oh-package.json5                         # 版本号是新版、debug:false、repository 是本仓地址
   ```
   完成标准：svg 数量与常量数相等、新图标 0 缺失、无 macOS 垃圾、`ets/sourceMaps.map` 与 `ets/modules.abc` **同目录**、包内版本号是新版、`repository` 是 `https://github.com/shenapps/icons-harmony`。
7. **发布** — 先自检，**再**发布：
   `node scripts/check-publish-env.mjs`
   完成标准：退出码 `0` → 直接 `ohpm publish`（`key_passphrase` 已配置，agent 可免交互发布）。
   退出码 `2` → 密码未配置，此时**停手**：让主人自己在交互式终端发，agent 硬发会触发 ohpm 的死循环刷日志直到 OOM。
   退出码 `1` → 环境有问题，先修。
   ```shell
   ohpm publish octicons/build/default/outputs/default/octicons.har
   ```
   「发布」指把 HAR 推到 ohpm registry，与 git `commit`/`push` 是两件事（后者始终由主人手动）。
   完成标准：命令返回成功即可。**注意：官方要审核** —— 提交后 `latest` 可能在一段时间内仍是上一版，**别当成失败去重发**。
   核实用（**只认包文档**；`/ohpm/<包>/<版本>` 这个端点对本仓所有版本都返回 `404`，不能拿它当判据）：
   `curl -s https://ohpm.openharmony.cn/ohpm/@isfk/<包> | grep -o '"latest":"[^"]*"'`
   不想自己刷？`node scripts/watch-publish.mjs --pkg lucide` 会 60s 一轮盯着，上架即弹通知并退出 `0`（`--once` 只查一次；`--interval` / `--timeout <分钟>` 可调；退出码 `0/2/130` = 已上架 / 未上架或到期 / Ctrl-C）。它只看包文档的 `versions` 键，比 grep `latest` 更确认。
   目标版本已在 registry 上时**先改版本号**，ohpm 不能覆盖已发布版本。
8. **汇报** — 列出改了什么、HAR 的 `shasum -a 256`、以及 commit 信息建议（不提交）。

## 同步脚本速查

三个脚本选项几乎一致（lucide / solar 没有 `--size`，固定 24；`--styles` 只有 solar 有），完整清单看 `node scripts/sync-<集>.mjs --help`：

| 选项 | 说明 |
| --- | --- |
| `-v, --version <x.y.z>` | 指定上游版本，默认取 registry latest |
| `--size <n>` | 图标尺寸，默认 24（octicons 可选 12 / 16 / 24） |
| `--styles <list>` | **仅 solar**：只同步指定风格，逗号分隔（`bold,bold_duotone,broken,line_duotone,linear,outline`），默认全部 |
| `--dry-run` | 只汇报差异，不改动项目文件（仅写 tarball 缓存） |
| `--check` | 有差异时退出码 `2`，无差异 `0` |
| `--prune` | 删掉上游已移除的本地图标（默认只提示不删） |
| `--from-tarball <p>` / `--from-dir <p>` | 离线：读本地 `.tgz` 或已解压目录 |
| `--refresh` | 忽略缓存重新下载（缓存 `.octicons-cache/`、`.lucide-cache/`、`.solar-cache/`，已 gitignore） |
| `--proxy <url>` / `--downloader curl` | 直连不通时走代理；`curl` 天然尊重 `http_proxy` / `socks5` 等环境变量 |
| `--timeout <sec>` | 单次网络超时，默认 30 |
| `--media-dir` / `--index` / `--readme` | 覆盖默认输出路径，本仓一般不用 |
| `--no-index` / `--no-readme` | 不重生成 `Index.ets` / 不改 README 版本号 |
| `--sanitize` | 应急备用，**本仓不用**：去掉 `fill="currentColor"` / 根节点 `fill="none"` |
| `--json` / `-q` | JSON 输出 / 只输出错误 |

退出码：`0` 正常、`1` 出错、`2` `--check` 发现差异。

## 约定

- **图标与 `Index.ets` 都归脚本管**：`<模块>/src/main/resources/base/media/*.svg` 和 `<模块>/Index.ets` 是同步脚本的产物。要加图标、删图标、改图标，就调同步范围或上游版本再跑脚本，手改会在下次同步时被覆盖。
- **手写的只有这些**：三个组件（`octicons/src/main/ets/components/OctIcon.ets`、`lucide/src/main/ets/components/LucideIcon.ets`、`solar/src/main/ets/components/SolarIcon.ets`）、引擎与配置（`scripts/lib/icon-sync.mjs`、`scripts/lib/profiles.mjs`）、入口（`scripts/sync-{octicons,lucide,solar}.mjs`）、发布自检（`scripts/check-*.mjs`，含拆 HAR 断言的 `scripts/check-har.mjs`）、审核监听（`scripts/watch-publish.mjs`）、三个 `<模块>/build-profile.json5`、文档（`README.md`、本文件、`<模块>/README.md`、`<模块>/CHANGELOG.md`）。新图标集就新加一个 profile（~60 行），不要复制引擎。
- **模块 README 只有「已同步 vX」那一行归脚本**：`profiles.mjs` 的 `readmeVersionRe` 按正则改版本号，其余内容手写。所以可以放心编辑模块 README 的其它段落，别动那行版本号。
- **仓库改过名（octicons-harmony → icons-harmony）**：源码与元数据已无旧名，但 `build/`、`.preview/`、`.hvigor/` 下的缓存二进制里可能残留旧地址 / 旧绝对路径。它们都在 gitignore 内且**不进 HAR**，不影响发布；只有怀疑增量构建异常时才考虑清理，且清理前先问主人。
- **资源名前缀规则（避免撞名）**：HAR 的资源都并进同一个 `app.media.*`，三套图标集必须能共存。octicons 用裸名 + 尺寸后缀（`alert_24`），lucide 统一加 `lucide_` 前缀（`lucide_arrow_down`），solar 是 `solar_<风格>_` 前缀 + 图标名（`solar_bold_duotone_heart`）—— solar 必须带风格，因为 6 个风格里图标名**完全重名**。新图标集必须自带前缀。
- **solar 是唯一带风格目录的图标集**：tar 里是 `<tarballSvgDir>/<Style>/<file>.svg` 两层布局，所以 profile 里有 `styles` 字段，引擎会把风格目录作为第 3 个参数传给 `select(file, size, styleDir)`；`--from-dir` 离线模式对应读取 `<fromDirSub>/<Style>/*.svg`。资源名与常量名都要编风格（`solar_bold_duotone_heart` → `BoldDuotoneHeartIcon`）。文件名里的空格 / 括号 / 逗号 / 数字开头全部由 `solarSlug()` 折成下划线，数字开头靠 `solar_` 前缀兜住鸿蒙「必须字母开头」的要求。
- **solar 的着色是真机踩出来的，改 `SolarIcon` 前先读完这条**：ArkUI 对 SVG 着色分成两个半边天，缺一不可 ——
  `fillColor` 只染 `fill`（而且会把**每条路径的几何面积**都填上，纯描边图标直接变实心块），
  `colorFilter(SRC_IN)` 只染 `stroke`、对 `fill` 路径毫无作用。`ImageRenderMode.Template`、
  把颜色换成 `currentColor`、给描边路径补 `fill="none"` 都改变不了这个二分（Mate / API 26 实测）。
  所以组件是**两个一起挂**：`fillColor(color)` 管填充，`colorFilter(SRC_IN)` 管描边。
  **别去「修」半透明色的双层 alpha**：两个修饰符作用于**互不重叠的像素集合**，所以
  `SRC_IN` 的 `alpha = src.α × dst.α` **没有机会乘两次**。实测（半透明蓝 `#803961FB` 压白底）：
  纯填充图标「只 fillColor」与「fillColor + colorFilter」像素值完全相等（都是 α 0.5）；
  纯描边的三种挂法（只 cf / fill+cf / fill(Transparent)+cf）也全等。duotone 半透明层算出 α 0.25
  是 `颜色α × 路径opacity(0.5)`，恰好等于「整图按 50% 透明度压白底」的理论值 —— 那是正确结果。
  `SolarIcon` 里另有一个**单条 memo**（按颜色缓存 ColorFilter，网格/列表里命中率接近 100%）
  与一层**解析失败退回黑色**的容错（`ColorMetrics.resourceColor()` 会抛，不接住就白屏）。
  `LucideIcon` **还没有这两样** —— 它已发布 1.0.5，不值得为一个微优化单独发版；
  下次因为别的原因动 lucide 时顺手补上，两份实现要保持一致。
- **误填充由同步期归一化挡住，那是 solar 唯一改动 svg 内容的地方**：`profiles.mjs` 的 `normalize()`
  给每个「只有 stroke、没有 fill」的**叶子形状元素**（`path`/`circle`/`rect`/`ellipse`/`line`/`polyline`/`polygon`）
  补 `fill-opacity="0"`（涉及 3676 个文件的 12182 个元素），把这些面积变成透明，`fillColor` 就再也填不实它们。
  **`<g>` 这类容器绝不沾**：容器上的 `fill-opacity` 会被子元素继承，把子元素的填充一并灭掉。
  不补的后果很具体：`solar_broken_reel_2` 会变成一个实心圆、`solar_linear_smartphone_update` 会变一个实心手机。
  安全前提（已逐文件校验）：全量 7476 个 svg 里**没有任何元素同时带 fill 和 stroke**，
  也没有 `<g>` / 根 `<svg>` 承载 paint，所以这条规则无歧义。副作用是与上游不再逐字节一致。
  **改完必须上真机看三件事**：① 纯描边图标（`solar_linear_bell`）必须空心；② 混合图标
  （`solar_broken_reel_2`、`solar_line_duotone_sale`）不能出现实心块；③ duotone 必须有深浅两层。
- **solar 的 duotone 是白送的，别为它加参数**：上游 duotone 的次级层就是「同色 + `opacity`」，
  两个修饰符都只换 RGB、保留 alpha，所以换色后自然是「主色 + 半透明主色」。
  **已知单色模式的唯一损失**：`line_duotone` 里有 17 个图标（`Magnifer` 系列、`UFO` 系列、
  `Satellite`、`ZIP File`）上游用了两个硬编码色（`#1C274C` + `#8E93A6` 灰），单色下两层合并，
  形状不变但明暗对比消失。要做到真双色必须把次级路径拆成独立资源再 `Stack` 两张 `Image`
  （资源翻倍），目前**没做**。
- **Octicons 原封同步**：svg 内容与上游 npm 包**逐字节一致**，脚本只把文件名的 `-` 换成 `_`。所以上游 `alert-fill-24.svg` 落盘为 `alert_fill_24.svg`，导出 `AlertFillIcon`。`--sanitize` 是应急开关，本仓不用。
- **lucide 有两处最小归一化**（其余原样）：① 去掉文件头 HTML 许可注释（许可见 `lucide/LICENSE`）；② `stroke="currentColor"` → `stroke="#000000"`（currentColor 初始值即黑，等价；避免渲染器不认 currentColor 时图标全透明）。颜色统一交给 `LucideIcon` 的 `colorFilter(SRC_IN)`，因为 lucide 是 `fill="none"` 的描边图标，`fillColor` 对它**不生效**。
- **lucide 导出名消歧**：`arrow-down-01` 与 `arrow-down-0-1` 是**两张不同图标**，PascalCase 后会撞成同一个常量，所以相邻纯数字段之间保留下划线（`ArrowDown01Icon` / `ArrowDown0_1Icon`）。引擎会在同步时直接报导出名冲突，不会拖到构建才炸。
- **本仓约定不改写 fill**：`flag_24`（根节点 `fill="none"` + 路径 `fill="currentColor"`）和 `vscode_24`（`fill="currentColor"`）按官方原样保留，最终颜色由 ArkUI 解析决定；其余 7 个带 `fill-rule` 的图标官方文档确认支持。
- **删文件先问**：`--prune` 默认关闭，本地多余图标只汇报不删；人工删图标/删文件前先问主人。
- **纯函数有单测，改了脚本就跑**：`node --test scripts/`（Node 内置 runner，零依赖）跑 `scripts/lib/profiles.test.mjs`，
  覆盖 `select()` 命名规则、`paint()` 绘制形态分类、`normalize()` 归一化（含「`<g>` 不许碰」与幂等）、
  以及 solar 的「`Index.ets` 常量与实际 svg 一一对应 + 资源名合法」。
  这几处都是「改一个字符就静默坏图」的类型——脚本跑通、构建成功、`check-har` 全绿都拦不住。
  真机行为不在单测范围（ArkUI 的 fillColor/colorFilter 语义只能上真机验）。
- **`element/` 里不留占位资源**：`octicons/src/main/resources/base/element/` 曾有模板残留（`page_text_font_size` / `page_show`），会和 App、旧版依赖、hypium 撞名，报 `WARN: 'xxx' conflict, first declared` —— HAR 的资源会并进使用方资源表，库侧一个占位都不该有。注意资源数组**不允许为空**（`The array or object node 'float' cannot be empty`），所以只能**整个文件删掉**，不能清空数组。新模块（如 `solar/`）压根不建 `element/` 目录。
- **发布凭据**：`~/.ohpm/.ohpmrc` 里的 `publish_id` + `key_path` + `key_passphrase` + `crypto_path`，键值都不要打印或写入任何文件/日志。`key_passphrase` 必须是**密文**（`security:01:` 前缀），并靠 `crypto_path` 指向的 crypto 组件解密 —— 明文会被 ohpm 26 直接拒（配置方法见「换发布密钥」末节）。私钥**必须带密码**（PKCS#1 PEM：`ssh-keygen -t rsa -b 4096 -m PEM -f <file>`；无密码的私钥 ohpm 直接报 `NotSupportPrivateKey`）。密码丢了只能重新生成密钥对，并到 ohpm 网站「OHPM公钥」里**新增公钥**（`publish_id` 是账号级的，不用换，见上节）。
- **HAR 必须带 `ets/sourceMaps.map`**：它是消费方把依赖内部堆栈映射回源码的唯一依据 —— hvigor 的 `collectByteCodeHarInfo()` 按「依赖根下 `ets/sourceMaps.map` 存在与否」决定要不要带 `sourceMapsPath`，缺了就只剩一条 `WARN Property 'sourceMapsPath' not found`。而 `ProcessHarArtifacts.shouldPackSourceMaps` 默认取 `isDebug()`，所以 `buildMode=release` 反而**不会**打包它，必须由 `<模块>/build-profile.json5` 的 `arkOptions.packSourceMap: true` 显式打开。这是有意为之：release 构建会打一条「sourceMaps.map 会被打进 HAR，可能泄漏代码资产」的 WARN，本仓是开源图标库，没有泄漏问题，接受这条警告与几十 KB 体积，换取消费方可调试。
- **发布 ≠ 提交**：`ohpm publish` 是本流程的最后一步，由 agent 执行；`git add`/`commit`/`push`/`tag` 始终由主人手动完成（全局规则 1）。
- **`author` 保持对象形态**：`<模块>/oh-package.json5` 里 `author` 必须是 `{ "name": ..., "url": ... }`（服务端要求 url 或 email，参照 `@ohos/axios` 只给 url 即可），写成字符串会被 400 拒。改了元数据必须**重新构建** —— 它是打进 HAR 的。
- `entry/` 是演示 App，不参与发布；它依赖的 `@isfk/octicons` 版本号与本地开发不同步属正常。

## 换发布密钥（官方步骤）

ohpm 只支持**加密密钥**认证 —— 生成时必须输入密码；无密码的私钥它直接拒（`NotSupportPrivateKey`）。密码丢失只能重来一遍：

```shell
# 1. 生成公私钥（会提示输入密码，必填）
ssh-keygen -m PEM -t RSA -b 4096 -f ~/.ssh/ohpm_key_v2

# 2. 配置私钥路径
ohpm config set key_path ~/.ssh/ohpm_key_v2

# 3. 配置发布码（个人中心 → OHPM公钥管理 里拿到的 publish_id）
ohpm config set publish_id <your-publishId>
```

**4. 在个人中心 → OHPM公钥管理里添加公钥**，粘贴 `~/.ssh/ohpm_key_v2.pub` 文件的内容（OpenSSH 单行格式，**不是** `openssl rsa -pubout` 的多行 PEM）。入口：`https://ohpm.openharmony.cn/#/cn/personalCenter` → 左侧「OHPM公钥」→ 右上「新增」→ 填「标题」+「将公钥粘贴在这里」→ 提交。

> **`publish_id` 是账号级的，换密钥不用换它**：它在个人中心的个人资料页，按钮叫「**复制发布码**」（点一下入剪贴板），本地就是 `ohpm config get publish_id` 那个值。公钥页面可以登记**多把**公钥（页面会显示「您当前的OHPM公钥数」），所以换钥匙只需新增公钥，`publish_id` 保持不动。

发布时 ohpm 会问 `what is your passphrase of the private key:`。**ohpm 26 起 `key_passphrase` 只接受密文**（`security:01:<base64>`），并依赖 `crypto_path` 指向的 crypto 组件（含 `fd/` / `ac/` / `ce/` 三个目录）解密；写明文会直接报 `00602020 ... must be encrypted and configured`。免交互发布要先把密文准备好：

```shell
# 1. 建 crypto 组件（目录留空即可，命令会自动生成密钥材料，权限 700）
ohpm config encrypt --crypto_path ~/.ohpm/crypto    # 在交互式终端里输一次口令，输出密文
ohpm config set crypto_path ~/.ohpm/crypto
ohpm config set key_passphrase 'security:01:...'    # 把上一步的输出整串贴进来
chmod 600 ~/.ohpm/.ohpmrc

# 2. 之后 ohpm publish 即可免交互
```

agent 在非交互环境里喂不进 `ohpm config encrypt` 的输入（它的 readline 输出流不是 TTY，输入会被判为空、循环重问），改用 ohpm 自带的加密模块直接产出密文 —— 口令只手输进环境变量，不落盘、不进日志：

```shell
read -rs OHPM_PW && export OHPM_PW        # 静默输入，不留 shell 历史
node -e 'const { loadCustomCrypto } = require("<ohpm 安装目录>/lib/core/config-encrypt/crypto"); process.stdout.write(loadCustomCrypto(process.env.HOME + "/.ohpm/crypto").encrypt(process.env.OHPM_PW))' > /tmp/kp.txt
ohpm config set key_passphrase "$(cat /tmp/kp.txt)" && chmod 600 ~/.ohpm/.ohpmrc
rm -f /tmp/kp.txt                          # 密文只在本机 crypto 组件下可解密，但对完就删更稳
```

## 排错

| 现象 | 处理 |
| --- | --- |
| 同步后构建报 `Identifier 'XXX' has already been declared` | 导出常量重名（上游两张不同图标 PascalCase 后撞名，如 lucide 的 `arrow-down-01` 与 `arrow-down-0-1`）。引擎现在会在**同步阶段**就报错；去 `scripts/lib/profiles.mjs` 的 `select()` 补消歧规则 |
| 同步 solar 报「上游包里没找到需要的图标（src/icons）」 | 风格目录没对上。tar 里必须是 `<tarballSvgDir>/<Style>/<file>.svg` 两层，profile 的 `styles[].dir` 要与 tar 里的目录名**逐字一致**（含 `Bold-Duotone` 这种大写与连字符），`tarballSvgDir` 是 `package/src/icons` 而不是 `package/src` |
| `--styles 不认识 xxx` | 风格名写错，可选 `bold / bold_duotone / broken / line_duotone / linear / outline`；给不分风格的图标集传 `--styles` 也会直接报错 |
| solar 的 duotone 看起来没层次 / 层级糊成一片 | 先确认用的是 `bold_duotone` / `line_duotone` 的资源（其余 4 个风格本来就没有次级层）。`line_duotone` 有 17 个图标上游用的是双硬编码色，单色模式下层次会合并，属已知取舍，见「约定」 |
| solar 图标变成实心块（本该是空心/线框） | `fill-opacity="0"` 归一化没生效：查 `profiles.mjs` 里 solar 的 `normalize()` 是否还在、`STROKE_RE`/`FILL_RE` 是否被改坏，然后 `node scripts/sync-solar.mjs` 重跑（应报「更新 3676」）。另：组件只挂 `fillColor` 不挂 `colorFilter` 会导致填充满色、描边还是藏青 |
| 命令"卡住" | hvigor 常驻 daemon 是常见元凶：`hvigorw --stop-daemon`，构建时加 `--no-daemon` |
| 下载超时 / 慢 | `--proxy http://127.0.0.1:7890`；脚本也会读 `https_proxy`/`http_proxy` 并用 curl 兜底 |
| 想快点失败 | `--timeout 10` |
| 想复现历史版本 | `--from-tarball octicons-x.y.z.tgz` 或 `--from-dir <解压目录>` |
| 要重新下载 | `--refresh`（缓存 `.octicons-cache/`，已 gitignore） |
| 发布鉴权失败 | 依次查 `ohpm config get publish_id` / `key_path` / `key_passphrase` / `crypto_path`。此版 ohpm（26.0.0.630）**没有 `login` 命令**，鉴权只有 publish_id + 加密私钥签名这一条路 |
| 发布报 `00602020 ... The value of "key_passphrase" must be encrypted and configured` | `key_passphrase` 是明文，或被污染的值（典型：把 `ohpm config encrypt` 的**报错输出**当密文写了进去）。ohpm 26 只认 `security:01:` 密文 + `crypto_path`，按「换发布密钥」末节重做一遍 |
| 发布报 `00602016 Crypto Path Not Configured` / `00602013 Crypto Path Is Empty` | 缺 `crypto_path`。加密与解密必须用**同一个** crypto 组件目录，换目录等于换密钥、旧密文全部失效 |
| 用 expect/pty 自动应答 `ohpm publish` 的密码提示，反复重问后 `The input is empty` | 别浪费时间：`questionHideAble` 里 readline 的 output 不是 TTY，终端里回车靠 ICRNL 转 `\n` 才生效，pty 里发 `\r` / `\n` 都收不到。正统做法是配好密文 `key_passphrase` 走免交互 |
| 发布刷屏 `The content of private key in the key_path error` 然后 V8 崩溃 | 签名拿不到私钥口令（非交互环境无 TTY 可输入），而 ohpm 在签名失败处是**死循环**，会一直刷到 OOM。修：准备密文 `key_passphrase` + `crypto_path` 走免交互，或到交互式终端里发布 |
| 消费方 debug 构建报 `WARN Property 'sourceMapsPath' not found in '@isfk/xxx'` | 该版本 HAR 缺 `ets/sourceMaps.map`。查 `<模块>/build-profile.json5` 是否还有 `arkOptions.packSourceMap: true`，按第 5 步重新构建，`node scripts/check-har.mjs --pkg <模块>` 应报 `✓ ets/sourceMaps.map`，然后升版本号重发（已发布版本改不了） |
| 构建时警告 `The sourceMaps.map file will be packed into the HAR in release mode` | 预期行为，见「约定」里 HAR 必须带 sourceMaps.map 那条；不是错误，别为了消警告去掉 `packSourceMap` |
| `ohpm publish` 警告 `contains source code, which may cause code asset leakage` | 预期行为：HAR 里带 `ets/sourceMaps.map` 就必然报，与 debug/release 无关。本仓开源、无泄漏风险，保留它换消费方可调试 |
| 发布成功后 registry 上查不到新版本 | 官方审核期，`latest` 会停在上一版；别重发同版本。判断上架**只认包文档**：`curl -s https://ohpm.openharmony.cn/ohpm/@isfk/<包> \| grep -o '"latest":"[^"]*"'` —— `/ohpm/<包>/<版本>` 端点对**所有**版本（含早已上架的）都返回 `404`，不可用作判据 |
| 发布报 `HttpCode 400 The format of the OHPM package no author url or author email` | `author` 写成了字符串。改成对象 `{ "name": "isfk", "url": "https://github.com/isfk" }` 后**重新构建**（元数据打进 HAR）。`ohpm prepublish` **查不出这一条**，别指望它 |
| 构建报 `WARN: 'xxx' conflict, first declared` | 同名资源被两方声明。查证时先看资源任务是否 `UP-TO-DATE` —— 缓存会骗人，必须强制重合并（临时改一下某个资源文件内容）才能作数。典型声明方：`entry` 自己的模板占位、旧版依赖 `@isfk/octicons@1.0.2`、测试框 `@ohos/hypium` |
| HAR 里混入 `.DS_Store` | 它躲在 `octicons/src/main/resources/base/`（被全局 gitignore 挡住所以 git 看不到），删掉后重新构建 |
| HAR 里 `repository` 还是旧仓库名 | 用的是改名前的构建缓存。确认 `<模块>/oh-package.json5` 已是新地址后按第 5 步重新构建，再拆包核对 `package/oh-package.json5` |

脚本选项速查见上文「同步脚本速查」，完整清单看 `node scripts/sync-<集>.mjs --help`。
使用者视角的文档（安装、用法、图标清单）看 `README.md` 与 `<模块>/README.md`——别把流程细节写进那里。
