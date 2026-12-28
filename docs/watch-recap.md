# 观影回顾

## 从一次观看出发

从「设置 → 统计」选时间范围，也可以先选某天、某部剧或一个媒体库，再点「观影回顾」。默认从这段时间最早的一幕开始。回顾随统计快照更新，无需另外生成文件。没有真实开播时间时入口不可用。已补录时长仍保留在原有统计中。

| 操作                   | 看到的变化                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| 按日期                 | 日期线从最早一幕排到最近一幕，空隙体现两个开播时间的距离。单日范围以时分标注两端。                                        |
| 折成一天               | 日期线上的点移到 24 小时表盘，当前作品保持选中。按本地时刻排序，同一分钟再按日期排列。                                    |
| 同一刻                 | 仅在不同日期有相同开播时分时出现。点表盘下的另一部作品，回到当时的日期。                                                  |
| 再相逢                 | 同一作品跨日出现时，可以按日期互相跳转。剧集按系列 ID 识别，换季仍属于同一部。                                            |
| 拖动、方向键、自动翻页 | 在日期线或表盘上定位，左右键逐幕查看。点击底部播放键开始，每幕约 4.8 秒，到末尾停止。窗口失焦或页面隐藏时暂停。Esc 退出。 |
| 海报、片名             | 海报按需读取。片名模式可完全离线浏览。不保存图片到偏好设置。                                                              |

同一作品或同一时刻在一天内只选一个代表开播点做跨日连接。时间轴最多绘制 480 个样本点，当前位置单独绘制，键盘、前后按钮、拖动定位与幕数使用完整列表。自动翻页由用户主动开始。没有视频生成、音轨或后台轮播。

## 六种阅读节奏

每一款都用同一组开播事实。换风格保留当前作品、时间轴和片名偏好。图形由 [RecapArt](../src/components/statistics/RecapArt.tsx) 绘制，字体回退到系统字体，不额外安装资源。

