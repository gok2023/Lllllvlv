# 观影回顾

## 从一次观看出发

从「设置 → 统计」选时间范围，也可以先选某天、某部剧或一个媒体库，再点「观影回顾」。默认打开「全景」。回顾沿用当前统计快照，无需生成视频。只有补录或估算时长时不会虚构开播时间，入口保持禁用。[统计契约](watch-statistics.md#观影回顾与条目跳转)说明了怎样把相邻几集合为一幕。

| 操作           | 看到的变化                                                                                                                                                   |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 全景           | 从最早一幕开始铺开。最多五张作品在前，较早的作品缩至下方。再次看到同一作品时，原卡片回到前排。                                                               |
| 看全貌         | 直接进入终章。海报按范围内首次开播顺序排成一面墙。剧集换季仍算一部。角标表示出现的幕数。每页最多 96 部，可翻页查看。                                         |
| 本年度         | 终章时间轴变成十二个月份。短线高度表示该月有开播记录的天数。悬停或聚焦某月，突出本页当月看过的作品，显示全月总数。点击回到当月第一幕。没有记录的月份不可点。 |
| 点海报         | 铺展途中打开该作品最近出现的一幕，终章打开它最早的一幕。「全景」保留原来的位置和页码。                                                                       |
| 逐幕           | 日期线从最早一幕排到最近一幕，间距体现开播时间的距离。单日范围以时分标注两端。                                                                               |
| 折成一天       | 日期线上的点移到 24 小时表盘，当前作品保持选中。按本地时刻排序，同一分钟再按日期排列。                                                                       |
| 同一刻、再相逢 | 不同日期有相同开播时分时出现「同一刻」。同一作品跨日出现时，可点「再相逢」跳转。每天仅取一个代表点做跨日连接。                                               |
| 海报、片名     | 同一套画面可以显示 Jellyfin 海报或排印片名。片名模式不请求 Jellyfin 图片，离线仍可读。                                                                       |
| 赏画           | 暂停播放，收起作品和遮罩，按原比例显示所选馆藏图、作者、年代、馆藏号和像素尺寸。可切换风格。点「返回回顾」或按 Esc 回到原位。                                |

[铺展顺序](../src/components/statistics/composition.ts)以第一幕、作品初次出现、月份变化和最后一幕为停留点。停留点超过 100 个时分组入场。终章始终保留全部作品的计数和分页。全景时间线把相近时刻合成至多 361 个刻度，逐幕日期线和表盘最多绘制 480 个样本点。拖动定位、方向键和前后按钮使用完整的幕列表。判定观看日期、相邻合并和播放时长的统计规则不变。

全景打开后自动铺展一次，也可暂停或重新铺展。系统偏好减少动态效果时直接显示终章并关闭动效。其他模式手动启动自动翻页，每幕约 4.8 秒。窗口失焦、页面隐藏或进入赏画时暂停。按 Esc 可关闭回顾。没有音轨、视频导出或后台轮播。

## 六种阅读节奏

每款风格使用同一组开播事实。换风格保留位置和片名偏好。选图来自[克利夫兰艺术博物馆的开放馆藏](https://www.clevelandart.org/open-access)和[大都会艺术博物馆的开放馆藏](https://www.metmuseum.org/hubs/open-access)。标题为中文展示名，原名和年代以馆方条目为准。保留原作题跋、印章和画幅边缘。

| 系列 | 馆藏原作                                                                                          | 文件尺寸    | 取景与动效                                                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 夜航 | 希德[《罗得岛的朱迪思角》](https://www.clevelandart.org/art/1970.161)                             | 3400 × 1891 | 月光和云隙留在海报上方，浅金线框标示当前作品。                                                                                       |
| 长卷 | 米友仁[《云山图》](https://www.clevelandart.org/art/1933.220)                                     | 3400 × 605  | 时间在右，作品从右向左排。画卷随开播时刻移动，参考[中国手卷的逐段展读](https://www.metmuseum.org/essays/chinese-handscrolls)。       |
| 首映 | 图卢兹-洛特雷克[《埃格朗蒂娜小姐的舞团》](https://www.metmuseum.org/art/collection/search/333988) | 1468 × 1156 | 朱红和炭黑斜切，剧场海报保持统一倾角。方向性构图参考[圣丹斯电影节视觉](https://www.pentagram.com/news/sundance-film-festival-2013)。 |
| 花信 | 梵高[《鸢尾花》](https://www.metmuseum.org/art/collection/search/436528)                          | 4000 × 3172 | 保留钴蓝花瓣和叶片，暖白纸框轻微旋转。                                                                                               |
| 星庭 | 尼沙普尔[《星形与六角形瓷砖饰板》](https://www.metmuseum.org/art/collection/search/449137)        | 1160 × 1956 | 孔雀绿与黄铜细框，作品从中央展开。参见[伊斯兰艺术几何纹样](https://www.metmuseum.org/essays/geometric-patterns-in-islamic-art)。     |
| 留白 | 圆山应举[《白鹭》](https://www.metmuseum.org/art/collection/search/49031)                         | 3732 × 3002 | 画面淡化为纸面，海报平排、短促淡入。参考[原研哉谈留白](https://www.muji.com/my/flagship/huaihai755/archive/hara.html)。              |

[馆藏表](../src/shared/recap-art.ts)只保存固定 HTTPS 地址、题录、文件大小和 SHA-256。打开回顾或切换风格时只请求当前一幅，先显示[内置底图](../src/components/statistics/RecapArt.tsx)，校验通过再淡入。赏画复用同一张图。馆方不可达、文件变动或超时仍可回顾，赏画页提供重试。

[主进程](../electron/core/recap-art.ts)通过 `elysium-art://recap/<sha256>.jpg` 提供白名单内的原作。请求不附 Cookie、来源页、片名、开播时间或 Jellyfin 认证信息，不跟随重定向。访问馆方会产生普通网络请求，沿用 Chromium 的 HTTP 缓存。图片不打进补丁，也不写入观影档案。

回顾允许不同书写习惯共存。逐幕长卷的短汉字和假名标题可竖排，参见 [W3C 中文排版需求](https://www.w3.org/TR/clreq/)。原片名保留 Jellyfin 的原文，混排数字、拉丁字母和较长标题沿用横排。阿拉伯文、希伯来文等借助 `bdi` 隔离书写方向，避免日期和集号改变位置。[W3C 双向文字标记](https://www.w3.org/International/articles/inline-bidi-markup/)介绍了未知方向文本的处理。地域风格由用户选择，不根据作品语言推断用户文化或自动套用节庆。

长卷在公历日期和准确开播时间旁加一行农历与时辰。农历通过系统 `Intl.DateTimeFormat` 的中文农历格式读取，保留闰月，系统不支持时改用星期。时辰按[香港天文台的十二地支时段表](https://www.hko.gov.hk/sc/gts/time/stemsandbranches.htm)转换。23 点和次日零点同属子时，统计日期仍按本地午夜分日，跨日开播的判断不变。

## 日常操作与回顾动效

[Rewindarr](https://github.com/RaunoT/rewindarr)的自选时段故事和 [Spotify Wrapped 动效设计](https://engineering.atspotify.com/2024/1/exploring-the-animation-landscape-of-2023-wrapped)提供了两个可借鉴的思路。一是从真实播放记录组织个人经历，二是让数据的位置变化承担叙事。回顾沿用 [Carbon 的动效分层](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview)，较明显的动效只用于时间轴变换和换幕。系统偏好减少动态效果时直接切换。

剧集进度把「筛选统计」和「打开详情」做成同级原生按钮。箭头常驻，文字和箭头都可点击。原始主题沿用强调色，Slate 用浅底圆角，Elysium 用细底线，Nightreign 用浅色箭头，Death Stranding 用窄竖线。悬停与键盘聚焦时补下划线和底色，焦点有外框。视觉提示参考 [Fluent 2 链接状态](https://fluent2.microsoft.design/components/web/react/core/link/usage)。打印保留观看进度，隐藏交互装饰。

## 片名、图片和打开详情的边界

1. 常规同步已经从 Jellyfin 获取 `Name`、`Id`、`SeriesName`、`SeriesId`、`ParentIndexNumber` 和 `IndexNumber` 等字段。回顾直接使用[统计页面](../web/watch-statistics.js)已筛选的活动。开播日期由 Playback Reporting 的有效记录提供。点击回顾不触发同步、遍历服务器目录或查询第三方海报服务。
2. [主进程](../electron/core/watch-items.ts)在提供统计快照时生成临时可用条目表。请求限定到应用当前服务、登录用户、统计页面和最近目录。渲染层不能提供服务器地址、凭据或任意图片路径。用户切换或退出时清空临时范围，离开统计页取消未完成的请求。
3. 电影用电影 ID，剧集先用系列 ID。只有系列主图返回 404，才按该幕对应的季 ID 重试一次。全景使用范围内首次出现的季。无图、超时、离线或内容无效时显示片名。只接受 JPEG、WebP、PNG 和 AVIF。图片参数见 [Jellyfin ImageController](https://github.com/jellyfin/jellyfin/blob/master/Jellyfin.Api/Controllers/ImageController.cs#L410-L452)。
4. [全景](../src/components/statistics/useWallPosters.ts)停留约 80 毫秒后只请求当前画面内的作品。使用 `GET /Items/{id}/Images/Primary?maxWidth=192&maxHeight=288&quality=80`，至多三个同时读取，单张限 192 KiB。请求指定 `no-store`，仅在本次回顾中保留至多 96 个缩略图结果。换页或回到很早的记录时，已淘汰的结果可能需要重新读取。
5. [逐幕和表盘](../src/components/statistics/usePoster.ts)选中约 180 毫秒后请求 `maxWidth=440&maxHeight=660&quality=85`，单张限 1 MiB，保留最近八个结果。切换风格复用图片，快速翻页取消过期请求，关闭释放内存缓存。仅风格和呈现方式写入本地偏好。[Electron 服务会话](https://www.electronjs.org/docs/latest/api/session#sesfetchinput-init)与 Jellyfin 可能各自缓存响应或缩放结果，应用不另建海报库。
6. 仅点击详情时请求 [Jellyfin 的单条目接口](https://github.com/jellyfin/jellyfin/blob/master/Jellyfin.Api/Controllers/UserLibraryController.cs#L76-L116)，核对 ID 和类型。优先用条目返回的远端 ServerId，缺失时从该服务的 `System/Info/Public` 获取。沿用播放浮窗的条目地址生成与内置服务页。跳转只打开电影或剧集详情，不调用播放、标记已看或写入进度。

## 手动核对

- 选「本年度」观察作品从扇形进入下方小图，再收成按首次开播排序的全景。悬停月份、返回当月、点一部作品后再回到全景。核对重复观看、单部和超过 96 部时的计数与分页。
- 在六种风格中切换「赏画」和「返回回顾」，核对完整画幅、出处、断网回退与重试。
- 从第二页选择剧集，点进度格筛选，再点右下角详情。回到统计，确认页码、筛选和折叠状态。
- 选活动较多的一段时间，观察日期线折成表盘、同分钟跨日跳转和连续同季的合并。选择仅有补录的范围，确认不会凭空生成开播时刻。
- 海报模式快速拖动后停住，检查是否只显示所选作品。切换纯片名、六种风格和减少动态效果。留意长标题、混排文字、窄窗口与缺图时的布局。
- 切换账号或离开统计，确认旧回顾与未完成的详情跳转不会跟到新页面。
