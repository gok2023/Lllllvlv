# Lllllvlv 开发流程

## 环境与源码运行

Elysium、Nightreign 和 Death Stranding 的画作通过独立的 `themes` 分支提供。使用「设置 → 关于 → 主题更新」获取。素材准备和签名发布见 [Elysium 设计与发布](elysium.md) 及[视觉主题](themes.md)。

源码、资源与工具的目录归属见 [架构文档](architecture.md#源码与资源归属)。

使用 Node.js 22.12 或更新版本，以及 `package.json` 指定的 pnpm 版本。

```sh
pnpm install
prek install
pnpm dev
```

`pnpm dev` 构建主进程和预加载，启动 Vite 与 Electron。修改 `electron/` 后需重启；React 页面由 Vite 热更新。应用依赖 IPC，连接调试应使用 Electron 的浏览器引擎。

开发服务器优先监听 `127.0.0.1:5173`。如果该端口被占用或系统拒绝绑定，`pnpm dev` 会改用系统分配的本地端口，并在终端显示 Electron 实际连接的地址。

`pnpm start` 先完整构建，再启动本地生产版。单独的 `pnpm dev:web` 和 `pnpm preview` 只服务渲染页面，不能替代 Electron 运行验证。

## 自定义播放器

在「设置 → 播放器」右上角选择「添加自定义播放器」，进入与服务器添加／编辑一致的独立表单页。填写名称、可执行文件和启动参数模板，保存后返回列表；取消不保存草稿。已有默认播放器时保存不会改变默认选择，可在列表中切换；首次配置时自动选中。已保存的配置可编辑、移除，也可用同一个可执行文件创建不同配置；重新扫描会保留仍可执行的自定义配置。首次设置向导也提供相同表单。

每行是一个完整参数，含空格的路径或标题无需加引号；参数直接传给程序，不按 shell 命令解析。模板必须包含 `{url}`，并支持：

| 占位符    | 替换内容                                     |
| --------- | -------------------------------------------- |
| `{url}`   | 当前视频的本机代理 URL，不包含媒体服务器令牌 |
| `{title}` | 当前视频标题                                 |
| `{start}` | 服务器提供的续播位置，单位为秒               |

例如，使用能接受 mpv 参数的程序时，可填写：

```text
--force-media-title={title}
--start={start}
{url}
```

仅接收 URL 的程序保留一行 `{url}` 即可。参数名称由对应播放器决定；`{start}` 只有放入该程序支持的续播参数才会生效。macOS 可选择 `.app`，Lllllvlv 会读取其实际可执行文件；也可直接填写程序路径。

默认关闭「启用 mpv IPC」，以通用方式打开当前视频，在播放器内控制。Lllllvlv 不读取其状态，不提供连播、轨道选择或进度回传；播放时保持 Lllllvlv 运行，以便本机代理持续提供媒体。

对于接受标准 mpv 命令行参数并提供 JSON IPC 的播放器，可开启「启用 mpv IPC」。参数模板保留 `{url}`，其他行可添加 `--profile=high-quality` 等自定义选项。Lllllvlv 为每次播放生成独立的 Unix socket 或 Windows named pipe，自动传入 IPC、队列生命周期、标题、续播、全屏及轨道参数；不要在模板中重复这些选项，也不要使用 `--` 或 `--{` / `--}` 改变参数作用域，表单会提示冲突。启用后复用 mpv 会话，提供暂停、跳转、停止、队列连播和真实进度回传；连接失败会报错，不自动退回通用交接。

IPC 与自定义命令行可同时使用：命令行负责启动与用户选项，IPC 负责启动后的控制和状态读取。仅内置 libmpv、但不接受标准 mpv 参数的程序需要自行提供参数转换启动器；IINA 等已有专用适配器的播放器可直接使用原有入口。

## Jellyfin 观影统计

统计页顶部「观影回顾」按开播日铺开海报或片名，最后汇成海报墙。可通过观影日历选一天，按时段查看逐条记录，也可在开播表盘中比较时刻，或切换六种风格和馆藏原作。剧集进度卡右下角有箭头的文字会在应用内打开 Jellyfin 整剧详情。数据来源、交互和回退条件见[观影回顾](watch-recap.md)。

在「设置 → 统计」查看当前 Jellyfin 用户的观影记录。先在服务网页中登录，并在 Jellyfin 安装 Playback Reporting 插件；首次打开会读取媒体与播放记录，之后可手动完整同步，或等待后台增量同步。可调整记录合并间隔、补全与短片过滤选项，并导出 JSON 备份。导入预览会显示档案规模与冲突；无冲突时可合并，也可替换。写入前备份本地档案。

换源后，打开「作品关联」对照片名、季集号和片长。匹配不对时可以搜索媒体库，或选择「不是同一集」等选项分开保留。选中同一作品后，确认前会说明观看记录是否一起统计。「只确认作品」保留两边各自的次数和时长。稍后处理、归档、已区分和只确认的作品可以重新核对。具体边界见[观影统计专题](watch-statistics.md)。

播放记录表的媒体库标签可点击修改单次记录的归属。勾选“记住这部作品”会将相同 Jellyfin ItemId 的后续记录归入所选媒体库；“清除修正”清除该次记录的修正，勾选记住时也清除该作品规则。合并活动中每次播放有独立标签。可选媒体库取自最近一次同步的 Jellyfin 媒体库目录，新增媒体库后先重新同步。历史补录没有独立播放记录，只应用作品规则。

插件接口不可用时，仅 Windows 上的本机 Jellyfin 可尝试读取 Playback Reporting 数据库；自动定位失败可手动选择 `playback_reporting.db`。远程 Jellyfin 无法使用本机数据库回退。统计结果按服务和用户保存在 Lllllvlv 用户数据目录中。升级、数据核对与故障排查见 [观影统计专题](watch-statistics.md#升级与排查)。

## 检查与提交

开发中运行与改动相关的正确性检查：

| 命令                              | 用途                                     |
| --------------------------------- | ---------------------------------------- |
| `pnpm typecheck`                  | 应用、集成测试脚本的 TypeScript 类型检查 |
| `pnpm exec vitest run <测试文件>` | 定向单元测试                             |
| `pnpm test`                       | 全部 Vitest 测试，不启动容器             |
| `pnpm build`                      | 渲染页面、主进程与预加载构建             |

测试按被测模块组织，新增测试放入对应目录，跨模块文件按职责拆分：

| 目录                         | 内容                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------ |
| `tests/electron/core/`       | 主进程生命周期、设置、播放器、媒体代理等                                             |
| `tests/electron/providers/`  | Provider 注册与边界；Emby、Jellyfin、Plex 各自的客户端和网页适配器测试放入对应子目录 |
| `tests/renderer/components/` | React 组件交互                                                                       |
| `tests/renderer/runtime/`    | 渲染层 IPC 与状态同步；路由测试位于 `tests/renderer/`                                |
| `tests/shared/`              | 共享资源与国际化                                                                     |
| `tests/integration/`         | 集成环境配置的单元测试                                                               |
| `tests/helpers/`             | 多个测试复用的 fixture 与渲染辅助函数                                                |

可按目录运行相关测试，例如 `pnpm exec vitest run tests/electron/providers/emby`。Vitest 递归发现 `tests/**/*.test.ts`；真实媒体服务器的启动与协议检查通过下节的集成测试命令执行。

提交检查由 [prek.toml](../prek.toml) 配置：先由 Oxlint 安全修复可修复的问题，再由 Oxfmt 格式化本次提交的文件；随后分别执行应用类型检查、Vitest、应用构建、品牌页类型检查和品牌页构建。自动修复产生改动时，检查修改并重新暂存后再提交。可用 `prek run --all-files` 检查整个仓库。

纯格式和风格检查由提交钩子兜底。Git 提交使用约定式提交格式，中文说明改动与验证。

## 媒体服务器集成测试

修改服务器认证、网页播放接管、媒体准备、队列、进度回传或媒体代理后，将本节作为开发验收的一环。先通过相关单元测试及类型检查，再运行自动集成检查，最后在 Electron 中验收受影响的网页和播放器行为。纯文案或布局修改按实际影响选择检查范围。

```mermaid
flowchart LR
    Change["相关代码修改"] --> Unit["定向单元测试与类型检查"]
    Unit --> Up["启动 Compose 并初始化媒体库"]
    Up --> API["真实协议与媒体代理检查"]
    API --> App["隔离 Electron 与本地播放器验收"]
    App --> Record["记录验证结果和未验证边界"]
    Record --> Down["停止或重置测试环境"]
```

需要可运行 Linux 容器的 Docker 引擎和 Docker Compose，支持 `service_completed_successfully` 依赖条件。通过 Docker API 兼容的 Podman 引擎也可运行，但应以当前环境的实际验证为准。不需要主机安装 ffmpeg；生成媒体的工具来自 Jellyfin 镜像。

```sh
pnpm integration:up
pnpm test:integration
pnpm integration:app
pnpm integration:down
```

`integration:up` 启动 [Compose 配置](../integration/compose.yaml) 中的服务，等待 HTTP 就绪，完成 Emby、Jellyfin 的首次设置，创建三个服务器的电影与剧集媒体库，并等待测试媒体扫描完成。重复运行保留媒体库和服务器身份，不重新修改已经初始化的账号。

| 服务器   | 默认地址                 | 登录方式                                                   |
| -------- | ------------------------ | ---------------------------------------------------------- |
| Emby     | `http://127.0.0.1:18097` | `freebo` / `freebo-integration-only`                       |
| Jellyfin | `http://127.0.0.1:18096` | `freebo` / `freebo-integration-only`                       |
| Plex     | `http://127.0.0.1:13240` | 测试实例允许本地桥接网络无令牌访问，无需认领或登录云端账号 |

这些账号只属于生成的本地测试数据。Plex 的 Personal Media Agent 使用本地文件信息，不依赖云端元数据匹配。端口仅发布到宿主机回环地址；不启用宿主网络、DLNA 发现、GPU 或硬件转码。

### 测试媒体与持久数据

Compose 的 `media-init` 服务生成四段 10 分钟的 MP4 测试视频，包含两条不同频率、分别标记为英语和中文的音轨，以及英文 SRT 外挂字幕。四段使用不同色相，以免服务器将相同文件去重，分别作为两部电影和同一季的两集剧集使用，便于验证电影、续播和跨集队列。时长用于满足服务器默认的继续观看规则；素材由 ffmpeg 生成，没有外部影视资源。

媒体和服务器配置分别使用项目命名卷。三个服务器以只读方式挂载测试媒体；`plex-init` 仅在首次运行时写入测试 Plex 配置。默认镜像通过多架构摘要固定；更新基线时先调整镜像并重跑验收，不自动跟随 `latest`。

启动脚本将认证状态写入 `.integration/<项目名>/state.json`，权限为 `0600`；自动检查报告写入同目录的 `report.json`，报告不包含令牌。`.integration/` 被 Git 忽略。`integration:app` 完整构建并启动真实 Electron，使用同目录的 `app/` 作为独立用户数据目录，预置三个测试服务器，保留该测试配置中的播放器选择；不会读取或覆盖日常 Lllllvlv 配置。

首次打开测试应用时选择已安装的播放器，再打开相应媒体库。需要连接 Electron 的 CDP 调试时，可设置 `FREEBO_INTEGRATION_DEBUG_PORT=9228` 后运行 `pnpm integration:app`；调试端口绑定回环地址，默认不开启。Emby、Jellyfin 的测试账号在网页中输入；Plex 首次网页设置选择完成配置即可。

测试应用可以与日常 Lllllvlv 同时运行。实例检测的范围和工作原理见 [架构文档](architecture.md#托盘与退出)。

### 自动检查范围

`pnpm test:integration` 使用项目实际的 Provider 和 PlaybackClient，对三个真实服务器逐一检查：

- 电影队列与静态媒体准备。
- 通过实际媒体代理读取 MP4 的 Range 响应。
- 第二条音轨的本地序号映射与外挂字幕读取。
- 模拟开始、暂停、恢复、停止事件，核对服务器持久保存的 150 秒续播点，再重新准备续播。
- 第一集扩展到两集队列，以及下一集的轨道匹配和从零播放。

任一断言失败，命令返回非零状态。重新运行会再次验证媒体读取和服务器记录，不以先前报告为依据。容器的 `healthy` 只表示 HTTP 服务就绪，不表示这些检查或真实播放已通过。

本命令模拟播放器事件，不启动本地播放器，不能代替网页接管、Electron IPC、播放器视频画面与轨道切换的人工验收。它也不覆盖 Plex 云端账号、已认领服务器、代理子路径、跨网络访问、硬件转码或各平台安装包；当前验证范围集中于 [架构文档](architecture.md#验证边界)。

### Electron 验收

运行 `pnpm integration:app` 后，对受影响的服务器检查原生播放／继续播放按钮是否启动选定的本地播放器，网页是否保持浏览状态，播放浮窗是否能暂停、跳转和停止。停止后确认服务器显示继续观看，再次播放从保存的位置恢复；打开第一集检查下一集和字幕／音轨选择。

修改 `electron/` 后关闭测试应用并重跑该命令，确保主进程、预加载和渲染端使用最新构建。记录所用服务器版本、操作系统、播放器和实际通过的步骤；没有操作过的项目保留为未验证。

### 状态、重置与多份检出

```sh
pnpm integration:status
pnpm integration:down
pnpm integration:reset
```

`integration:down` 停止并移除本项目容器和网络，保留命名卷及测试应用配置。`integration:reset` 还会删除本项目命名卷、认证状态、报告和测试应用配置；下次 `integration:up` 重新生成。先停止播放，并通过应用菜单或托盘退出 `integration:app`，再停止或重置服务器。命令只接受 `freebo-integration` 或 `freebo-integration-<后缀>` 的项目名，重置不会操作其他 Compose 项目或日常应用数据。镜像缓存保留以加快下次启动。

端口冲突、并行检出或测试另一组镜像时，可复制 [环境示例](../integration/.env.example) 为 `integration/.env`，修改项目名、端口或镜像，再执行启动命令。脚本从 Compose 实际解析结果取得地址，避免配置和检查使用不同端口。每个项目的本地状态与应用目录分别隔离。

首次拉取失败或初始化失败时，先检查命令输出与 `integration:status`；需要查看服务日志时运行 `docker compose -f integration/compose.yaml logs <服务名>`。若自己更改了测试账号密码或媒体库结构，使用 `integration:reset` 恢复基线。Docker 和媒体服务器日志可能含测试认证信息，不将完整日志或 `state.json` 纳入 Git。

集成测试按相关改动手动运行，不加入每次提交的 prek 或 `pnpm check`，也没有自动加入 CI。无图形环境可执行自动检查，但不能声称完成本地播放器验收。

## 打包与发布

`pnpm package` 构建应用并使用 electron-builder 生成当前平台产物，输出至 `release/`。升级机制与支持范围见 [架构文档](architecture.md#构建与升级)。

Jellyfin 插件版本、来源和本机离线包的构建方法见 [Jellyfin 插件目录](jellyfin-plugins.md)。

[GitHub Actions](../.github/workflows/ci.yml) 对外部 fork 的 Pull Request 执行三平台检查；普通分支推送及仓库内的 Pull Request 不重复检查。推送 `v*` 标签后构建安装包并创建草稿 Release，标签须与 `package.json` 版本一致。

本仓库公开 Releases 只发布应用版本，标题统一为 `Lllllvlv vX.Y.Z`，其中版本与标签一致。CI 新建草稿时设置此标题；发布者检查标题后再手动发布。草稿正文先按实际构建平台列出安装版、便携版及 `SHA256SUMS.txt` 校验入口，使用当次构建的真实附件文件名，再列面向用户的更新内容；不要改写历史版本的下载地址。`Latest` 只指向已验收的稳定应用版本。插件资源保存在独立 `plugin-archives` 分支，不单开插件 Release；固定来源、逐文件摘要和对应源码见 [Jellyfin 插件目录](jellyfin-plugins.md)。

发布时保留安装包、ZIP、blockmap、`latest*.yml` 和校验和。macOS arm64/x64 在同一次 builder 调用中生成，共用一份更新元数据。Windows 安装版检查已发布的稳定 Release，草稿不触发更新。发布正文使用中文，先列真实下载链接，再写更新内容、旧版升级风险和验证边界。同步维护 CHANGELOG.md，客户端从中展示正式版记录。

### Windows 累积补丁

补丁以含加载器的 Windows 安装版为基础。公开的 `v1.2.5` 未启用更新，仅内部验证底版 `dd33d78` 在相同版本号下具备加载能力。公开用户需要手动安装一次含加载器的新正式版。不要重打旧标签改变其含义。客户端行为见 [构建与升级](architecture.md#构建与升级)。

| 变更                                                                   | 交付方式                                                                                                    |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| 适配当前底版的主进程业务代码、预加载、前端 JS、HTML、CSS               | 发布累积补丁，保持应用版本号不变                                                                            |
| Elysium 预设、既有画作和 Nightreign 角色图                             | 按 [Elysium](elysium.md) 或 [Nightreign](themes.md#nightreign) 的发布流程更新独立资源分支，无需重新打包应用 |
| Electron、加载器、依赖、安装器、图片字体、内置插件等随安装包分发的资源 | 纳入正式版计划，不能仅通过补丁交付                                                                          |
| 数据格式变化                                                           | 先确认跨号读取和回退是否可行。会使旧程序无法读取或导致重置的变更应单独设计并验收                            |
| 仅文档、维护说明                                                       | 只同步源码                                                                                                  |

**日常发布**

1. 在源码版完成变更和对应验收，对比目标底版确认运行时与资源兼容。只提交本次改动，将源码推送到 `main`。从对应提交构建，避免夹带未提交代码。每个编号包含整套可更新代码，用户即使从未安装过中间补丁也能直接安装最新编号。
2. 本机签名时先读取远端 `hotfix` 分支，在与应用构建分开的目录准备该分支的最新内容。执行 `pnpm build`，再执行 `pnpm hotfix <补丁分支目录> "更新说明"`。脚本按输出目录内同版本最高编号加一。将新包 `vX.Y.Z/P序号.bin` 与同目录 `latest.json` 一次提交，消息记录源码提交号，再正常推送。若远端已更新，重新同步并重新签名，禁止覆盖已有编号。预览目录的编号与远端无关。
3. 对已包含加载器的正式标签，也可在配置好签名密钥后，从 `main` 手动运行 [Publish Windows hotfix](../.github/workflows/hotfix.yml)。工作流比对底版标签后构建和发布。公开 `v1.2.5` 标签不满足此条件，该阶段使用本机签名。
4. 从客户端使用的 GitHub Raw 地址回读清单和补丁，确认编号、签名和内容与构建一致。汇报底版、编号、源码提交、可见变化及未验证项。由用户在安装版更新并反馈。发现问题时可手动回退，维护者从可用代码发布更高编号的修复包，避免已安装或已跳过该编号的客户端无法恢复。

**签名与预览**

公钥位于 `electron/hotfix-key.json`。签名脚本读取环境变量 `HOTFIX_PRIVATE_KEY` 或已忽略的本机 `artifacts/private/hotfix.pem`。私钥应在安装目录和仓库之外另行安全保管，不能只依赖本机工作区中的副本。Actions 使用同名仓库 secret。仅在全新项目初始化时使用 `pnpm hotfix keygen`，更换公钥需新正式版。

本机预览执行 `pnpm build` 后运行 `pnpm hotfix release/hotfix-preview "更新说明"`，不会上传。包由 64 字节 Ed25519 签名和 gzip 压缩的 JSON 组成，版本、编号、说明和代码均在签名范围内。

**跨号说明与故障恢复**

发布脚本从同一底版上一份签名包读取历史，生成新包内的 `dist/patch-history.json` 和纯文本摘要。自 v1.2.6 起，`latest.json` 提供编号、字节数和预览摘要，供下载前查看。客户端只下载最新包。「关于」页按编号倒序显示该底版的发布记录，包括未逐次安装的编号。支持筛选的界面只提示高于当前编号的更新说明，旧界面可能显示完整摘要。

需要撤回有问题的代码时，先确认目标补丁可读取现有用户数据。在同步好的补丁分支目录执行 `pnpm hotfix <补丁分支目录> "问题说明与恢复范围" P2`（示例恢复来源为 P2），或在工作流的 `restore` 中填写相同编号。脚本校验来源签名及底版，复用其业务代码，以更高编号重新签名并保留记录。按正常流程推送和回读。客户端需再次检查更新并重启后才会切换，已经下载的坏包无法远程即时取消。若恢复源不含后续必要修复，改从源码修复并发布新补丁。

### mpv Cinema 独立更新

运行原理见 [播放器管理](architecture.md#mpv-cinema)。用户在 Windows x64 版的「设置 → 播放器」点击 **mpv Cinema → 安装播放器**，然后点选该行作为默认播放器。已配置其他播放器时保留原默认项。后续在同一行检查更新，点击「管理」可安装、重编译或移除 AI 组件，也可回退和卸载。补丁安装需要重启 Lllllvlv，播放器更新在下次开播生效。

**两个发布通道**

| 改动                                                         | 发布位置                                                                                                                                                  |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 播放器内核、便携配置、脚本、着色器及当前安装器支持的依赖版本 | [mpv-cinema 主分支](https://github.com/gok2023/mpv-cinema) 提交源码，再向其 [updates](https://github.com/gok2023/mpv-cinema/tree/updates) 分支发布 `M<n>` |
| Lllllvlv 管理界面、IPC、清单格式或 AI 安装布局与编译方法     | 先按 [Windows 累积补丁](#windows-累积补丁) 交付客户端支持，核实旧客户端能安全处理新清单                                                                   |
| 加载器、应用依赖或随应用打包的资源                           | 列入正式版计划，由用户决定发布                                                                                                                            |

**维护者发包**

1. 先核对两仓库的工作树、分支和远端。播放器源码需为干净检出，已在主分支发布。按播放器仓库的 `AGENTS.md` 复查原始来源和实机效果。只把可公开的配置、脚本放入白名单。上游版本、固定 URL 及 SHA-256 记录在播放器的 `tools/sources.json`。核对下载来源后再更新散列。
2. 另检出 `updates` 分支并快进到最新提交。准备独立的私有下载缓存，可复用同名、哈希一致的上游文件。不要把缓存、密钥或当前正在使用的安装目录作为清单输出目录。下列命令从 Lllllvlv 源码根目录运行，示例目录均需替换为自己的绝对路径。

```powershell
$player = 'D:\work\mpv-cinema'
$cache = 'D:\work\private-mpv-downloads'
$channel = 'D:\work\mpv-updates'
git clone --single-branch --branch updates https://github.com/gok2023/mpv-cinema.git $channel
git -C $channel pull --ff-only origin updates
node scripts/mpv-cinema.mjs $player $cache $channel "本次播放器改进说明"
git -C $channel status --short
```

3. 签名脚本读取已提交的配置和上游清单，缺少依赖时通过 HTTPS 获取原件。完整准备会包括可选 AI 的大文件。它会校验依赖，提取并计算基础文件散列，核对上一版清单和归档，用既有受控补丁私钥按独立消息前缀签名，生成下一个编号。密钥只通过本机 `artifacts/private/hotfix.pem` 或进程环境 `HOTFIX_PRIVATE_KEY` 提供。禁止打印、复制到发布目录或上传。预览使用单独的目录，预览编号不参与正式续号。
4. 在隔离数据目录验证基础安装、开播、升级、回退、改动文件保留与卸载。改了 AI 布局或模型时再做对应本机编译和推理验证。限制下载时可以用已校验的缓存及 HTTPS HEAD 核对来源，并记录实际边界。检查 `win32-x64/M<n>.json` 与 `win32-x64/latest.json` 字节相同，逐项审查新增内容。签名只证明发布者，不能替代白名单和隐私审查。
5. 只提交该编号归档和 `latest.json`，中文提交说明写明播放器源码短提交号，普通推送至 `updates:updates`。若远端抢先发布，从其最新清单重新续号，禁止强推或覆盖已有编号。用客户端的 [GitHub Raw 地址](https://raw.githubusercontent.com/gok2023/mpv-cinema/updates/win32-x64/latest.json) 和同目录编号归档回读，比对字节并由客户端验签，复核显示的版本和更新说明。不要创建应用标签或 Release。
6. 发布错误时用更高的 M 编号重新签发已验证的配置。已安装用户可以离线回退一次。仅推送播放器 `main` 或只发布应用 P 补丁均不会替换已安装的 M 版本。

### Windows 正式升级

**实现范围**　保持 `appId` 和安装身份稳定。NSIS 根据注册信息查找安装范围及目录，升级时可能先运行旧卸载器。默认保留应用数据的参数无法保护安装目录内的自定义数据、源码或其他文件。应用通过 `Freebo-data-location.json` 定位实际数据目录。

应用内正式版重启前和 [NSIS 安装与卸载入口](../resources/installer.nsh) 共用 [Windows 只读检查](../scripts/windows-install.ps1)。手动升级核对当前用户及整机注册项、原目录、卸载器和程序文件版本。识别同版修复、升版确认与降级阻止。静默模式也检查路径。登记缺失或冲突、用户数据位于安装目录、根目录混用或检查无法完成时停止。先处理报告的问题，不直接删除旧安装或改写注册表。`resources` 和 `locales` 属于程序保留目录，不能存放个人文件。

应用内检查可随业务补丁交付。Setup 和卸载器保护只在包含新脚本的后续安装包生效，旧版独立安装程序不受补丁控制。新安装器也不能替代用户数据备份或保证断电后自动恢复。

**正式发布前验收**　构建成功与只读检查通过均不能替代实机安装验收。以下场景需在隔离 Windows 环境验证。

| 场景                                     | 预期结果                                                                                                                                                                                           |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 首次安装、手动升版、同版重装、低版本安装 | 首装正常引导。已安装时核对应用标识、实际程序版本、安装路径和安装范围。升版显示当前版本、目标版本、原路径及保留数据说明，允许取消。同版提供修复，默认阻止降级                                       |
| 注册信息失效、卸载器缺失或目录混用       | 识别登记路径与磁盘的差异。调用旧卸载器前检查原路径和目标路径，无法保证保留用户文件时中止并给出处理指引。只修改新卸载器无法保护首次升级                                                             |
| 应用内正式版更新                         | 用户确认重启后复用同一份安装前检查，避免重复询问。遇到不安全目录时在退出前给出可操作的提示，静默模式也不能绕过保护                                                                                 |
| 数据与回退                               | 在隔离环境分别覆盖默认、外置和安装目录内的自定义数据路径。成功升级后核对位置指针、服务器、登录分区、凭据可读性、播放器设置及观影档案。取消或失败保持原程序和数据可用。不得使用生产资料做破坏性演练 |
| 跨正式版                                 | 新版内置已验收的小更新，按新底版独立编号。旧补丁不加载。验证从旧底版与带补丁的旧版升级，并验证新正式版可接收自己的补丁                                                                             |

正式版由维护者决定发布时机。先验证草稿附件和以上适用场景，记录通过项和剩余风险，再将已验收版本设为 Latest。正式版有问题时暂停推广，发布更高版本号的修复，不覆盖历史标签或附件。

### 历史标签重打包

需要重新打包已有标签时，从 `main` 手动运行 [Check and package](../.github/workflows/ci.yml) 并指定 `release_tag`。工作流检出该标签并校验应用版本，使用该标签的源码与当前工作流配置生成产物，无需移动版本标签。`v1.2.4` 的原脚本指向已撤下的插件资源 Release；当前工作流仅在手动重打该标签的 Windows 作业中下载不可变归档，核对旧标签的 bundle 摘要并预置 payload，再由旧标签打包钩子逐文件校验。直接从旧标签启动旧工作流没有此预置步骤。macOS 仅在对应 secret 非空时设置签名与公证环境变量；未配置时生成未签名安装包。

### v1.2.4 历史标签本地重打包

检出 `v1.2.4` 到独立干净目录。取得 [插件资源归档](jellyfin-plugins.md#发行资源与源码索引)中的原始 `jellyfin-plugins-windows-20261121.zip`，先核对其 SHA-256 为 `7a67a20e89fe430cbe48226396a024649527aa90edf1d7fcd27cc51be8188048`。将 ZIP 解压到该检出的 `resources/jellyfin-plugins/payload/`，保持 ZIP 内每个插件目录和文件的原始层级。此目录被 Git 忽略。导入入口 `pnpm jellyfin:import-plugins <Jellyfin plugins 目录>` 也可生成 payload，但需要一个同时包含目录清单中所有锁定版本的插件目录，不能用只有当前 12.x 构建的生产目录替代。预置后用 `node --input-type=module -e "import {loadPluginAssets,localPayloadDir} from './scripts/jellyfin-plugin-assets.mjs'; await loadPluginAssets(localPayloadDir,false)"` 核验全部文件，再执行 `pnpm package`。旧标签的 Windows 打包钩子默认优先读取本地 payload；设置 `FREEBO_PACKAGE_LOCAL_JELLYFIN_PLUGINS=1` 也可，值为 `0` 则会跳过插件打包。以上只说明历史源码的本地重打包入口，不改变旧标签，也不证明跨平台构建或签名。

macOS 签名与公证使用 GitHub Actions secrets：

- `MAC_CSC_LINK`：Developer ID Application 的 P12 证书；`MAC_CSC_KEY_PASSWORD`：证书密码。
- `APPLE_ID`、`APPLE_APP_SPECIFIC_PASSWORD`、`APPLE_TEAM_ID`：公证凭据。

流水线已接入这些变量，是否已配置及签名安装行为仍需实际验收。本地检查未签名 ZIP 可运行：

```sh
pnpm exec electron-builder --mac zip --arm64 --x64 --publish never --config.mac.identity=null
```

此检查验证打包和更新元数据，不能作为 macOS 自动安装验收。

容器配置参考 [Emby 镜像说明](https://hub.docker.com/r/emby/embyserver)、[Jellyfin 容器文档](https://jellyfin.org/docs/general/installation/container/)、[LinuxServer Plex 镜像说明](https://docs.linuxserver.io/images/docker-plex/)，卷和清理行为参考 [Docker Compose 文档](https://docs.docker.com/reference/cli/docker/compose/down/)。
