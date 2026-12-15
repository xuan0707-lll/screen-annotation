# 屏幕批注 (Screen Annotation) user guide

[简体中文](使用说明.md) · **English** · [Deutsch](Anleitung.de.md)

**Press Control + S (⌃S) to open 屏幕批注.** To point out a text change, circle it on the screenshot. Choose 长截图 (Scrolling screenshot) for a whole conversation, or 录屏 (Screen recording) to demonstrate an animation or walk through a task.

When you finish, click an item in the floating tray at the side of the screen to preview it. For older files, click the annotation icon in the macOS menu bar, choose 设置… (Settings) and click 打开文件夹 (Open folder) under 文件与托盘 (Files and tray).

## Installation and launch

### First use

Version 0.2.0, the second release, requires a Mac with Apple silicon running macOS 26 or later. The package is signed locally and has not been notarized by Apple. Verify the source before opening it. Unzip the download and copy `屏幕批注.app` to either your personal Applications folder (`~/Applications`) or the system Applications folder (`/Applications`). You only need one copy. Double-click the app, then choose 设置… (Settings) from its menu bar icon.

屏幕录制 (Screen Recording) lets the app capture the display. 辅助功能 (Accessibility) allows it to distinguish clicks from drawing gestures during scrolling capture and recording. Allow 麦克风 (Microphone) access when you want to record your voice. Follow the macOS prompts, reopen the app and check the status at the top of Settings. The screenshot shows one possible setup. Adjust the audio switches to suit your needs.

![The Settings window showing permissions, shortcuts, recording and narration, and file and tray options](设置.png)

### Keep the shortcut available after quitting

After installing the app, quit it from the menu bar. Double-click **启用退出后快捷键.command** in the unzipped folder to install a separate helper that starts when you log in. Reopen the app. If you see 退出屏幕批注（保留快捷键） (Quit Screen Annotation and keep the shortcut) in the menu, **Control + S** will work after you quit the main app. You can leave 登录时也启动主程序 (Also start the main app at login) turned off.

With just the app installed, the shortcut works while the main app is running. If you move the app or update the helper, quit the main app and run the enable script again. To disable the helper, quit the main app and double-click **停用退出后快捷键.command**. Your saved files and preferences will stay in place.

When upgrading from the first release, save any files you want to keep and quit the earlier version. If you installed a separate Control + X launcher, disable it in Login Items. Check permissions for the new version separately. Your old files stay in their original folder.

## Taking and annotating a screenshot

Move the pointer to the display you want to capture and press **Control + S**. The app opens a still image of that display so you can point out a sentence, a button or a gap in the layout. If the toolbar covers the area you need, drag the dotted handle on the left to another edge of the screen.

![The toolbar offers full-screen capture, area capture, scrolling screenshots and screen recording](主工具条.png)

Draw directly on the image to keep the whole display. To capture a smaller area, click 截区域 (Capture area), drag a rectangle and click 确认选区 (Confirm selection). Choose the pen, rectangle, ellipse or arrow tool, pick a color and drag with the left mouse button. To add text, choose the text tool and click where you want to type. Press Return to confirm or Shift + Return for a new line. You can use the mosaic tool to obscure private details before sharing.

Undo a mistake or use the eraser to remove part of a stroke. Click 完成 (Done) to add the screenshot to the tray. Switch windows and press ⌃S again to collect more images. To use one image on its own, open it in the tray and choose 复制图片 (Copy image).

## Scrolling screenshots

Imagine a chat app with a conversation list on the left and a long thread on the right. Scroll to the first message you want in the image, press ⌃S and choose 长截图 (Scrolling screenshot). By default, the app captures the current display. To keep just the messages, click 框选范围 (Select area) and draw a box around the thread. Try to leave the fixed sidebar and message field outside the box.

Click 开始长截图 (Start scrolling capture). When the button on the right changes to 完成长截图 (Finish scrolling capture), move the pointer over the thread and scroll down with two fingers or the mouse wheel. The pixel count in the toolbar shows the height of the image assembled so far.

