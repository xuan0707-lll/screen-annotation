# 屏幕批注 (Screen Annotation)

[简体中文](README.md) · **English** · [Deutsch](README.de.md)

[**Download Mac app (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.2.0/Screen-Annotation-v0.2.0-mac-arm64.zip) · [Install and open the app](#install-and-open-the-app) · [Release and checksum](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.0)

Show an AI assistant exactly what you want to change on your Mac. Annotate a long page as you scroll or record a walkthrough. Each mark you draw during a recording pairs a screenshot of that moment with what you say next. Review and edit each note, then drag the illustrated notes into your chat, with the video if you need it.

[Illustrated guide](docs/Guide.en.md) · [Where files are saved](docs/Guide.en.md#file-locations-and-cleanup) · [What's new in v0.2.0](CHANGELOG.en.md)

## How do you explain several changes in one recording?

Imagine a product page with a rotating object. You draw a box around the object and say, “Pause at the side view so people can see how thick it is.” Then you circle the color swatches on the right and say, “Move this row of colors below the preview.” You can take your time between the two requests. The first note stays open until you begin the second mark.

Open the finished recording to see each screenshot alongside the relevant part of the transcript. Click a thumbnail to enlarge the image or a timestamp to replay that part of the video. Here’s how the product page looks in the review window.

![The product page appears on the left. Each mark on the right has a screenshot, a time range and a note.](docs/录屏讲解预览.png)

For layout feedback, choose 仅图文 (Images and text only) and drag the 拖给 AI (Drag to AI) button in the lower right into your chat. Choose 图文和视频 (Images, text and video) to show the speed of rotation and the pause. Files are saved on your Mac. Check the attachments in your chat before sending them yourself.

## Install and open the app

Version 0.2.0, the second release, requires a Mac with Apple silicon running macOS 26 or later. Download and unzip `Screen-Annotation-v0.2.0-mac-arm64.zip`, move `屏幕批注.app` to Applications and double-click it. The included Chinese guide, `屏幕批注使用说明.html`, works offline. Keep it next to the `docs` folder. This build is signed locally and has not been notarized by Apple. Verify the download source or build the app from source.

Click the annotation icon in the macOS menu bar and choose 设置… (Settings). Follow the prompts to allow screen recording and accessibility access. Enable microphone access when you want to record narration. Move the pointer to the display you want to annotate and press **Control + S (⌃S)**.

To keep the shortcut available after quitting the main app, quit it and double-click `启用退出后快捷键.command` in the unzipped folder. This installs a separate helper that starts when you log in. With just the app installed, the shortcut works while the main app is running.

## Choose a capture mode

| What you want to show | How to capture it | What you get |
| --- | --- | --- |
| A detail or some text on screen | Draw on the screenshot, or choose 截区域 (Capture area) to narrow the selection. Click 完成 (Done). | An annotated PNG |
| A long conversation or article | Choose 长截图 (Scrolling screenshot), select the content and click 开始长截图 (Start scrolling capture). Scroll with two fingers or the mouse wheel, stop to draw and keep scrolling. | One stitched PNG |
| A sequence of actions or an animation | Choose 录屏 (Screen recording), enable the microphone and transcription, then click the red circle. Start talking when the timer appears. Click the red square to finish. | An MP4, screenshots of your marks and timestamped notes |

During scrolling capture or recording, hold a number key from **1 to 5** and drag to draw a colored rectangle. While recording, click to interact with the page and drag to draw. To drag the video’s playback slider, hold **Option** while dragging.

To pause moving content while you draw, choose 打开网页或视频讲解… (Open a webpage or video for narration) in the menu bar or use the optional Chrome extension included with the app. Pause and resume have been tested on a live interactive webpage with a rotating animation. See [Recording a walkthrough](docs/Guide.en.md#recording-a-walkthrough) for setup instructions and supported content.

## Where are my files?

In 设置… (Settings), go to 文件与托盘 (Files and tray) and click 打开文件夹 (Open folder) to see the current save location. The app keeps your originals by default. Even after closing the tray, you can press **Command + Shift + G** in Finder and paste this path.

```text
~/Library/Application Support/screen-annotation-preview/annotation-tray/已保留/
```

The MP4, marked JPGs, `.mp4.md` notes and `.mp4.json` editing data for a recording share a filename prefix. Keep them together when you make a backup. Automatic cleanup changes where new files go and how long they stay there. See [File locations and cleanup](docs/Guide.en.md#file-locations-and-cleanup).

## Run from source

Install the Xcode Command Line Tools with the macOS 26 SDK or later, Node.js 22.12 or later and npm. If your Node.js distribution does not include headers, set `NODE_HEADERS` to the directory containing `node_api.h`.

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
