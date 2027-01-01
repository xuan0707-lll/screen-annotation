# 屏幕批注 (Screen Annotation) release notes

[简体中文](CHANGELOG.md) · **English** · [Deutsch](CHANGELOG.de.md)

[**Download for Windows x64 (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.3.2/Screen-Annotation-v0.3.2-win-x64.zip) · [**Download for Apple silicon (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.3.2/Screen-Annotation-v0.3.2-mac-arm64.zip)

## v0.3.2 · Move the recording toolbar, check microphone status and click outside a Windows recording area

If the toolbar at the top covers your browser tabs or the + button, drag the six dots at its left end to move it out of the way. You can then switch tabs or open a new one without interrupting the recording.

On Mac and Windows, the microphone checkbox in the open 声音 (Sound) panel now follows the toolbar switch. To transcribe narration, check that the toolbar shows 麦克风开 · 转写 (Mic on · Transcribe) before you start recording.

On Windows, you can now click the original page outside the selected recording area. Dragging, canceling a gesture or releasing the mouse across the edge of the selection will not send a click to the page.

## v0.3.1 · Text input on screenshots and Mac permissions

On Mac and Windows, the T tool now accepts text after you draw a rectangle. Select T and click the screenshot where you want to type. You can enter Chinese text, press Shift + Enter for a new line and press Enter to confirm.

On Mac, this release fixes repeated permission prompts and a problem that prevented Settings from reopening. Click 重新检测 (Check again) in the app’s Settings to refresh the permission status.

If Screen Recording access is unavailable, press Control + S and choose a display in the macOS screen picker to allow a single screenshot. You can use 截全屏 (Full screen) or 截区域 (Capture area) on that image. Scrolling captures and video recordings still require Screen Recording access in System Settings.

The Mac app has an ad hoc signature and has not been notarized by Apple. macOS may ask you to grant access again after an update. If Screen Recording is already on but still fails after relaunching the app, open System Settings → Privacy & Security → Screen & System Audio Recording. Remove only the stale 屏幕批注 entry, add 屏幕批注.app from its current install location and switch it on. Quit and reopen the app, then click 重新检测 (Check again) in 设置… (Settings). If Accessibility access fails, follow the same steps under Privacy & Security → Accessibility.

Starting with v0.3.0, the running app checks for updates daily by default. Click 新版 (New version) beside the floating tray’s gear, then 下载更新 (Download update). Unzip and install the update manually. To check for updates yourself, open 设置 → 软件更新 (Settings → Software update). If you use an older version, download the ZIP above.

## v0.3.0 · In-app updates for Mac and Windows

Both platforms now share a version number. By default the app checks GitHub for stable releases daily and shows 新版 beside the tray gear. Open 设置 → 软件更新 to check manually or disable automatic checks and save your preferences.

Download the ZIP for your platform inside the app, monitor progress, cancel or retry. After verification, 显示文件 selects the archive in Downloads. Earlier versions need one manual download of v0.3.0. Installation remains manual.

## v0.2.3 · Windows scrolling and file sharing

Windows now directs wheel input to the page beneath the annotation layer in Chromium-based browsers and apps. During a scrolling screenshot, keep the pointer over the text and watch the height next to 已截 (Captured) increase. If the page stays still, hold **Space** while scrolling, then release it to draw. This also works during recording.

Drag a thumbnail from the Windows tray to share one PNG or WebM, even during transcription. For the whole batch, wait for transcription to finish and drag **拖整批** (Drag all). In the video preview, drag 单拖视频 (Video only) or a saved mark’s thumbnail to share just the WebM or a single JPG.

If a chat rejects a drop, right-click a screenshot and choose 复制图片 (Copy image), then press **Ctrl + V** in the chat. Use 定位文件 (Show in File Explorer) to locate the original for a manual upload. The Windows build still includes Whisper Base for offline transcription of Chinese narration.

[Windows release and checksum](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.3) · [Sharing and supported alternatives](docs/Guide.en.md#reviewing-and-sharing)

## v0.2.2 · Offline transcription of Chinese narration on Windows

Quit the old version, extract the entire new ZIP and run `Screen-Annotation.exe` from its folder. The ZIP includes whisper.cpp and a quantized multilingual Whisper Base model configured for Chinese. Transcription runs locally without an account or API key.

Turn on the microphone and check that the toolbar shows 麦克风开 · 转写 (Microphone on · Transcription). After recording, the app matches your narration to each marked screenshot by time. Review and edit the notes once transcription finishes. To record your voice without generating text, turn off 讲解转文字 (Transcribe narration) under 声音 (Audio). The WebM can include system audio, but transcription uses only the microphone input.

[Windows release and checksum](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.2) · [Windows setup](docs/Guide.en.md#windows)

## v0.2.1 · First Windows release

This release adds a portable build for Windows 10 x64 version 2004 (build 19041) or later and Windows 11 x64. The Mac download remains at v0.2.0 for Apple silicon running macOS 26 or later.

Extract the entire Windows ZIP and run `Screen-Annotation.exe` from its folder. This build is unsigned. Check the [Windows release page](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.2.1) for the ZIP checksum and see the [Windows setup instructions](docs/Guide.en.md#windows) before opening it.

Press **Ctrl + S** to open the capture toolbar. This global shortcut takes over the usual Save command in other apps. To change it, open 设置… → 快捷键 (Settings → Shortcuts).

Use **right Alt + right Ctrl** to switch modes before capture. In recording mode, **Ctrl + Enter** starts the video and **Ctrl + Alt + Enter** stops it. You can draw while scrolling and hold **1–5** while dragging to draw a colored rectangle. Hold **left Alt** or **Space** when you need to drag something in the underlying app. Press **Ctrl + Shift + F12** to dismiss the overlay in an emergency. Windows reserves Ctrl + Shift + Esc for Task Manager.

Windows recordings use WebM. You can record your microphone and computer audio together or separately. Each mark adds a screenshot and a timestamp so you can replay that section and type a note. Automatic transcription, object tracking and automatic pausing of supported webpages and videos are Mac features.

Right-click the app icon in the Windows system tray to open settings or restore a recent capture. Closing the floating tray leaves the shortcut active until you quit the app. For storage paths and file types, see [File locations and cleanup](docs/Guide.en.md#file-locations-and-cleanup).

## v0.2.0 · Mac recording and review by screenshot

The second release turns a single walkthrough into a series of illustrated notes. Circle something on the screen and take as long as you need to explain the change. When you start drawing the next mark, the app starts a new note with a fresh screenshot.

### Screen recording and narration

Record an entire display or a selected area. Click to interact with the page and drag to draw. The microphone and system audio have separate controls. Pausing or ending the recording releases the microphone. With transcription enabled, the app processes the recorded audio locally and groups your narration by mark.

For moving content, connect a supported webpage or video. While you hold a number key to line up a box, the app tries to pause playback. Releasing the mouse restores the previous playback state. Narration continues throughout. Rectangles and ellipses can briefly follow moving objects. Numbered thumbnails in the corner show what you’ve already covered.

You can browse the marked frames and click timestamps to replay sections while transcription runs. Once it finishes, edit each note or merge adjacent marks that cover the same request. Select 仅图文 (Images and text only) to drag out the notes and screenshots, or 图文和视频 (Images, text and video) to include the recording.

### Scrolling screenshots and the tray

Scroll through a long page, pause to annotate a detail, then keep scrolling. The finished screenshot includes your marks in one long image. During scrolling capture and screen recording, hold a number key from 1 to 5 and drag to draw a colored box.

The floating tray shows the two most recent items side by side. Open a preview to browse the entire batch. After closing the tray, you can restore the latest saved screenshot or recording from the menu bar, or open the save folder under 设置… → 文件与托盘 (Settings → Files and tray).

### Upgrading from the first release

The default shortcut has changed from Control + X to **Control + S**. With the included shortcut helper enabled, you can use it to reopen 屏幕批注 after quitting the main app.

The second release requires a Mac with Apple silicon running macOS 26 or later. Before upgrading, save any files you want to keep, quit the earlier version and disable any separate launcher you installed for it. Check permissions when you open the new version for the first time. Existing files stay in their original folder. See [Installation and launch](docs/Guide.en.md#installation-and-launch) and [File locations and cleanup](docs/Guide.en.md#file-locations-and-cleanup).

## v0.1.0 · Screenshot annotation and a floating tray

The first release lets you draw on screenshots, add text and collect several images in a floating tray to drag them out together.
