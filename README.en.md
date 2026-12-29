# 屏幕批注 (Screen Annotation)

[简体中文](README.md) · **English** · [Deutsch](README.de.md)

[**Download for Mac with Apple silicon (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.3.1/Screen-Annotation-v0.3.1-mac-arm64.zip) · [**Download for Windows x64 (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.3.1/Screen-Annotation-v0.3.1-win-x64.zip)

Show an AI assistant exactly what you want to change. Mark up a recording as you talk, with a screenshot and time range for each mark. For a long page, annotate as you scroll and save one image. To compare several windows, collect their screenshots in the floating tray and drag the whole batch into your chat.

[Screen recording](#1-annotate-a-screen-recording-as-you-talk) · [Scrolling screenshots](#2-mark-up-a-long-page-as-you-scroll) · [Screenshots across windows](#3-collect-screenshots-across-windows-and-share-them-together)

**[Mac v0.3.1](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.3.1)** · Requires Apple silicon and macOS 26 or later. Press **Control + S** to open the toolbar. Recordings use MP4 and support local speech transcription.

**[Windows v0.3.1](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.3.1)** · Requires Windows 11 x64 or Windows 10 x64 version 2004 (build 19041) or later. Press **Ctrl + S** to open the toolbar. Recordings use WebM. The app can transcribe Chinese narration offline and match the text to your marks.

Select a version number above for its SHA-256 checksum. The app interface is in Chinese. This guide pairs the button labels with English translations. There are no supported builds for Intel Macs, Windows on Arm, 32-bit Windows, Linux, iOS, iPadOS or Android.

[Installation](#install-and-open-the-app) · [Illustrated guide](docs/Guide.en.md) · [Local storage and cleanup](#local-storage-and-cleanup) · [Release notes](CHANGELOG.en.md)

**v0.3.1** On Mac and Windows, the T tool now accepts text after you draw a rectangle. Select T and click the screenshot where you want to type. You can enter Chinese text, press Shift + Enter for a new line and press Enter to confirm. On Mac, this release fixes repeated permission prompts and a problem that prevented Settings from reopening. Click 重新检测 (Check again) in the app’s Settings to refresh the permission status.

Starting with v0.3.0, the running app checks for updates daily by default. Click 新版 (New version) beside the floating tray’s gear, then 下载更新 (Download update). Unzip and install the update manually. To check for updates yourself, open 设置 → 软件更新 (Settings → Software update). If you use an older version, download the ZIP above.

## 1. Annotate a screen recording as you talk

Draw directly on the screen while recording a walkthrough with the microphone. The app creates a **录屏说明 (Recording notes)** document for the video. Each entry includes a marked screenshot, a time range and a space for the corresponding explanation.

### Follow the numbered marks as you record

Press **Control + S**, select 录屏 (Screen recording), choose the recording area, enable the microphone and click the red circle. Click to interact with the page or drag with the left mouse button to draw.

Each completed mark adds a close-up thumbnail to the 标记 (Marks) panel in the upper right. Thumbnails are numbered **1, 2, 3…** in order. The app also saves the full recording area at that moment so you can review the context later.

The panel shows up to five thumbnails at once. Use the up and down arrows to browse the others. Drag the header to move the panel or click the minus sign to collapse it. The panel stays out of the video.

### Match narration to each mark

**On Mac and Windows**, enable 按画面标记分段转写 (Transcribe by mark) under 设置 → 录屏与讲解 (Settings → Recording and narration). Turn on the microphone and check for 麦克风开 · 转写 (Microphone on · Transcription) before recording. Click the red square to stop. The app transcribes microphone audio locally and places the words under the corresponding screenshots.

Each section begins when you start drawing a mark and ends when you start the next one. A pause in speech keeps the current section open. The last section runs to the end of the recording.

<p align="center">
  <a href="docs/录屏讲解预览.png"><img src="docs/录屏讲解预览.png" width="840" alt="Mac recording preview with the product page on the left and numbered screenshots, time ranges and transcripts on the right"></a>
</p>

Speech before the first mark appears under 开场说明 (Introduction). If there are no marks, the full transcript appears under 录屏口述 (Narration).

**The Windows ZIP** includes whisper.cpp and a quantized multilingual Whisper Base model (`ggml-base-q5_1.bin`, about 57 MiB) configured for Chinese speech. Once extracted, it can transcribe offline at no charge without a separate model download, account or API key. The video includes system audio if enabled, but only the microphone input goes to the transcriber.

### Review and edit the recording notes

Open the recording from the floating tray. The video plays on the left. On the right, 标记与讲解 (Marks and notes) lists the entries by number. Click a thumbnail to see the full recording area or a time range to replay that section.

Edits to the text are saved automatically. To combine two related entries, open the second entry’s “…” menu and choose 与上一条合并 (Merge with previous). Both screenshots are retained. To add a note, pause at the relevant moment and click “+” in the upper right.

### Share the notes and screenshots with AI

The app saves the recording notes locally as a Markdown file with links to the marked screenshots. Choose 仅图文 (Images and text only) and drag 拖给 AI (Drag to AI) into the chat to attach the notes and screenshots. Choose 图文和视频 (Images, text and video) to include the full recording when the sequence of actions or animation timing matters.

## 2. Mark up a long page as you scroll

In a long conversation, the original request and the answer that needs correcting may be several screens apart. Highlight the request, scroll down and mark the passage in the answer. Both annotations and the intervening text are saved in one image.

### Select the capture area

Scroll to the beginning of the passage, press **Control + S** and choose 长截图 (Scrolling screenshot). Use 框选范围 (Select area) to exclude fixed sidebars and the message box, then click 开始长截图 (Start scrolling capture).

<p align="center">
  <a href="docs/长图采集中.png"><img src="docs/长图采集中.png" width="840" alt="Scrolling capture toolbar with the current height and the finish button"></a>
</p>

### Annotate as you scroll

With the pointer over the text, scroll down using a trackpad or mouse wheel. Once the page settles, underline a passage or hold a number key from **1 to 5** and drag to draw a colored rectangle. **The marks move with the content** as you scroll to the next passage.

Watch **已截** (Captured) as you scroll. The pixel count grows when the app joins a new section to the image. Scroll a little at a time, keeping a few lines of the previous view visible.

On Windows, if the page stays still during a scrolling screenshot or recording, release the mouse button and move the pointer over the pane you want to scroll. Hold **Space** while scrolling to control that pane directly. Release Space before you draw.

### Save and review the result

Click 完成长截图 (Finish scrolling capture) to save the annotated PNG to the tray. Open its thumbnail to zoom in or copy the whole image. The full screenshot below spans lines 001–033. The red underline on line 004 and the red box on line 012 stay with the text marked while scrolling.

<p align="center">
  <a href="docs/长截屏实例.png"><img src="docs/长截屏实例.png" width="840" alt="Full scrolling screenshot of storyboard notes, lines 001–033, with a red underline on line 004 and a red box on line 012"></a>
</p>

**Save before scrolling back up.** Once the app realigns the page, it trims the image and annotations below the bottom of the current view.

## 3. Collect screenshots across windows and share them together

Capture different apps in succession and annotate each screenshot separately. Each image is saved as its own PNG and stays in the same batch when you switch windows.

### Capture several windows

To compare a website with its design, press **Control + S** in the browser. Choose 截区域 (Capture area), confirm the selection, draw an arrow at a misplaced button and click 完成 (Done). Switch to the design window, use the shortcut again and mark the intended alignment.

<p align="center">
  <a href="docs/主工具条.png"><img src="docs/主工具条.png" width="840" alt="Toolbar for full-screen or area capture with drawing, text and mosaic tools"></a>
</p>

Open the dialog for another screenshot if you need to show what happens after a click. The “+” in the upper left of the tray also starts a new capture.

### Review or delete items in the floating tray

The count at the top includes every item, while the tray shows the two latest thumbnails. In the example below, 3 项 means three items. Open a thumbnail and use the arrows to browse the batch. In the [tray preview](docs/批量截图预览.png), “2 / 3” at the bottom left means you’re viewing the second item of three.

<p align="center">
  <a href="docs/批量截图托盘.png"><img src="docs/批量截图托盘.png" width="560" alt="Three items in the floating tray with two visible thumbnails and the settings and capture buttons"></a>
</p>

[Full scrolling screenshot (left)](docs/长截屏实例.png) · [Full recording review (right)](docs/录屏讲解预览.png)

Right-click a thumbnail and choose 删除这张 (Delete this image) or 删除这段录屏 (Delete this recording). **This deletes the local originals immediately, bypassing the Trash or Recycle Bin.** Deleting a recording also removes its marked screenshots, notes and editing data.

### Share a single file or the whole batch

**Windows.** Drag a thumbnail from the small tray into the chat to attach just that PNG or WebM, even while 转写中… (Transcribing) is visible. With two or more items, drag **拖整批** (Drag all) to include the whole tray with its notes and marked images. Wait for transcription to finish before dragging a batch. In the video preview, drag 单拖视频 (Video only) for just the WebM, or drag a single marked thumbnail for its JPG once the notes are saved.

**Mac.** Dragging any thumbnail from the small tray shares the entire batch, including items outside the current view. To share one screenshot, open it and click 复制图片 (Copy image).

If a chat such as Doubao or WorkBuddy rejects a batch or a WebM, try sending one image and pasting the notes separately. On Windows, right-click a PNG thumbnail, choose 复制图片 (Copy image) and press **Ctrl + V** in the chat. Choose 定位文件 (Show in File Explorer) to find an original for manual upload. Check which attachments the chat accepted before sending.

## Local storage and cleanup

### Find saved files

By default, closing the tray leaves your files on the computer. Click the gear in the upper left and choose **设置 → 文件与托盘 → 打开文件夹** (Settings → Files and tray → Open folder). If the tray is closed, use the app icon in the Mac menu bar or the Windows notification area to open Settings.

Right-click the tray and choose 找回最近的截图 (Restore latest screenshot) or 找回最近的录屏 (Restore latest recording) to bring back the latest saved item of that type. Look in the save folder for older files.

<p align="center">
  <a href="docs/设置.png"><img src="docs/设置.png" width="495" alt="The Files and tray section of Mac Settings with the folder button and automatic cleanup switch"></a>
</p>

### Manual and automatic cleanup

For manual cleanup, move unwanted files to the Trash or Recycle Bin from the save folder. The video, marked images, notes and editing data for a recording share a filename prefix. Check the group before removing it.

**Automatic cleanup is off by default.** Enable 整批拖出或关闭托盘后清理临时原件 (Clean up temporary originals after dragging the batch or closing the tray) and save the settings. New captures go to a temporary folder. Closing the tray or quitting normally removes these temporary files. Existing files in 已保留 (Kept) are unaffected.

On Mac, a successful batch drop also clears temporary originals when the tray is unpinned. Pin the tray before dragging to keep working with the batch. On Windows the tray stays open after dragging. The app keeps temporary files available to the receiving app through hard links and cleans up those links on the next launch after 24 hours. Cleanup does not recall attachments already sent.

[Default folders and companion files](#where-are-my-files) · [More about temporary files](docs/Guide.en.md#file-locations-and-cleanup)

## Capture tips

During scrolling capture or recording, hold a number key from **1 to 5** and drag to draw a colored rectangle. While recording, click to interact with the page and drag to draw. To drag the video’s playback slider, hold **Option** on Mac or **left Alt** or **Space** on Windows while dragging.

The Mac version offers brief object tracking and automatic pausing on supported pages. To use automatic pausing on Mac, choose 打开网页或视频讲解… (Open a webpage or video for narration) in the menu bar or use the optional Chrome extension included with the app. Pause and resume have been tested on a live interactive webpage with a rotating animation. See [Recording a walkthrough](docs/Guide.en.md#recording-a-walkthrough) for setup instructions and supported content. On Windows, use the player’s own pause button to mark a moving object.

## Install and open the app

### Mac

Download and unzip `Screen-Annotation-v0.3.1-mac-arm64.zip`, move `屏幕批注.app` to Applications and double-click it. The included Chinese guide, `屏幕批注使用说明.html`, works offline. Keep it next to the `docs` folder. This build has an ad hoc signature and has not been notarized by Apple. Verify the download source or build the app from source.

Click the annotation icon in the macOS menu bar and choose 设置… (Settings). Follow the prompts to allow screen recording and accessibility access. Enable microphone access when you want to record narration. Move the pointer to the display you want to annotate and press **Control + S (⌃S)**.

If Screen Recording access is unavailable, press Control + S and choose a display in the macOS screen picker to allow a single screenshot. You can use 截全屏 (Full screen) or 截区域 (Capture area) on that image. Scrolling captures and video recordings still require Screen Recording access in System Settings.

macOS may ask you to grant access again after an update. If Screen Recording is already on but still fails after relaunching the app, open System Settings → Privacy & Security → Screen & System Audio Recording. Remove only the stale 屏幕批注 entry, add 屏幕批注.app from its current install location and switch it on. Quit and reopen the app, then click 重新检测 (Check again) in 设置… (Settings). If Accessibility access fails, follow the same steps under Privacy & Security → Accessibility.

To keep the shortcut available after quitting the main app, quit it and double-click `启用退出后快捷键.command` in the unzipped folder. This installs a separate helper that starts when you log in. With just the app installed, the shortcut works while the main app is running.

### Windows

Quit any earlier version before upgrading. Download `Screen-Annotation-v0.3.1-win-x64.zip` and choose **Extract All** in File Explorer. Keep the extracted folder intact and run **`Screen-Annotation.exe`** from inside it. The portable build is unsigned. You can compare the ZIP’s SHA-256 with the value on the [Windows release page](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.3.1) before opening it.

Move the pointer to the display you want to capture and press **Ctrl + S**. **This shortcut is global.** While it is active, Ctrl + S opens the capture toolbar instead of saving your work in other apps. To keep Ctrl + S for Save, right-click the app icon in the Windows system tray and change the capture shortcut under 设置… → 快捷键 (Settings → Shortcuts).

Press **right Alt + right Ctrl** together to switch modes before capture. In screen recording mode, use **Ctrl + Enter** to start and **Ctrl + Alt + Enter** to stop.

Closing the floating tray keeps the shortcut active until you quit the app. To dismiss a stuck overlay, press **Ctrl + Shift + F12**. Unsaved changes may be lost. Windows reserves Ctrl + Shift + Esc for Task Manager.

## Where are my files?

With automatic cleanup off, you can open these default folders directly.

**Mac** · In Finder, press **Command + Shift + G** and paste `~/Library/Application Support/screen-annotation-preview/annotation-tray/已保留/`.

**Windows** · Paste `%APPDATA%\screen-annotation-preview\annotation-tray\已保留` into File Explorer.

Each recording shares a filename prefix with its marked JPGs, Markdown notes and JSON editing data. Keep these files together when backing them up. See [File locations and cleanup](docs/Guide.en.md#file-locations-and-cleanup) for temporary files and cleanup settings.

## Run from source

### Apple silicon Mac

Use the [v0.3.1 source](https://github.com/xuan0707-lll/screen-annotation/tree/v0.3.1) to reproduce the Mac release. Install the Xcode Command Line Tools with the macOS 26 SDK or later, Node.js 22.12 or later and npm. If your Node.js distribution does not include headers, set `NODE_HEADERS` to the directory containing `node_api.h`.

```sh
npm ci
npm test
npm run build:native
npm start
```

Run `npm run dist` to build the Apple silicon package in `release/`. The package includes the offline guide, scripts to enable and disable the shortcut helper, and the optional Chrome extension. Building the package does not install the helper or change any system permissions.

### Windows x64

Install Node.js 22.12 or later with npm, Visual Studio Build Tools with the Desktop development with C++ workload, CMake and PowerShell 7. From the project root, prepare the offline transcription components and build the portable ZIP in `release/`.

```powershell
npm ci
pwsh -File scripts/prepare-whisper.ps1
npm run dist:win
```

## License

Copyright © 2026 xuan0707-lll

The project code is licensed under the [GNU GPL version 3](LICENSE) (GPL-3.0-only). Electron, Chromium and other third-party components retain their own licenses. The Windows ZIP also includes the [whisper.cpp](https://github.com/ggml-org/whisper.cpp) engine and an [OpenAI Whisper](https://github.com/openai/whisper) model. See the notices in the ZIP for details.
