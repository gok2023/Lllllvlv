# 视觉主题

新主题的构图、留白、侧栏取景和实机验收见[主题设计指南](theme-design.md)。

Lllllvlv 自有界面的视觉主题由 `settings.visualTheme` 保存，独立于 `settings.theme` 的系统／浅色／深色选择。默认 `original` 保留 [界面设计](design.md) 的 Original 规范；`slate` 是展示主题机制的简易示例；`elysium` 使用五张本地画作。`nightreign` 和 `death-stranding` 支持独立获取主题资源。未知主题 ID 在读取设置时只回退为 `original`，其余设置继续保留。

## 实现边界

- `src/shared/visual-themes.ts` 是主题 ID、显示名和原生窗口配色的静态注册表。增加主题时同步新增 `src/themes/<id>/style.css` 的浅色与深色语义变量，并由 `src/style.css` 导入。设置 IPC 从注册表读取允许值。主题不拥有业务状态或调用 IPC。
- `src/App.tsx` 在主窗口、选服务窗口和播放浮窗的 React 根节点设置 `data-visual-theme`。既有 `.dark` 类仍根据应用外观与系统偏好独立决定。Tailwind/shadcn 的颜色与圆角工具通过语义 CSS 变量取值；少量展示性插槽可用主题变量，例如首页标题背景。Original 的插槽值为空。
- Electron 主进程取注册表中的背景、卡片和标题栏颜色。原生浏览器外壳的固定 88px 高度、网页视图边界和 IPC 保持原有职责。主题样式不进入媒体服务器 `WebContentsView`。
- 本地统计页面 `web/统计页面.html` 经 Vite 输出为 `watch-statistics.html`，由 `StatisticsFrame` 的同源 iframe 加载。父组件通过白名单 `visual-theme` 消息同步视觉主题、根据根节点 `.dark` 状态解析出的实际外观，以及 Elysium 当前画作的材质、Nightreign 学者画作或 Death Stranding 的克利福德画作与标题字体的本地协议地址。iframe 就地更新样式，保留统计数据与筛选状态；统计 RPC 继续使用原有通道。
- `web/watch-statistics-theme.css` 定义统计页的 Original、Slate、Elysium、Nightreign、Death Stranding 屏幕配色和白底打印配色，Vite 开发服务与构建均提供该文件。Elysium 在两种外观下均使用深色半透明阅读表面，深色外观进一步压低材质亮度。透明 iframe 让父窗口的共享画作透出。

## 扩展接口

注册表的 `VisualThemeDefinition` 要求显示名和浅／深两套 `NativeThemePalette`，后者分别提供 `background`、`card`、`tab`、`symbol`。可选 `backgrounds` 为静态预设表，包含文件相对路径、焦点、遮罩及三类材质色；`defaultBackground` 指明缺省画作。`settings.visualBackground` 保存背景 ID；未知 ID 在读取时独立回退，当前缺省为 `skyline`，主题切换不会清除选择。渲染端 `ThemeSlots` 的 `HomeTitle` 与 `HomeLayout` 可选；后者只接收标题、说明、操作、内容和页脚节点，不接收服务器、播放器或导航对象。

| 令牌                                                                                                            | 用途                                                              |
| --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `--background`、`--foreground`、`--card`、`--primary` 等                                                        | 现有 shadcn/Tailwind 语义颜色                                     |
| `--theme-font-body`、`--theme-body-size`、`--theme-title-size`、`--theme-subtitle-size`、`--theme-control-size` | 字体与文字层级；局部实用类仍可覆盖                                |
| `--theme-body-leading`、`--theme-title-leading`、`--theme-heading-tracking`                                     | 行高与标题字距                                                    |
| `--theme-section-space`、`--theme-density`、`--radius`                                                          | 区块间距、展示密度与圆角；固定结构尺寸仍由组件决定                |
| `--theme-card-shadow`、`--theme-home-decoration`、`--theme-material-image`                                      | 阴影、材质图像与展示装饰；Original 值为空；图像令牌预留给展示插槽 |
| `--theme-motion-fast`                                                                                           | 快速状态过渡                                                      |

