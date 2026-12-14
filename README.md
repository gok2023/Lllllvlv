<p align="center"><img src="assets/personal/app-icon.png" width="180" alt="Lllllvlv 图标" /></p>

<h1 align="center">Lllllvlv</h1>

<p align="center">基于开源 Freebo 的个人定制桌面影音客户端</p>

[![English](https://img.shields.io/badge/English-193C35?style=flat&logo=googletranslate&logoColor=white)](README.en.md)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-193C35?style=flat)](LICENSE)
[![macOS, Windows, Linux](https://img.shields.io/badge/Platforms-macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-193C35?style=flat)](#功能)
[![更新说明](https://img.shields.io/badge/%E6%9B%B4%E6%96%B0%E8%AF%B4%E6%98%8E-193C35?style=flat)](CHANGELOG.md)

**在熟悉的媒体库里浏览，用喜欢的本地播放器观看。Lllllvlv 在开源 Freebo 的基础上，加入个人观影管理与桌面外观定制。**

上游 [Freebo](https://github.com/elonzh/freebo) 是免费开源软件，负责将 Emby、Jellyfin、Plex 的网页浏览与本地播放器连接起来。Lllllvlv 是基于它的独立分支，使用自己的名称与图标；播放器需另行安装，媒体与服务器由用户自行提供。

## 为什么做 Lllllvlv

保留 Freebo 熟悉的媒体库网页与本地播放流程，补上个人使用中需要的观看记录、历史确认、外观和数据管理。Lllllvlv 仍以本机使用为中心；媒体服务及其内容不由本项目提供。

## 功能

- 支持 Emby、Jellyfin 和 Plex，多服务器标签页分别保留登录会话。
- 电影、剧集和视频播放列表，支持续播、连续播放与观看进度同步。
- 沿用媒体库的音轨、字幕和视频版本选择。
- 播放浮窗提供暂停、进度跳转和列表切换。
- 自动查找已安装的播放器，也可手动选择路径或[添加自定义播放器](docs/development.md#自定义播放器)。
- 中英双语、浅色与深色外观，记住窗口大小和位置。
- 关闭主窗口后继续后台播放，通过托盘恢复窗口或退出。
- Jellyfin 观影统计：在「设置 → 统计」按本年度、近 30 天、近 7 天、自定义天数或全部查看实播与观看确认，支持本地备份导入导出；详细范围见[观影统计说明](docs/watch-statistics.md)。

### 本分支的扩展

- Jellyfin 观影统计增加观看确认、刷次修正与历史估算；估算和实际播放时长分开展示，仅 Jellyfin 接入这一统计功能。
- 可把普通 HTTP(S) 网站作为 Web Service 加入标签页；它只提供网页浏览，不接管播放或同步进度。
- 支持可选启动视频和 Elysium 视觉主题。安装 v1.2.6 P1 或后续支持主题更新的版本后，打开「设置 → 关于 → 主题更新」，检查并获取[五张 4K 原画与配色](https://github.com/gok2023/Lllllvlv/tree/themes)。下载后可直接应用和离线使用。
- Windows 可在诊断页选择用户数据目录，在「设置 → 关于」管理本项目的正式版与补丁更新。

| 系统    | 播放器                                       |
| ------- | -------------------------------------------- |
| macOS   | IINA、mpv、VLC                               |
| Windows | mpv.net、PotPlayer、MPC-HC、MPC-BE、mpv、VLC |
| Linux   | mpv、VLC、Cine                               |

音乐和直播继续使用服务器网页播放。

Cine 仅打开当前视频，播放控制与进度同步的支持范围见 [播放器接入说明](docs/architecture.md#服务器与播放器扩展)。

## Jellyfin 兼容与定制

Windows 版支持 Jellyfin 10.11.x 与 12.4 的独立插件构建，使用标准 API 认证，保留已有观影统计及作品关联。内置已验收的 HSS 混合最近添加与 Scoped Import 定向入库定制。配置、依赖和升级边界见 [长期维护文档](docs/jellyfin-maintenance.md)。

## 快速开始

1. 安装或从源码运行 Lllllvlv，在首次配置中选择已安装的播放器。
2. 选择 Emby、Jellyfin 或 Plex，添加媒体服务器地址，在服务器网页中登录。
3. 在媒体库中点击播放，用地址栏旁的播放按钮打开控制浮窗。

服务器和播放器可随时在设置中修改。服务器名称可留空；Emby、Jellyfin 按需保存的账号密码会自动填入登录页，Plex 使用网页登录会话。Plex 地址应填写媒体服务器地址（例如 `http://192.168.1.10:32400`）。便携版播放器可手动指定路径，服务器地址支持端口和反向代理子路径。

## 软件更新

从 v1.2.6 起，Windows 安装版可以自动下载更新、仅检查并提醒或完全手动更新。补丁可在同一正式版内跨号安装，下次启动生效。跨正式版由 Setup 完成，差分下载不可用时会下载完整安装包。便携版请从[发布页](https://github.com/gok2023/Lllllvlv/releases/latest)下载。

**旧版升级须知**　v1.2.5 及更早公开版缺少新的补丁加载器和安装保护。请先备份实际用户数据目录及 `%APPDATA%\Freebo-data-location.json`（如有）。旧卸载器可能清空安装目录。如果其中还存有用户数据、源码或个人文件，请勿直接卸载或覆盖安装。请先将数据和程序分开存放，重启确认数据可用后再升级。构建方式见 [开发流程](docs/development.md#环境与源码运行)。

## 开发指引

源码运行、检查与提交、Emby／Jellyfin／Plex 集成测试、打包流程见 [开发流程](docs/development.md)。

## 致谢

感谢 [embyToLocalPlayer](https://github.com/kjtsune/embyToLocalPlayer) 提供协议与行为参考。

Lllllvlv 基于 [Freebo 原项目](https://github.com/elonzh/freebo)，感谢原作者 elonzh 及贡献者。Freebo 的原有署名与 Apache-2.0 条款保留在 [NOTICE](NOTICE) 和 [LICENSE](LICENSE)；本分支的源码修改也按该许可发布。Elysium 壁纸版权归原作者，不受本项目的 Apache-2.0 代码许可覆盖。
