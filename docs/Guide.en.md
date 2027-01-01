# 屏幕批注 (Screen Annotation) user guide

[简体中文](使用说明.md) · **English** · [Deutsch](Anleitung.de.md)

[**Download for Apple silicon (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.3.2/Screen-Annotation-v0.3.2-mac-arm64.zip) · [**Download for Windows x64 (ZIP)**](https://github.com/xuan0707-lll/screen-annotation/releases/download/v0.3.2/Screen-Annotation-v0.3.2-win-x64.zip)

Press **Control + S (⌃S)** on Mac or **Ctrl + S** on Windows to open the capture toolbar. Circle a detail on the screenshot, choose 长截图 (Scrolling screenshot) for a whole conversation or select 录屏 (Screen recording) to demonstrate a task. The app uses Chinese labels. The screenshots in this guide show the Mac interface.

When you finish, click an item in the floating tray to preview it. For older files, click the Mac menu bar icon or right-click the app icon in the Windows system tray. Choose 设置… (Settings) and click 打开文件夹 (Open folder) under 文件与托盘 (Files and tray).

## Updating on Mac and Windows

Starting with v0.3.0, click 新版 (New version) in the floating tray when an update is available, or go to 设置 → 软件更新 → 检查更新 (Settings → Software update → Check for updates). For earlier versions, use the download above. All versions require you to unzip and install the update manually. While running, the app checks GitHub for stable releases once a day by default. It defers automatic checks during capture, recording and transcription. The update check reads public release information and sends no captures, recordings or notes. To turn it off, disable 自动检查更新 and click 保存设置 (Save settings).

Click 下载更新 (Download update) to get the ZIP for your system. You can cancel or retry a download. Once the SHA-256 check succeeds, 显示文件 (Show file) selects the ZIP in your system Downloads folder. Checking and downloading require access to GitHub. No account is needed.

Save any temporary items and quit the app before installing. On Mac, unzip the archive and replace 屏幕批注.app in its existing location. Confirm permissions again if macOS prompts you. On Windows, choose **Extract All**, then run Screen-Annotation.exe from the new folder with its accompanying files. Leave system protections enabled if the app is blocked.

## Installation and launch

### Mac

Version 0.3.2 requires a Mac with Apple silicon running macOS 26 or later. The package has an ad hoc signature and has not been notarized by Apple. Verify the source before opening it. Unzip the download and copy `屏幕批注.app` to either your personal Applications folder (`~/Applications`) or the system Applications folder (`/Applications`). You only need one copy. Double-click the app, then choose 设置… (Settings) from its menu bar icon.

屏幕录制 (Screen Recording) lets the app capture the display. 辅助功能 (Accessibility) allows it to distinguish clicks from drawing gestures during scrolling capture and recording. Allow 麦克风 (Microphone) access when you want to record your voice. Follow the macOS prompts, reopen the app and check the status at the top of Settings. The screenshot shows one possible setup. Adjust the audio switches to suit your needs.

<p align="center">
  <a href="设置.png"><img src="设置.png" width="495" alt="The Settings window showing permissions, shortcuts, recording and narration, and file and tray options"></a>
</p>

### If permissions stop working after an update

On Mac, this release fixes repeated permission prompts and a problem that prevented Settings from reopening. Click 重新检测 (Check again) in the app’s Settings to refresh the permission status.

If Screen Recording access is unavailable, press Control + S and choose a display in the macOS screen picker to allow a single screenshot. You can use 截全屏 (Full screen) or 截区域 (Capture area) on that image. Scrolling captures and video recordings still require Screen Recording access in System Settings.

macOS may ask you to grant access again after an update. If Screen Recording is already on but still fails after relaunching the app, open System Settings → Privacy & Security → Screen & System Audio Recording. Remove only the stale 屏幕批注 entry, add 屏幕批注.app from its current install location and switch it on. Quit and reopen the app, then click 重新检测 (Check again) in 设置… (Settings). If Accessibility access fails, follow the same steps under Privacy & Security → Accessibility.

### Mac shortcut after quitting

After installing the app, quit it from the menu bar. Double-click **启用退出后快捷键.command** in the unzipped folder to install a separate helper that starts when you log in. Reopen the app. If you see 退出屏幕批注（保留快捷键） (Quit Screen Annotation and keep the shortcut) in the menu, **Control + S** will work after you quit the main app. You can leave 登录时也启动主程序 (Also start the main app at login) turned off.

With just the app installed, the shortcut works while the main app is running. If you move the app or update the helper, quit the main app and run the enable script again. To disable the helper, quit the main app and double-click **停用退出后快捷键.command**. Your saved files and preferences will stay in place.

When upgrading from the first release, save any files you want to keep and quit the earlier version. If you installed a separate Control + X launcher, disable it in Login Items. Check permissions for the new version separately. Your old files stay in their original folder.

### Windows

Use Windows 10 x64 version 2004 (build 19041) or later, or Windows 11 x64. To check the version and build, press **Win + R**, enter `winver` and press Enter. In Settings → System → About, check that System type lists an x64-based processor and 64-bit Windows.

Download `Screen-Annotation-v0.3.2-win-x64.zip`. This portable build is unsigned. To verify the file, open PowerShell in the download folder and compare the result below with the SHA-256 on the [v0.3.2 release page](https://github.com/xuan0707-lll/screen-annotation/releases/tag/v0.3.2). If the values differ, discard the download.

```powershell
Get-FileHash -Algorithm SHA256 -Path .\Screen-Annotation-v0.3.2-win-x64.zip
```

If you are upgrading, quit the old version first. In File Explorer, right-click the new ZIP and choose **Extract All**. Inside the extracted folder, double-click **`Screen-Annotation.exe`**. Keep the executable, DLLs and resources together. To launch it from your desktop, create a shortcut to the executable.

Move the pointer to the display you want to capture and press **Ctrl + S**. **While this global shortcut is active, Ctrl + S opens the capture toolbar instead of saving your work in other apps.** To keep Ctrl + S for Save, right-click the annotation icon near the clock and choose 设置… → 快捷键 (Settings → Shortcuts). Select the 全局调起屏幕批注 field, press your preferred key combination and click 保存设置 (Save settings).

Press **right Alt + right Ctrl** together to cycle through modes before capture. To dismiss a stuck overlay, press **Ctrl + Shift + F12**. Unsaved changes may be lost. Windows reserves Ctrl + Shift + Esc for Task Manager.

Choose 关闭托盘并保留快捷键 (Close tray and keep shortcut) to put away the floating tray while the app continues running. After 退出屏幕批注 (Quit Screen Annotation), open `Screen-Annotation.exe` again to restore the shortcut. You can enable 登录时也启动主程序 (Start the main app at login) from the system tray menu.

### Other platforms

There are no supported builds for Intel Macs, 32-bit Windows, Windows on Arm, Linux, iOS, iPadOS or Android.

## Taking and annotating a screenshot

Move the pointer to the display you want to capture and press **Control + S** on Mac or **Ctrl + S** on Windows. The app opens a still image of that display so you can point out a sentence, a button or a gap in the layout. If the toolbar covers the area you need, drag the dotted handle on the left to another edge of the screen.

<p align="center">
  <a href="主工具条.png"><img src="主工具条.png" width="840" alt="The toolbar offers full-screen capture, area capture, scrolling screenshots and screen recording"></a>
</p>

Draw directly on the image to keep the whole display. To capture a smaller area, click 截区域 (Capture area), drag a rectangle and click 确认选区 (Confirm selection). Choose the pen, rectangle, ellipse or arrow tool, pick a color and drag with the left mouse button. To add text, select T and click where you want to type. You can also enter Chinese text here. Press Enter (Return on Mac) to confirm or hold Shift as you press it for a new line. You can use the mosaic tool to obscure private details before sharing.

Undo a mistake or use the eraser to remove part of a stroke. Click 完成 (Done) to add the screenshot to the tray. Switch windows and press your capture shortcut again to collect more images. To use one image on its own, open it in the tray and choose 复制图片 (Copy image).

## Scrolling screenshots

Imagine a chat app with a conversation list on the left and a long thread on the right. Scroll to the first message you want in the image, open the capture toolbar and choose 长截图 (Scrolling screenshot). By default, the app captures the current display. To keep just the messages, click 框选范围 (Select area) and draw a box around the thread. Try to leave the fixed sidebar and message field outside the box.

Click 开始长截图 (Start scrolling capture). When the button on the right changes to 完成长截图 (Finish scrolling capture), move the pointer over the thread and scroll down with two fingers or the mouse wheel. The pixel count in the toolbar shows the height of the image assembled so far.

**On Windows, check that the page moves and the number next to 已截 (Captured) increases.** If the page moves but the height stays the same, scroll in smaller steps so a few lines remain visible between views. If the page itself stays still, release the mouse button, point at the scrollable text and hold **Space** as you scroll. This passes input directly to the window underneath and also works while recording. Release Space before drawing again.

<p align="center">
  <a href="长图采集中.png"><img src="长图采集中.png" width="840" alt="The scrolling capture toolbar displays the current image height and the finish button"></a>
</p>

Wait for scrolling to settle, then drag with the left mouse button to annotate. Release the button to continue scrolling. For a quick rectangle, **hold a number key, drag from one corner to the opposite corner and release the mouse button**. On a trackpad, press down and drag. The [shortcut reference](#shortcut-reference) lists the colors.

Leave some of the previous view visible each time you scroll so the app can line up consecutive sections. **When you scroll back up and the views align, the app trims the image at the bottom of the current view, including any marks below it.** To keep the lower sections, click 完成长截图 (Finish scrolling capture) before going back. You can save a PNG even if you only annotated the first screen.

Switching apps hides the scrolling capture overlay. Return to the original page and press your capture shortcut to resume editing. Finish or cancel the current capture before starting another.

## Recording a walkthrough

### Choose the recording area and audio

Open the capture toolbar and click 录屏 (Screen recording). Starting right away records the current display. To show just one window, click 框选范围 (Select area) first and leave other windows and notifications outside the selection. The full screenshot for each mark uses the same recording area.

<p align="center">
  <a href="录屏准备.png"><img src="录屏准备.png" width="840" alt="The recording toolbar with microphone and transcription enabled"></a>
</p>

On a fresh install, the microphone and system audio are off by default. Open 声音 (Audio) to choose 麦克风 (Microphone) for your voice, 系统声音 (System audio) for computer playback, or both.

For automatic transcription, click 麦克风关 (Microphone off) and check that the toolbar shows **麦克风开 · 转写** (Microphone on · Transcription). You can toggle 讲解转文字 (Transcribe narration) under 声音 (Audio) for this recording. Only microphone input is transcribed.

On a fresh Windows install, transcription is enabled by default. To change this for future recordings, open 设置… → 录屏与讲解 (Settings → Recording and narration), change 按画面标记分段转写 (Transcribe by mark) and save the settings. The ZIP includes whisper.cpp and a quantized multilingual Whisper Base model configured for Chinese speech. Transcription runs offline at no charge without a separate model download, sign-in or API key.

On Mac, click the red circle or press **Command + Return**. Wait for the timer to appear before speaking. The level meter beside the microphone responds to your voice. Click the pause button next to the timer to stop capturing video and audio temporarily. The app releases the microphone during the pause and reconnects it on resume if it was enabled for this recording. Click the red square or press **Option + Command + Return** to finish. Transcription reads the recorded audio track. The microphone stays free while you open the tray or wait for the transcript.

**Windows.** Click the red circle or press **Ctrl + Enter**. Wait for the timer before speaking. Use the pause button beside the timer to pause or resume the recording. Pausing releases the microphone and resuming reconnects it if you enabled it. To stop, click the red square or press **Ctrl + Alt + Enter**. The app saves a WebM video with the selected audio mixed into one track. If transcription is enabled, the app processes microphone audio separately after you stop. Processing time depends on your computer and the length of the recording. If the app cannot access the microphone, check the microphone privacy settings for desktop apps in Windows, or turn the microphone off and try again.

<p align="center">
  <a href="录制中.png"><img src="录制中.png" width="840" alt="During recording, the timer and the pause and stop buttons appear on the right"></a>
</p>

### Use the screen while drawing

If the toolbar at the top covers your browser tabs or the + button, drag the six dots at its left end to move it out of the way. You can then switch tabs or open a new one without interrupting the recording. To dock the toolbar, release the six dots at an edge of the screen. The next time you open the toolbar, it returns to the edge where you last docked it.

Click to interact with the original interface, for example to pause a video. Drag with the left mouse button to draw and scroll with two fingers or the mouse wheel as usual. To select text, scrub through a video or move an item on the original page, hold **Option** on Mac or **left Alt** or **Space** on Windows before dragging. On Windows, release the key to resume drawing. This also works during scrolling capture.

Hold a number key from **1 to 5** and drag to draw a colored rectangle. You can also choose an ellipse or arrow. On Mac, you can also hold a number key and click to mark a single point. Rectangles and ellipses on Mac try to follow a moving object for about three seconds before fading out. Tracking can stop earlier if the object is obscured. On Windows, the marks fade after about three seconds. Pause the player yourself to mark a moving object. Numbered thumbnails in the upper right show what you’ve marked. Drag 标记 (Marks) to move the strip or click the minus sign to collapse it. The strip stays out of the finished video.

### Mac only · Pause a webpage or video while drawing a box

To mark a moving object precisely, choose 打开网页或视频讲解… (Open a webpage or video for narration) in the menu bar before recording. Paste the URL and click 打开网页 (Open webpage), or click 从电脑选择视频… (Choose a video from this Mac). This window is separate from your usual browser. For a page that requires a sign-in, you can use the Chrome extension described below.

With the pointer inside the recording area, hold a number key from 1 to 5. When 画面已暂停 (Playback paused) appears, take your time drawing the rectangle. Release the mouse button to restore the previous playback state. A video that was already paused stays paused. **Screen recording and narration continue while you line up the box.** Each pause of the source content lasts up to about a minute. Pressing and releasing a number key alone creates no mark.

Pause and resume have been tested on a live interactive webpage with a rotating animation. You can still record and annotate ordinary apps and unsupported webpages while their content continues playing. To stop on a specific frame, you can also use the player’s own pause button first.

### Mac only · Optional Chrome extension

To keep your current tab’s sign-in session, open `chrome://extensions` in Chrome. Turn on 开发者模式 (Developer mode), click 加载已解压的扩展程序 (Load unpacked) and select the 网页联动 folder from the unzipped download. Keep that folder in place while you use the extension.

Open 屏幕批注, return to the webpage you want to record and click the extension icon once. Start recording within two minutes of seeing 待 (Waiting). The badge changes to 连 (Connected) when the page is connected and 停 (Paused) when the content is paused. The extension exchanges control signals over a local address on your Mac and disconnects when recording stops. Reconnect the page you want to control after refreshing or switching tabs.

## Reviewing and sharing

### Find a recent capture

After you finish a screenshot or stop recording, the tray shows the two most recent items. Open one and use the left and right arrows to browse the rest of the batch. To bring back the tray, choose 显示批注托盘 (Show annotation tray) from the Mac menu bar or the Windows system tray menu. If you closed the tray or restarted the app, use 找回最近的录屏 (Restore latest recording) or 找回最近的截图 (Restore latest screenshot) in the same menu. Each command restores the most recently saved item of that type. Look in the save folder for older files.

<p align="center">
  <a href="托盘.png"><img src="托盘.png" width="560" alt="A scrolling screenshot and a recording being transcribed appear side by side in the tray"></a>
</p>

### How marks and speech fit together

**Each new mark starts a new note.** In the product page example below, at 01:01 you draw a box around the rotating object and say, “Pause at the side view so people can see how thick it is.” At 02:02 you circle the color options on the right and say, “Move this row of colors below the preview.” All the narration from 01:01 up to 02:02 belongs to Mark 1, even if you pause for a long time between sentences.

<p align="center">
  <a href="录屏讲解预览.png"><img src="录屏讲解预览.png" width="840" alt="Mark 1 covers the object&#x27;s rotation and Mark 2 covers the position of the color options"></a>
</p>

With transcription enabled on either platform, speech before the first mark goes under 开场说明 (Introduction). The final note runs until recording stops. If you speak throughout without drawing, the transcript appears under 录屏口述 (Recording narration).

If you leave the microphone or transcription off, the app still starts a new note with each mark. You can enter text under the screenshots yourself.

Click the video in the tray to open 标记与讲解 (Marks and narration). Select a thumbnail to see the whole frame or a timestamp to jump to that part of the video. Once transcription finishes, check the names and numbers and edit the text under each screenshot. Changes save automatically. If two marks cover the same request, click “…” on the later note and choose 与上一条合并 (Merge with previous). Both images are kept. The same menu lets you adjust the timing or delete a note. To add a comment, pause at the relevant point in the video and click the plus sign in the upper right.

On Mac, the default is 保留全部文字 (Keep full transcript). Under 设置… → 录屏与讲解 (Settings → Recording and narration), you can switch to 本机 AI 整理 (Organize with on-device AI). Speech recognition depends on the languages and local resources available on your system. First use may require a download. Organizing the transcript also requires a local language model. If one is unavailable, the original transcript is retained. Windows supports manual edits to the transcript. The on-device AI option for organizing it is available only on Mac.

### Share with an AI assistant

| What you want to share | What to do | What’s included |
| --- | --- | --- |
| Feedback from one recording | In the video preview, choose 仅图文 (Images and text only). Drag 拖给 AI (Drag to AI) from the lower right into the chat. | Markdown notes and the marked JPGs for this recording |
| A walkthrough showing movement | Choose 图文和视频 (Images, text and video) in the same place and drag. | The notes and images plus the MP4 (Mac) or WebM (Windows) |
| One Windows screenshot or recording | Drag the thumbnail from the small tray. From a preview, drag the image itself or the 单拖视频 (Video only) button. | A single PNG or WebM without companion files |
| One marked frame on Windows | After transcription and saving finish, drag the thumbnail next to a mark in the video preview. | The JPG for that mark |
| The entire batch | Close the preview and wait for transcription to finish. On Windows, drag **拖整批** (Drag all), which appears with two or more items. On Mac, drag any thumbnail in the small tray. | All tray items, including those outside the current view, plus each recording’s notes and marked images |
| Just the text | In the video preview, click 复制文字 (Copy text). | Text you can paste into a chat |

**Each marked JPG shows the entire recording area at that moment.** To share only part of the screen, select the area before you begin recording. Files dragged from the preview exclude the local editing data. Some chat apps accept only certain formats, so check the attachments before you send the message. 屏幕批注 never sends messages on your behalf.

### If a Windows chat does not accept a drop

While **转写中…** (Transcribing) is visible, you can already drag a single video or screenshot from the tray. For a recording with notes, wait for the text to appear and any edits to save before dragging 拖给 AI (Drag to AI).

If Doubao, WorkBuddy or another chat does not accept several files together, try a single PNG. Right-click the screenshot in the tray, choose **复制图片** (Copy image), click in the chat’s message field and press **Ctrl + V**. If the newest capture is a screenshot, **复制** (Copy) on the tray copies it directly.

For a manual upload, right-click a thumbnail and choose **定位文件** (Show in File Explorer), or click the same button in the preview. File Explorer selects the original. Use the chat’s attachment picker to upload a supported file. If the chat rejects WebM, try attaching the relevant JPGs one at a time and paste the narration using 复制文字 (Copy text).

## File locations and cleanup

### Open the save folder

Choose 设置… → 文件与托盘 → 打开文件夹 (Settings → Files and tray → Open folder). In Finder on Mac, press **Command + Shift + G**, paste the path below and press Return. On Windows, paste the path into the address bar of File Explorer.

Automatic cleanup is off by default. Your screenshots, recordings and companion files stay in 已保留 (Kept files) after you close the floating tray or quit.

| Platform | Default save folder |
| --- | --- |
| Mac | `~/Library/Application Support/screen-annotation-preview/annotation-tray/已保留/` |
| Windows | `%APPDATA%\screen-annotation-preview\annotation-tray\已保留\` |

When you enable automatic cleanup, new files go into the **temporary folder** for your platform. Existing files in 已保留 stay in place.

| Platform | Temporary folder |
| --- | --- |
| Mac | `~/Library/Application Support/screen-annotation-preview/annotation-tray/` |
| Windows | `%APPDATA%\screen-annotation-preview\annotation-tray\` |

If you used v0.1.0, look in the **first release’s screenshot folder** for images still on your Mac. The new version leaves old files in their original location.

```text
~/Library/Application Support/inspiration-annotation/annotation-tray/
```

### Identify the files for a recording

Files for the same recording share a filename prefix. The examples use `批注-时间戳-编号` to represent the prefix, which contains a timestamp and an identifier.

| Example filename | Contents |
| --- | --- |
| `批注-时间戳-编号.png` | An ordinary or scrolling screenshot with annotations included |
| `批注-时间戳-编号.mp4` (Mac) or `批注-时间戳-编号.webm` (Windows) | The full recording with the audio you chose to capture |
| `批注-时间戳-编号-标记1.jpg` | The full frame when you made the mark. Merged notes with several images also have an image number in each filename. |
| `批注-时间戳-编号.mp4.md` or `批注-时间戳-编号.webm.md` | Readable Markdown notes with timestamps and links to images in the same folder |
| `批注-时间戳-编号.mp4.json` or `批注-时间戳-编号.webm.json` | Timing, text and image data used when you edit the notes again. This file may contain private content. |

To back up a recording, wait for saving and any transcription to finish. Copy files with the same prefix into one folder and keep their original names. For reading the illustrated notes alone, keep the Markdown file and its JPGs. Make edits in the video preview if you want them to appear in the tray. Changes made to the Markdown file separately do not sync back to the app.

### Closing the tray and deleting files

With the default settings, closing the tray puts the batch away and keeps the originals. To remove one item, right-click its thumbnail and select 删除这张 (Delete this image) or 删除这段录屏 (Delete this recording). **Deleting from the tray permanently removes the original and any companion files for that recording, bypassing the Recycle Bin or Trash.** To keep a recovery option, wait for any transcription to finish, quit the app and move the entire group to the Recycle Bin in File Explorer or the Trash in Finder.

With automatic cleanup enabled, the app removes temporary originals when you close the tray or quit the app normally. On Mac, cleanup also runs when another app accepts a full batch dragged from an unpinned tray. Pin the tray to keep it open after dragging out a batch. Dragging from 拖给 AI (Drag to AI) in the video preview also keeps the current batch in the tray. To keep temporary files that are still in the tray, turn off automatic cleanup and save your settings before closing the tray.

On Windows, dragging temporary files creates hard links in a folder whose name starts with `.handoff-win-` inside the temporary folder. The receiving app can keep reading those files after the tray closes, so they can still occupy disk space. The app removes the links on its next launch once the folder is more than 24 hours old. If a file is still in use, cleanup may have to wait for a later launch. Keep a separate copy of any file you need beyond the transfer.

On Mac, dragging files into another app can leave hidden folders beginning with `.handoff-` in the temporary folder. Press **Command + Shift + .** in Finder to show or hide them. They hold links to local files for the receiving app. Those files may still take up disk space after you delete the originals. Some chats rely on these links to open attachments. Move a hidden folder to the Trash only after you confirm the attachments are uploaded, saved elsewhere or no longer needed. Keep the settings file and shortcut helper in the parent folder when cleaning up.

## Shortcut reference

| Action | Mac | Windows |
| --- | --- | --- |
| Open the capture toolbar | **Control + S** (⌃S) | **Ctrl + S** |
| Cycle through modes before capture | Right Option + right Command | Right Alt + right Ctrl |
| Draw a colored rectangle | Hold 1–5 and drag | Hold 1–5 and drag |
| Drag in the underlying app | Hold Option and drag during recording | Hold left Alt or Space and drag |
| Start a recording in 录屏 mode | Command + Return | Ctrl + Enter |
| Stop recording | Option + Command + Return | Ctrl + Alt + Enter |
| Dismiss the overlay in an emergency | **Control + Shift + Esc** | **Ctrl + Shift + F12** |

For quick rectangles, use 1 for red, 2 for blue, 3 for purple, 4 for green and 5 for yellow. To pause or resume a recording, click the button next to the timer. No pause shortcut is assigned by default.

To change a launch or recording shortcut, open 设置… → 快捷键 (Settings → Shortcuts), click the corresponding field, press the new combination and click 保存设置 (Save settings). Emergency dismissal can discard unsaved work. To keep a scrolling screenshot or recording, use 完成长截图 (Finish scrolling capture) or the red stop button.
