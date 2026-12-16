# 屏幕批注 (Screen Annotation)

[简体中文](README.md) · **English** · [Deutsch](README.de.md)

[**Download for Windows x64 (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.2.1/Screen-Annotation-v0.2.1-win-x64.zip) · [**Download for Apple silicon (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.2.0/Screen-Annotation-v0.2.0-mac-arm64.zip)

Point out exactly what you want an AI assistant to change on your screen. You can annotate a long page as you scroll or record a walkthrough. Each mark saves a screenshot and starts a new section of the video. Add a note to each image, then drag your illustrated feedback into your chat with or without the video.

| Download | System requirements | Open the toolbar | Recording and notes |
| --- | --- | --- | --- |
| [Windows v0.2.1](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.1) | Windows 10 x64 version 2004 (build 19041) or later, or Windows 11 x64 | Ctrl + S | WebM with optional audio. Type notes beside your marks. |
| [Mac v0.2.0](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.0) | Apple silicon, macOS 26 or later | Control + S | MP4 with optional audio and local speech transcription. |

The app interface is in Chinese. This guide pairs the button labels with English translations. There are no supported builds for Windows on Arm, 32-bit Windows, Intel Macs, Linux, iOS, iPadOS or Android.

[Installation](#install-and-open-the-app) · [Illustrated guide](docs/Guide.en.md) · [Where files are saved](docs/Guide.en.md#file-locations-and-cleanup) · [Release notes](CHANGELOG.en.md)

## How do you explain several changes in one recording?

Imagine a product page with a rotating object. You draw a box around the object and say, “Pause at the side view so people can see how thick it is.” Then you circle the color swatches on the right and say, “Move this row of colors below the preview.” You can take your time between the two requests. The first note stays open until you begin the second mark.

Open the finished recording and click a thumbnail to enlarge it or a timestamp to replay that section. On Windows, type your feedback under each mark. The Mac example below shows notes filled in by local transcription.

![The product page appears on the left. Each mark on the right has a screenshot, a time range and a note.](docs/录屏讲解预览.png)

For layout feedback, choose 仅图文 (Images and text only) and drag the 拖给 AI (Drag to AI) button in the lower right into your chat. Choose 图文和视频 (Images, text and video) to show the speed of rotation and the pause. The app saves the files on your computer. Check the attachments in your chat before sending them yourself.

## Install and open the app

### Windows

Download `Screen-Annotation-v0.2.1-win-x64.zip` and choose **Extract All** in File Explorer. Keep the extracted folder intact and run **`Screen-Annotation.exe`** from inside it. The portable build is unsigned. You can compare the ZIP’s SHA-256 with the value on the [Windows release page](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.1) before opening it.

Move the pointer to the display you want to capture and press **Ctrl + S**. **This shortcut is global.** While it is active, Ctrl + S opens the capture toolbar instead of saving your work in other apps. To keep Ctrl + S for Save, right-click the app icon in the Windows system tray and change the capture shortcut under 设置… → 快捷键 (Settings → Shortcuts).

Press **right Alt + right Ctrl** together to switch modes before capture. In screen recording mode, use **Ctrl + Enter** to start and **Ctrl + Alt + Enter** to stop.

Closing the floating tray keeps the shortcut active until you quit the app. To dismiss a stuck overlay, press **Ctrl + Shift + F12**. Unsaved changes may be lost. Windows reserves Ctrl + Shift + Esc for Task Manager.

### Mac

Download and unzip `Screen-Annotation-v0.2.0-mac-arm64.zip`, move `屏幕批注.app` to Applications and double-click it. The included Chinese guide, `屏幕批注使用说明.html`, works offline. Keep it next to the `docs` folder. This build is signed locally and has not been notarized by Apple. Verify the download source or build the app from source.

Click the annotation icon in the macOS menu bar and choose 设置… (Settings). Follow the prompts to allow screen recording and accessibility access. Enable microphone access when you want to record narration. Move the pointer to the display you want to annotate and press **Control + S (⌃S)**.

To keep the shortcut available after quitting the main app, quit it and double-click `启用退出后快捷键.command` in the unzipped folder. This installs a separate helper that starts when you log in. With just the app installed, the shortcut works while the main app is running.

## Choose a capture mode

| What you want to show | How to capture it | What you get |
| --- | --- | --- |
| A detail or some text on screen | Draw on the screenshot, or choose 截区域 (Capture area) to narrow the selection. Click 完成 (Done). | An annotated PNG |
| A long conversation or article | Choose 长截图 (Scrolling screenshot), select the content and click 开始长截图 (Start scrolling capture). Scroll with two fingers or the mouse wheel, stop to draw and keep scrolling. | One stitched PNG |
| A sequence of actions or an animation | Choose 录屏 (Screen recording), select your audio inputs and click the red circle. Start talking when the timer appears. Click the red square to finish. | A WebM on Windows or an MP4 on Mac, plus marked images and timestamped notes |

During scrolling capture or recording, hold a number key from **1 to 5** and drag to draw a colored rectangle. While recording, click to interact with the page and drag to draw. To drag the video’s playback slider, hold **left Alt** or **Space** on Windows or **Option** on Mac while dragging.

On Windows, use the player’s own pause button to mark a moving object. The Mac version also offers brief object tracking and automatic pausing on supported pages. To use automatic pausing on Mac, choose 打开网页或视频讲解… (Open a webpage or video for narration) in the menu bar or use the optional Chrome extension included with the app. Pause and resume have been tested on a live interactive webpage with a rotating animation. See [Recording a walkthrough](docs/Guide.en.md#recording-a-walkthrough) for setup instructions and supported content.

## Where are my files?

In 设置… (Settings), go to 文件与托盘 (Files and tray) and click 打开文件夹 (Open folder). With automatic cleanup off, the app keeps originals in the following folders even after you close the floating tray.

| System | Default save folder |
| --- | --- |
| Windows · paste into File Explorer | `%APPDATA%\screen-annotation-preview\annotation-tray\已保留\` |
| Mac · press Command + Shift + G in Finder | `~/Library/Application Support/screen-annotation-preview/annotation-tray/已保留/` |

Each recording shares a filename prefix with its marked JPGs, Markdown notes and JSON editing data. Keep these files together when backing them up. See [File locations and cleanup](docs/Guide.en.md#file-locations-and-cleanup) for temporary files and cleanup settings.

## Run from source

### Windows x64

Use Node.js 22.12 or later with npm on Windows x64. From the project root, run the following commands to build a portable ZIP in `release/`.

```sh
npm ci
npm run dist:win
```

### Apple silicon Mac

Use the [v0.2.0 source](https://github.com/xuan0707-lll/screen-annotation/tree/v0.2.0) to reproduce the Mac release. Install the Xcode Command Line Tools with the macOS 26 SDK or later, Node.js 22.12 or later and npm. If your Node.js distribution does not include headers, set `NODE_HEADERS` to the directory containing `node_api.h`.

```sh
npm ci
npm test
npm run build:native
npm start
```

Run `npm run dist` to build the Apple silicon package in `release/`. The package includes the offline guide, scripts to enable and disable the shortcut helper, and the optional Chrome extension. Building the package does not install the helper or change any system permissions.

## License

Copyright © 2026 xuan0707-lll

The project code is licensed under the [GNU GPL version 3](LICENSE) (GPL-3.0-only). Third-party components, including Electron and Chromium, retain their own licenses. The ZIP includes their notices.