| 系列 | 画面与转场                                                                                 | 借鉴的作品或方法                                                                                                                                                  |
| ---- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 夜航 | 墨青海面、浅金星轨和细相框。画面轻微上移显影，背景保持静止。                               | [Scatter.FM](https://www.markhansen.co.nz/scatter-fm/) 将日期和一天中的时间用于回看个人历史。这里让同一组点在日期线和表盘之间移动。                               |
| 长卷 | 图在左，时间留在右。纸色和水墨远山之间，画面从右向左展开。纯片名时短汉字和假名标题可竖排。 | 大都会博物馆对[中国手卷](https://www.metmuseum.org/essays/chinese-handscrolls)的介绍强调逐段展读。文字方向参考 [W3C 中文排版需求](https://www.w3.org/TR/clreq/)。 |
| 首映 | 朱红与炭黑分区，以醒目的斜切日期和快速切面换幕。                                           | Pentagram 的 [2013 圣丹斯电影节视觉](https://www.pentagram.com/news/sundance-film-festival-2013)用强方向性图形组织画面。                                          |
| 花信 | 剪纸花叶围住画面边缘，暖色纸框仅轻微倾斜，时间保持水平。                                   | [Marimekko 的花卉设计访谈](https://www.marimekko.com/eu_en/journal/how-the-unikko-pattern-was-born)启发了大色块和有机轮廓的处理。                                 |
| 星庭 | 拱门框景，孔雀绿配黄铜色，八角星格纹只在周围重复，作品从中心展开。                         | 大都会博物馆介绍的[伊斯兰艺术几何纹样](https://www.metmuseum.org/essays/geometric-patterns-in-islamic-art)展示了方形、星形与重复构图的关系。                      |
| 留白 | 无背景插图。细竖线隔开时间和左对齐的作品，短促淡入，尽量保留空白。                         | [原研哉谈留白](https://www.muji.com/my/flagship/huaihai755/archive/hara.html)强调给使用者留下发挥空间。                                                           |

回顾允许不同书写习惯共存。原片名保留 Jellyfin 的原文，混排数字、拉丁字母和较长标题沿用横排。阿拉伯文、希伯来文等借助 `bdi` 隔离书写方向，避免日期和集号改变位置。[W3C 双向文字标记](https://www.w3.org/International/articles/inline-bidi-markup/)介绍了未知方向文本的处理。地域风格由用户选择，不根据作品语言推断用户文化或自动套用节庆。

长卷在公历日期和准确开播时间旁加一行农历与时辰。农历通过系统 `Intl.DateTimeFormat` 的中文农历格式读取，保留闰月，系统不支持时改用星期。时辰按[香港天文台的十二地支时段表](https://www.hko.gov.hk/sc/gts/time/stemsandbranches.htm)转换。23 点和次日零点同属子时，统计日期仍按本地午夜分日，跨日开播的判断不变。

## 日常操作与回顾动效

[Rewindarr](https://github.com/RaunoT/rewindarr)的自选时段故事和 [Spotify Wrapped 动效设计](https://engineering.atspotify.com/2024/1/exploring-the-animation-landscape-of-2023-wrapped)提供了两个可借鉴的思路。一是从真实播放记录组织个人经历，二是让数据的位置变化承担叙事。回顾沿用 [Carbon 的动效分层](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview)，较明显的动效只用于时间轴变换和换幕。系统偏好减少动态效果时直接切换。

剧集进度把「筛选统计」和「打开详情」做成同级原生按钮。箭头常驻，文字和箭头都可点击。原始主题沿用强调色，Slate 用浅底圆角，Elysium 用细底线，Nightreign 用浅色箭头，Death Stranding 用窄竖线。悬停与键盘聚焦时补下划线和底色，焦点有外框。视觉提示参考 [Fluent 2 链接状态](https://fluent2.microsoft.design/components/web/react/core/link/usage)。打印保留观看进度，隐藏交互装饰。

## 片名、图片和打开详情的边界

1. 常规同步已经从 Jellyfin 获取 `Name`、`Id`、`SeriesName`、`SeriesId`、`ParentIndexNumber` 和 `IndexNumber` 等字段。回顾直接使用[统计页面](../web/watch-statistics.js)已筛选的活动。开播日期由 Playback Reporting 的有效记录提供。点击回顾不触发同步、遍历服务器目录或查询第三方海报服务。
2. [主进程](../electron/core/watch-items.ts)在提供统计快照时生成临时可用条目表。请求限定到应用当前服务、登录用户、统计页面和最近目录。渲染层不能提供服务器地址、凭据或任意图片路径。用户切换或退出时清空临时范围，离开统计页取消未完成的请求。
3. 选中约 180 毫秒才向当前 Jellyfin 请求 `GET /Items/{id}/Images/Primary?maxWidth=440&maxHeight=660&quality=85`。电影用电影 ID，剧集先用系列 ID，只有系列主图返回 404 才用当前季的 ID 重试一次。两者都无图、超时、离线或返回无效内容时保留片名。图片参数见 [Jellyfin ImageController](https://github.com/jellyfin/jellyfin/blob/master/Jellyfin.Api/Controllers/ImageController.cs#L410-L452)。
4. [取图组件](../src/components/statistics/usePoster.ts)为本次打开保留至多八个结果。单张响应限 1 MiB，只接受 JPEG、WebP、PNG 和 AVIF。快速翻页丢弃过期响应。切换风格复用当前图，关闭释放本次使用的内存缓存。仅风格和呈现方式写入本地偏好。沿用 [Electron 服务会话](https://www.electronjs.org/docs/latest/api/session#sesfetchinput-init)的 HTTP 缓存策略，Jellyfin 也可能缓存缩放结果，不能保证磁盘占用绝对为零。
5. 仅点击详情时请求 [Jellyfin 的单条目接口](https://github.com/jellyfin/jellyfin/blob/master/Jellyfin.Api/Controllers/UserLibraryController.cs#L76-L116)，核对 ID 和类型。优先用条目返回的远端 ServerId，缺失时从该服务的 `System/Info/Public` 获取。沿用播放浮窗的条目地址生成与内置服务页。跳转只打开电影或剧集详情，不调用播放、标记已看或写入进度。

## 手动核对

- 从第二页选择剧集，点进度格筛选，再点右下角详情。回到统计，确认页码、筛选和折叠状态。
- 选活动较多的一段时间，观察日期线折成表盘、同分钟跨日跳转和连续同季的合并。选择仅有补录的范围，确认不会凭空生成开播时刻。
- 海报模式快速拖动后停住，检查是否只显示所选作品。切换纯片名、六种风格和减少动态效果。留意长标题、混排文字、窄窗口与缺图时的布局。
- 切换账号或离开统计，确认旧回顾与未完成的详情跳转不会跟到新页面。