新增主题时，先在 `src/shared/visual-themes.ts` 注册 ID、名称和两套原生颜色；在 `src/themes/<id>/style.css` 定义浅／深 CSS 变量，并从 `src/style.css` 静态导入。若需要不同的展示结构，在 `src/themes/registry.tsx` 加入只接收展示数据的可选插槽；未加时沿用 Original 展示。设置页从注册表生成选项，IPC 的 ID 校验也从注册表生成。检查两种外观、主窗口与两个浮窗、重启后的设置读取及未知 ID 的回退，并确认网页视图边界和业务行为无变化。

内置背景预设文件放在 `public/themes/<id>/backgrounds/`，路径在注册表中相对 `index.html` 声明。渲染端只将当前选中的图像 URL 写入 CSS 变量；切换主题时清除该组变量。预设可以设置 `position`、`mask`、`artTint`、`contentTint`、`controlTint`、`foreground`、`mutedForeground`；三类表面的填充、边线、局部模糊和静态纹理由 `.theme-surface-art`、`.theme-surface-content`、`.theme-surface-control` 消费。Elysium 安装后优先使用[主题分支的签名预设和本地缓存](elysium.md)，未安装时沿用内置预设。资源缺失时主题仍可显示纯色底面，但绘画效果缺失。

Elysium 主窗口在 BrowserShell 的持久背景层绘制当前画作，首页、快速配置、设置与统计共享该层；页面级表面只提供局部染色和可读性。设置布局在整页背景层复用所选画作的横向遮罩，侧栏和内容面板以半透明材质透出连续渐变。设置侧栏宽度由 `--settings-sidebar-width` 同时控制网格和常驻统计 iframe，默认展开，子路由切换时保持状态。首页欣赏模式是仅覆盖渲染窗口的临时图层，单击或 Esc 退出，不改变路由和原生网页视图几何。独立浮窗只使用主题深色表面，不复制画作。

## Nightreign

Windows v1.2.6 安装 P2 或更高补丁并重启，在「设置 → 关于 → 主题更新」的 Nightreign 下检查并获取主题，再点击「应用主题」。也可在「设置 → 通用 → 视觉主题」选择 Nightreign。画作由当前界面和侧栏状态决定，不提供角色选择器，不修改 `visualBackground`。主页的欣赏按钮同时展示十幅完整画作，单击或 Esc 返回。服务器网页保持原样。