![The scrolling capture toolbar displays the current image height and the finish button](长图采集中.png)

Wait for scrolling to settle, then drag with the left mouse button to annotate. Release the button to continue scrolling. For a quick rectangle, **hold a number key, drag from one corner to the opposite corner and release the mouse button**. On a trackpad, press down and drag. The [shortcut reference](#shortcut-reference) lists the colors.

Leave some of the previous view visible each time you scroll so the app can line up consecutive sections. **When you scroll back up and the views align, the app trims the image at the bottom of the current view, including any marks below it.** To keep the lower sections, click 完成长截图 (Finish scrolling capture) before going back. You can save a PNG even if you only annotated the first screen.

Switching apps hides the scrolling capture overlay. Return to the original page and press ⌃S to resume editing. Finish or cancel the current capture before starting another.

## Recording a walkthrough

### Choose the recording area and audio

Press ⌃S and click 录屏 (Screen recording). Starting right away records the current display. To show just one window, click 框选范围 (Select area) first and leave other windows and notifications outside the selection. The full screenshot for each mark uses the same recording area.

![The recording toolbar with microphone and transcription enabled](录屏准备.png)

On a fresh install, the microphone and system audio are off by default. For illustrated notes, click 麦克风关 (Microphone off) and check that the toolbar shows **麦克风开 · 转写** (Microphone on · Transcription). Open 声音 (Audio) to control the microphone, system audio and 讲解转文字 (Transcribe narration) separately. Turn on 系统声音 (System audio) to include sounds playing on your Mac. Automatic transcription uses only the microphone track.

Click the red circle or press **Command + Return**. Wait for the timer to appear before speaking. The level meter beside the microphone responds to your voice. Click the pause button next to the timer to stop capturing video and audio temporarily. The app releases the microphone during the pause and reconnects it on resume if it was enabled for this recording. Click the red square or press **Option + Command + Return** to finish. Transcription reads the recorded audio track. The microphone stays free while you open the tray or wait for the transcript.

![During recording, the timer and the pause and stop buttons appear on the right](录制中.png)

### Use the screen while drawing

Click to interact with the original interface, for example to pause a video. Drag with the left mouse button to draw and scroll with two fingers or the mouse wheel as usual. To select text, scrub through a video or move an item on the original page, hold **Option** before dragging. Immediately after choosing a drawing tool, the first click goes to that tool.

Hold a number key and click to mark a single point, or hold the key and drag to draw a rectangle. You can also choose an ellipse or arrow. Rectangles and ellipses try to follow a moving object for about three seconds before fading out. Tracking can stop earlier if the object is obscured. Numbered thumbnails in the upper right show what you’ve marked. Drag 标记 (Marks) to move the strip or click the minus sign to collapse it. The strip stays out of the finished video.

### Pause a webpage or video while drawing a box

To mark a moving object precisely, choose 打开网页或视频讲解… (Open a webpage or video for narration) in the menu bar before recording. Paste the URL and click 打开网页 (Open webpage), or click 从电脑选择视频… (Choose a video from this Mac). This window is separate from your usual browser. For a page that requires a sign-in, you can use the Chrome extension described below.

With the pointer inside the recording area, hold a number key from 1 to 5. When 画面已暂停 (Playback paused) appears, take your time drawing the rectangle. Release the mouse button to restore the previous playback state. A video that was already paused stays paused. **Screen recording and narration continue while you line up the box.** Each pause of the source content lasts up to about a minute. Pressing and releasing a number key alone creates no mark.

Pause and resume have been tested on a live interactive webpage with a rotating animation. You can still record and annotate ordinary apps and unsupported webpages while their content continues playing. To stop on a specific frame, you can also use the player’s own pause button first.

### Optional Chrome extension

To keep your current tab’s sign-in session, open `chrome://extensions` in Chrome. Turn on 开发者模式 (Developer mode), click 加载已解压的扩展程序 (Load unpacked) and select the 网页联动 folder from the unzipped download. Keep that folder in place while you use the extension.

Open 屏幕批注, return to the webpage you want to record and click the extension icon once. Start recording within two minutes of seeing 待 (Waiting). The badge changes to 连 (Connected) when the page is connected and 停 (Paused) when the content is paused. The extension exchanges control signals over a local address on your Mac and disconnects when recording stops. Reconnect the page you want to control after refreshing or switching tabs.

## Reviewing and sharing

### Find a recent capture

After you finish a screenshot or stop recording, the tray shows the two most recent items. Open one and use the left and right arrows to browse the rest of the batch. To bring back the tray, choose 显示批注托盘 (Show annotation tray) in the menu bar. If you closed the tray or restarted the app, use 找回最近的录屏 (Restore latest recording) or 找回最近的截图 (Restore latest screenshot) in the same menu. Each command restores the most recently saved item of that type. Look in the save folder for older files.

![A scrolling screenshot and a recording being transcribed appear side by side in the tray](托盘.png)

### How marks and speech fit together

**Each new mark starts a new note.** In the product page example below, at 01:01 you draw a box around the rotating object and say, “Pause at the side view so people can see how thick it is.” At 02:02 you circle the color options on the right and say, “Move this row of colors below the preview.” All the narration from 01:01 up to 02:02 belongs to Mark 1, even if you pause for a long time between sentences.

![Mark 1 covers the object's rotation and Mark 2 covers the position of the color options](录屏讲解预览.png)

Speech before the first mark goes under 开场说明 (Introduction). The final note runs until recording stops. If you speak throughout without drawing, the transcript appears under 录屏口述 (Recording narration).

Click the video in the tray to open 标记与讲解 (Marks and narration). You can review images while transcription runs. Select a thumbnail to see the whole frame or a timestamp to jump to that part of the video. Once transcription finishes, edit the text directly. Changes save automatically. If two marks cover the same request, click “…” on the later note and choose 与上一条合并 (Merge with previous). Both images are kept. The same menu lets you adjust the timing or delete a note. To add a comment, pause at the relevant point in the video and click the plus sign in the upper right.

The default is 保留全部文字 (Keep full transcript). Under 设置… → 录屏与讲解 (Settings → Recording and narration), you can switch to 本机 AI 整理 (Organize with on-device AI). Speech recognition depends on the languages and local resources available on your system. First use may require a download. Organizing the transcript also requires a local language model. If one is unavailable, the original transcript is retained. It’s worth replaying names and numbers before you share.

### Share with an AI assistant

| What you want to share | What to do | What’s included |
| --- | --- | --- |
| Feedback from one recording | In the video preview, choose 仅图文 (Images and text only). Drag 拖给 AI (Drag to AI) from the lower right into the chat. | Markdown notes and the marked JPGs for this recording |
| A walkthrough showing movement | Choose 图文和视频 (Images, text and video) in the same place and drag. | The notes and images plus the MP4 |
| A batch of screenshots and recordings | Drag a thumbnail directly from the floating tray. | The whole batch, including items on other pages and each recording’s accompanying notes and images |
| Just the transcript | In the video preview, click 复制文字 (Copy text). | Text you can paste into a chat |

**Each marked JPG shows the entire recording area at that moment.** To share only part of the screen, select the area before you begin recording. Files dragged from the preview exclude the local editing data. Some chat apps accept only certain formats, so check the attachments before you send the message. 屏幕批注 never sends messages on your behalf.

## File locations and cleanup

### Open the save folder

Choose 设置… → 文件与托盘 → 打开文件夹 (Settings → Files and tray → Open folder). You can also press **Command + Shift + G** in Finder, paste one of the full paths below and press Return. The leading `~` stands for your home folder.

Automatic cleanup is off on a fresh install. The **default save folder** stores ordinary and scrolling screenshots, recordings and their companion files. You can still open them here after closing the tray, dragging out a batch or quitting the app.

```text
~/Library/Application Support/screen-annotation-preview/annotation-tray/已保留/
```

When you enable 整批拖出或关闭托盘后清理临时原件 (Clean up temporary originals after dragging out a batch or closing the tray), new files go into the **temporary folder** below. Existing files in 已保留 stay in place.

```text
~/Library/Application Support/screen-annotation-preview/annotation-tray/
```

If you used v0.1.0, look in the **first release’s screenshot folder** for images still on your Mac. The new version leaves old files in their original location.

```text
~/Library/Application Support/inspiration-annotation/annotation-tray/
```

### Identify the files for a recording

Files for the same recording share a filename prefix. The examples use `批注-时间戳-编号` to represent the prefix, which contains a timestamp and an identifier.

| Example filename | Contents |
| --- | --- |
| `批注-时间戳-编号.png` | An ordinary or scrolling screenshot with annotations included |
| `批注-时间戳-编号.mp4` | The full recording with the audio you chose to capture |
| `批注-时间戳-编号-标记1.jpg` | The full frame when you made the mark. Merged notes with several images also have an image number in each filename. |
| `批注-时间戳-编号.mp4.md` | Readable Markdown notes with timestamps and links to images in the same folder |
| `批注-时间戳-编号.mp4.json` | Timing, text and image data used when you edit the notes again. This file may contain private content. |

To back up a recording, wait for transcription and saving to finish. Copy files with the same prefix into one folder and keep their original names. For reading the illustrated notes alone, keep the Markdown file and its JPGs. Make edits in the video preview if you want them to appear in the tray. Changes made to the Markdown file separately do not sync back to the app.

### Closing the tray and deleting files

With the default settings, closing the tray puts the batch away and keeps the originals. To remove one item, right-click its thumbnail and select 删除这张 (Delete this image) or 删除这段录屏 (Delete this recording). **Deleting from the tray permanently removes the original and any companion files for that recording, bypassing the Trash.** If you want the option to recover the files, wait for transcription to finish, quit the app and move the entire group to the Trash in Finder.

With automatic cleanup enabled, the app removes temporary originals when another app accepts a full batch dragged from an unpinned tray, when you close the tray, or when you quit the app normally. Pin the tray to keep it open after dragging out a batch. Dragging from 拖给 AI (Drag to AI) in the video preview also keeps the current batch in the tray. To keep temporary files that are still in the tray, turn off automatic cleanup and save your settings before closing the tray.

Dragging files into another app can leave hidden folders beginning with `.handoff-` in the temporary folder. Press **Command + Shift + .** in Finder to show or hide them. They hold links to local files for the receiving app. Those files may still take up disk space after you delete the originals. Some chats rely on these links to open attachments. Move a hidden folder to the Trash only after you confirm the attachments are uploaded, saved elsewhere or no longer needed. Keep the settings file and shortcut helper in the parent folder when cleaning up.

## Shortcut reference

| Action | Default shortcut or gesture |
| --- | --- |
| Open the app globally | **Control + S** (⌃S). Command + S (⌘S) still works as the usual Save shortcut. |
| Cycle through modes before capture | Press right Option and right Command together to cycle through full screen, selected area, scrolling screenshot and screen recording. |
| Draw a colored rectangle | During scrolling capture or recording, hold a number key and drag with the left mouse button. Use 1 for red, 2 for blue, 3 for purple, 4 for green and 5 for yellow. |
| Interact with the underlying page | Hold Option and drag during recording. |
| Start a recording | Choose 录屏 (Screen recording), then press Command + Return. |
| Pause or resume recording | Click the button next to the timer. No shortcut is assigned by default. |
| Stop recording | Option + Command + Return |
| Dismiss the overlay in an emergency | **Control + Shift + Esc** or 紧急收起批注层 (Dismiss annotation overlay) in the menu bar |

To change a launch or recording shortcut, open 设置… → 快捷键 (Settings → Shortcuts), click the corresponding field, press the new combination and click 保存设置 (Save settings). Emergency dismissal can discard unsaved work. To keep a scrolling screenshot or recording, use 完成长截图 (Finish scrolling capture) or the red stop button.
