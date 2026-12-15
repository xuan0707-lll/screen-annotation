# 屏幕批注 (Screen Annotation) release notes

[简体中文](CHANGELOG.md) · **English** · [Deutsch](CHANGELOG.de.md)

## v0.2.0 · Record a walkthrough and review feedback by screenshot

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
