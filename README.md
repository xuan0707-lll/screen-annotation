# 屏幕批注

**简体中文** · [English](README.en.md) · [Deutsch](README.de.md)

[**下载 Windows x64 版 ZIP**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.2.1/Screen-Annotation-v0.2.1-win-x64.zip) · [**下载 Apple 芯片 Mac 版 ZIP**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.2.0/Screen-Annotation-v0.2.0-mac-arm64.zip)

想告诉 AI 界面上哪里要改，可以在滚动长截图上圈出来，也可以边操作边讲。录屏时，每个标记都会保存一张当时的截图，并记下从这一笔到下一笔之间的视频时间。回看时可以给每张图补说明，把图文或视频拖进对话框。

| 版本与校验值 | 系统要求 | 默认调起 | 视频与讲解 |
| --- | --- | --- | --- |
| [Windows v0.2.1](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.1) | Windows 11 x64，或 Windows 10 x64 版本 2004（内部版本 19041）及以上 | Ctrl + S | WebM，可录讲解，标记旁手动填写文字 |
| [Mac v0.2.0](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.0) | Apple 芯片，macOS 26 及以上 | Control + S | MP4，可在本机将讲解转为文字 |

两版界面均为中文。目前未提供 Windows ARM、32 位 Windows、Intel Mac、Linux、iOS、iPadOS 或 Android 的受支持版本。

[安装和调起](#安装和调起) · [图文使用说明](docs/使用说明.md) · [文件保存位置](docs/使用说明.md#文件位置与清理) · [版本记录](CHANGELOG.md)

## 一段录屏里有好几处想改，怎么讲清楚？

假设你在看一个会自动旋转的产品展示页。你先框住摆件说「转到侧面时停一下，让人看清它的厚度」，再圈住右侧的色块说「把这排颜色移到预览图下方」。中间即使停下来想了一会儿，第一条讲解也会一直持续到你开始画第二处标记。

录完点开视频，右侧按顺序排列着标记截图和对应说明。下图展示 Mac 版转写后的效果，Windows 版可以在同一位置手填。点缩略图可以放大看当时的画面，点时间可以回放那一段。

![录屏预览左侧显示产品展示页，右侧按标记排列截图、时间和讲解](docs/录屏讲解预览.png)

要调整布局，选「仅图文」，把右下角的「拖给 AI」拖到对话框。需要看清旋转的速度和停顿时，选「图文和视频」。文件先保存在电脑上，确认附件后由你发送。

## 安装和调起

### Windows

右键下载的 ZIP，选择「全部解压」，在解压出的文件夹内双击 `Screen-Annotation.exe`，请保留同目录下的其他文件。这个便携版没有数字签名，首次打开前请核对发布页的 SHA-256。按 **Ctrl + S** 开始批注。程序运行时，这个全局组合键会占用其他应用的保存键。如果经常用它保存文件，可右键任务栏通知区域的批注图标，在「设置…」里改成其他组合。

关闭浮动托盘后仍可用快捷键，完全退出程序后需重新启动。遇到操作受阻，可按 **Ctrl + Shift + F12** 紧急收起批注层。详细操作见[Windows 使用指南](docs/使用说明.md#windows-快速上手)。

### Mac

第二版 v0.2.0 适用于搭载 Apple 芯片、运行 macOS 26 或更高版本的 Mac。下载 `Screen-Annotation-v0.2.0-mac-arm64.zip`，解压后把「屏幕批注.app」放进应用程序文件夹，双击打开。解压目录里的「屏幕批注使用说明.html」可离线查看，请与 docs 文件夹放在一起。安装包采用本地签名，未经 Apple 公证，请确认下载来源，也可以从源码构建。

从 Mac 菜单栏的批注图标进入「设置…」，按提示允许屏幕录制和辅助功能，需要录讲解时再开启麦克风。把指针移到要批注的屏幕，按 **Control + S（⌃S）** 即可调起。

希望退出主程序后也能用这个快捷键，可以先退出应用，再双击解压目录里的「启用退出后快捷键.command」。独立助手会随当前用户登录启动。只安装应用时，调起键在主程序运行期间有效。

## 选哪种方式

| 想交代的内容 | 操作方法 | 得到的文件 |
| --- | --- | --- |
| 界面里的一处位置或文字 | 直接在截图上圈画，或选「截区域」缩小范围，点「完成」 | 带批注的 PNG |
| 一整段对话或长文 | 选「长截图」，框住正文后点「开始长截图」。用双指或滚轮浏览，停下批注，画完继续滚 | 拼好的长图 PNG |
| 一连串操作或动画 | 选「录屏」，按需打开麦克风，点红色圆钮。开始计时后边操作边讲解，点红色方块结束 | 视频、标记图片和带时间的说明 |

长截图和录屏中，按住 **1–5** 中的一个键再拖动，可临时画不同颜色的矩形。录屏时单击可以操作原页面，拖动可以圈画。要拖原视频进度条时，Windows 按住左 Alt 或空格再拖，Mac 按住 Option 再拖。

Mac 版需要边画边暂停展示内容时，可以从菜单栏选择「打开网页或视频讲解…」，也可选用随包提供的 Chrome 扩展。网页动画的暂停与恢复已在带旋转动效的真实交互网页上实测。联动范围和使用步骤见[录屏讲解](docs/使用说明.md#录屏讲解)。

## 文件存在哪里

点「设置…」里的「文件与托盘 → 打开文件夹」，就能看到当前保存目录。默认保留原件。Windows 用户可在文件资源管理器的地址栏粘贴 `%APPDATA%\screen-annotation-preview\annotation-tray\已保留`，同段录屏的文件包括 WebM 视频、标记 JPG、说明 `.webm.md` 和编辑数据 `.webm.json`。

Mac 用户可在访达按 **Command + Shift + G**，粘贴下面的路径打开。

```text
~/Library/Application Support/screen-annotation-preview/annotation-tray/已保留/
```

Mac 上同一段录屏的 MP4、标记 JPG、讲解 `.mp4.md` 和编辑数据 `.mp4.json` 共用一组文件名。备份时请一起保留。开启自动清理后，新素材的保存位置和保留时间会变化，详见[文件位置与清理](docs/使用说明.md#文件位置与清理)。

## 从源码运行

在 Windows x64 上安装 Node.js 22.12 或更高版本和 npm，执行 `npm ci` 后使用 `npm start` 从源码启动。运行 `npm run dist:win` 在 `release/` 生成便携版 ZIP。若本地尚未下载 Electron 运行时，可先运行 `npx install-electron`。

在 Mac 上准备带有 macOS 26 或更新 SDK 的 Xcode 命令行工具、Node.js 22.12 或更高版本以及 npm。若 Node.js 安装中没有头文件，将 `NODE_HEADERS` 指向包含 `node_api.h` 的目录。

```sh
npm ci
npm test
npm run build:native
npm start
```

运行 `npm run dist` 可在 `release/` 生成 Apple 芯片版安装包，其中包含离线使用说明、快捷键助手的启停脚本和可选的网页联动扩展。打包不会安装助手或更改系统授权。

## 开源许可

Copyright © 2026 xuan0707-lll

屏幕批注的项目代码以 [GNU GPL 第 3 版](LICENSE)（GPL-3.0-only）发布。安装包内的 Electron、Chromium 等第三方组件遵循各自的许可，随包附有相应声明。