本主题使用 [GHONZ](https://ghonz.artstation.com/) 的 Exalted Remembrance Aspect Collection 展示图。下表为本主题的设计取舍，角色资料参考[游戏介绍](https://en.bandainamcoent.eu/elden-ring/elden-ring-nightreign)及[学者与送葬者介绍](https://en.bandainamcoent.eu/elden-ring/news/elden-ring-nightreign-meet-the-new-nightfarers-scholar-and-undertaker)。

| 位置   | 角色与画作来源                                                                                                 | 视觉处理                                                                                                                                 |
| ------ | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| 主页   | [追踪者](https://ghonz.artstation.com/projects/NqLvKJ)与[女爵](https://ghonz.artstation.com/projects/rlGQde)   | 双人画作留在列表外，服务行悬停或键盘聚焦时显出金色刻线与冷蓝色高光                                                                       |
| 侧栏   | [守护者](https://ghonz.artstation.com/projects/3EGvmv)与[铁之眼](https://ghonz.artstation.com/projects/wrV8w9) | 展开时显示守护者半身像，收起时显示铁之眼头肩近景。画面边缘淡入页面底色，悬停或键盘聚焦时提亮，点击或按 Enter 查看全图，点击或按 Esc 关闭 |
| 服务   | [无赖](https://ghonz.artstation.com/projects/gReLmQ)                                                           | 航海者对应不同媒体库的入口，暗红色从人物一侧延伸至列表下沿                                                                               |
| 播放器 | [执行者](https://ghonz.artstation.com/projects/x30mAr)                                                         | 执行者和左上方的兽首一同入画，按面板外的可用宽度缩放                                                                                     |
| 通用   | [隐士](https://ghonz.artstation.com/projects/Gvry2N)                                                           | 以魔力调和呼应组合应用偏好                                                                                                               |
| 统计   | [学者](https://ghonz.artstation.com/projects/oJaxy4)                                                           | 学者固定在统计页底层，宽屏左侧展示人物，数据区局部磨砂，打印沿用白底                                                                     |
| 诊断   | [送葬者](https://ghonz.artstation.com/projects/x3GER1)                                                         | 宽屏左侧保留人物轮廓，右侧按目录、连接与播放等分组显示诊断信息                                                                           |
| 关于   | [复仇者](https://ghonz.artstation.com/projects/XJRay3)                                                         | 用追忆意象串起版本沿革                                                                                                                   |

主页、设置和服务器标签共用无图的石墨灰顶栏，当前标签保留浅金细线。Windows 窗口控制区与标签栏同色。外壳保持 88px，不修改服务器网页。

宽屏下，播放器和关于页将人物放在左侧，服务和通用页将人物放在右侧。短面板按 3∶5 分配上下余量，长表自然从上向下排布。原画边缘的笔触在面板一侧逐渐变淡，局部色光与人物呼应。窗口窄于 1100px 时，设置表单上方保留人物近景。统计页在自身窗口内单独适配。

### 获取与发布

T1 包含十幅 1440 × 1800 WebP。应用仅在手动检查和获取时访问 [themes 分支](https://github.com/gok2023/Lllllvlv/tree/themes/nightreign)。客户端校验 Ed25519 清单签名及每幅画的 SHA-256 后，使用用户数据目录下的 `themes/nightreign/` 缓存。所有页面和统计 iframe 使用同一份本地画作。未下载时显示基础配色，开发预览可使用本地同名文件。

按 [Elysium 发布流程](elysium.md#发布主题)准备最新的独立主题分支目录。将十张按英文角色名小写命名的 WebP 放到 `public/themes/nightreign/`，执行 `node scripts/theme.mjs <主题分支目录> "更新说明" nightreign`。仅向 `themes` 分支提交 README、签名清单和新画作，保留旧版本资源。原图不进入 main 或软件补丁。新增角色或改变界面布局需更新应用代码。

按维护者确认的条件，画作使用去水印版本，署名与原作链接见 GitHub 主题更新说明。插画版权归 [GHONZ](https://x.com/ghonz_art) 所有，游戏及角色权利归各自权利人所有。仅限非商业使用。

## Death Stranding

Windows v1.2.6 从 P6 起支持基础主题。要显示高清细节，先在「设置 → 关于 → 软件更新」安装 P7 或更高补丁并重启，再到「主题更新」的「死亡搁浅」一栏检查并获取 T2。已经使用该主题时，下载完成即生效，保留当前背景。首次使用需选好背景并点击「应用主题」。也可在「通用」切换背景。未下载时保留基础配色和常规字体，主题选项下方提供获取提示。

主页仅提供雪坡 · 掌印、空厅、冥滩、路标和避雨，默认 `ds-snow`。前三张保留原始截图和片名。雪坡上的手印来自独立的 `snow-tracks.svg`，后两张的双行片名由界面排版。右上角可欣赏完整画面，隐藏界面、额外片名和掌印。设置侧栏使用 `trace.svg`。展开和折叠侧栏均不改变原生网页视图的顶部边界。

T2 在主页和欣赏模式使用相同的七处局部修复，分别覆盖雪坡上的山姆和拖车、空厅的窗前人影和吊灯、冥滩的剪影和右岸、路标和附近草地、避雨的人物与装备。修复由 GPT 在云端完成，人物、衣料等细节可能与原图略有差异。五张底图沿用原始文件，片名、远景和景深保留。修复图按原图坐标随画面缩放，边缘渐隐。宽屏限制放大幅度，让山姆、货箱和片名留在画面内。

| 位置                    | 画面                                                                                     | 原始像素                 |
| ----------------------- | ---------------------------------------------------------------------------------------- | ------------------------ |
| 雪坡 · 掌印、空厅、冥滩 | 玩家截图，保留片名与原始 PNG                                                             | 各 2560 × 1600           |
| 路标                    | [Aosan](https://x.com/AOSANN123/status/1896515437762114021)                              | 3840 × 2160              |
| 避雨                    | [おしゃお](https://x.com/xiaoxiaoda/status/1899488849853558822)                          | 2048 × 1152              |
| 服务、播放器            | [Seren Sonlu](https://deathstrandingpc.505games.com/en/fan-art/page/4/) 的芙拉吉尔、山姆 | 2881 × 3768、2635 × 3447 |
| 通用                    | [Lucas Milner](https://deathstrandingpc.505games.com/en/fan-art/page/3/) 的雾景          | 3200 × 2132              |
| 统计、诊断              | Seren Sonlu 的克利福德、希格斯                                                           | 6271 × 4879、4866 × 4863 |
| 关于                    | [Julie.J](https://x.com/juliejey_/status/1753430687343067546) 的雨中牵手                 | 2048 × 1152              |

作者和出处集中列在此处及[主题分支](https://github.com/gok2023/Lllllvlv/tree/themes)。画作权利归各自权利人所有。应用内不叠加署名，人物画的右侧竖签保留在取景范围外。设置页的画面支持悬停或用 Tab 聚焦放大按钮，按 Enter、空格或单击打开。再次点击或按 Esc 返回。统计页在常驻 iframe 内展示，无单独放大按钮。

标题字体 `Lllllvlv Strands` 由 Noto Sans SC 改制并更名，使用 SIL Open Font License 1.1。六组 OpenType 字形分别用于主页标题、页面标题、次级标题、普通导航、选中导航和双行英文片名。细线直接从字形收笔处延伸。正文、地址、数据和输入框沿用常规字形。切换主题时主窗口和统计页同时卸载字形，打印样式保持原样。

### 获取与发布

T1 约 14.1 MiB，包含十一张原图、一个 WOFF2 字体及其许可文件。静态注册表 `strandingAssets` 明确每项的 ID 与文件名。仅五项主页预设进入背景菜单。客户端按主题校验 Ed25519 清单签名、文件名、长度和 SHA-256，全部下载成功后启用新清单。缓存位于用户数据目录的 `themes/death-stranding/`。离线重启复用已安装资源，重新检查可补齐缺失或损坏的资源。

T2 约 28.7 MiB。已有完整 T1 时只需增量获取 14.6 MiB。签名清单的 `backgrounds` 保留 T1 的 13 项，`details` 单列七张 PNG。P6 只读取基础资源。如果在 P6 上先获取了 T2，升级到 P7 后再检查一次主题更新即可补齐高清细节。缺失的局部在离线状态下显示原图。画面定位、遮罩和缩放规则只在客户端 `scenes.css` 中定义。

发布前准备最新的独立 `themes` 检出和一个独立素材目录。按 `strandingAssets` 和 `strandingDetails` 中的文件名平铺原图、修复图、字体与许可，执行 `node scripts/theme.mjs <主题分支目录> "更新说明" death-stranding <素材目录>`。脚本按原始字节发布图像和字体，许可文本统一使用 LF。仅向 `themes` 提交 README、清单与新增资源，保留旧资源。原图与字体不进入 `main`、安装目录或累积补丁。更新素材沿用原 ID 与文件名，布局、资源种类或菜单变化另发应用更新。

## 验证边界

主题扩展需在 Electron 中检查 Original 回退、五张画作、快速配置、设置、统计 iframe 与两个浮窗，并确认浏览器外壳 88px 及原生网页视图边界。隔离样例数据只能验证显示和交互；真实媒体服务器、播放器、统计同步与打印结果须在实际使用中验收。GPU 内存使用另行确认。
