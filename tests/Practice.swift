import AppKit
import AVKit
import AVFoundation

func logLine(_ line: String) { print(line); fflush(stdout) }

@MainActor
final class Practice: NSObject, NSApplicationDelegate, NSTextViewDelegate {
    var window: NSWindow!
    let scroll = NSScrollView()
    let note = NSTextView(frame: .zero)
    let status = NSTextField(labelWithString: "")
    let player = AVPlayer()
    let video = AVPlayerView()
    let button = NSButton(title: "播放视频", target: nil, action: nil)
    var clicks = 0
    var offset = 0, selected = 0
    var isPlaying = false
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationDidFinishLaunching(_ notification: Notification) {
        let safe = NSScreen.main!.visibleFrame
        let w0 = min(1050,safe.width*0.76), h0 = min(735,safe.height*0.82)
        let rect = NSRect(x:floor(safe.midX-w0/2),y:floor(safe.midY-h0/2),width:w0,height:h0)
        window = NSWindow(contentRect: rect, styleMask: [.titled,.closable,.miniaturizable], backing: .buffered, defer:false)
        window.title = "批注体验 · 验收页"
        window.level = .normal
        window.collectionBehavior = [.managed]
        window.hidesOnDeactivate = false
        window.setFrame(rect,display:false)
        window.isReleasedWhenClosed = false
        window.appearance = NSAppearance(named: .aqua)
        let root = window.contentView!
        let w = root.bounds.width, h = root.bounds.height, side = max(278, floor(w * 0.25))
        let pane = NSView(frame:NSRect(x:0,y:0,width:side,height:h))
        pane.wantsLayer = true
        pane.layer!.backgroundColor = NSColor(calibratedRed:0.925,green:0.948,blue:0.965,alpha:1).cgColor
        root.addSubview(pane)
        func label(_ text:String,_ top:CGFloat,_ size:CGFloat,_ height:CGFloat,_ bold:Bool = false) {
            let l=NSTextField(wrappingLabelWithString:text)
            l.frame = NSRect(x:22,y:h-top-height,width:side-44,height:height)
            l.font = .systemFont(ofSize:size,weight:bold ? .semibold : .regular)
            l.textColor = bold ? .labelColor : .secondaryLabelColor
            pane.addSubview(l)
        }
        label("屏幕批注体验",58,22,34,true)
        label("左边的播放器会留在原位。请在右边的正文上滚动，再停下来圈出一行字。",99,14,70)
        let vh = min((side-44)*9/16, h*0.29)
        video.frame = NSRect(x:22,y:h-169-vh,width:side-44,height:vh)
        video.controlsStyle = .none
        video.player = player
        video.wantsLayer = true
        video.layer?.cornerRadius=9
        video.layer?.masksToBounds=true
        pane.addSubview(video)
        if let mediaURL = Bundle.main.url(forResource:"demo",withExtension:"mp4") ?? (CommandLine.arguments.count > 1 ? URL(fileURLWithPath:CommandLine.arguments[1]) : nil) {
            let item = AVPlayerItem(url: mediaURL)
            player.replaceCurrentItem(with:item)
            player.isMuted = true
            NotificationCenter.default.addObserver(self,selector:#selector(replay),name:AVPlayerItem.didPlayToEndTimeNotification,object:item)
        }
        button.frame=NSRect(x:20,y:h-224-vh,width:side-40,height:40)
        button.bezelStyle = .rounded
        button.controlSize = .large
        button.target=self
        button.action=#selector(toggleVideo)
        pane.addSubview(button)
        status.frame=NSRect(x:23,y:h-347-vh,width:side-46,height:104)
        status.maximumNumberOfLines = 5
        status.font = .monospacedDigitSystemFont(ofSize:15,weight:.medium)
        status.textColor = NSColor(calibratedRed:0.12,green:0.28,blue:0.37,alpha:1)
        pane.addSubview(status)
        scroll.frame = NSRect(x:side,y:0,width:w-side,height:h)
        scroll.hasVerticalScroller=true
        scroll.autohidesScrollers = true
        scroll.drawsBackground=true
        let bodyWidth=scroll.contentSize.width
        note.frame=NSRect(x:0,y:0,width:bodyWidth,height:h)
        note.minSize = NSSize(width:0,height:h)
        note.maxSize = NSSize(width:CGFloat.greatestFiniteMagnitude,height:CGFloat.greatestFiniteMagnitude)
        note.isHorizontallyResizable=false
        note.isVerticallyResizable=true
        note.autoresizingMask = [.width]
        note.textContainerInset=NSSize(width:34,height:46)
        note.textContainer!.containerSize=NSSize(width:bodyWidth-68,height:.greatestFiniteMagnitude)
        note.textContainer!.widthTracksTextView=true
        note.isEditable=false
        note.isSelectable=true
        note.backgroundColor = .white
        let subjects = ["清晨的街口","远处的山坡","书店的玻璃门","窗边的木桌","铺着落叶的小路","桥下的河面","老街拐角的咖啡馆","阳台上的盆栽","公园里的长椅","站台边的路灯","通往湖边的石阶","屋顶的瓦片","门前的花坛","摆满旧书的架子","山脚下的小屋","沿河的步道","庭院里的石墙","街边的邮筒","小巷深处的木门","教室里的黑板"]
        let remarks = ["可以再亮一点，让前景看起来更清晰。","有一片暖黄色的光，想保留这个颜色。","靠近画面左侧，留一点空白会更舒服。","在镜头往右移时慢慢出现，速度可以再放缓些。","需要保留原来的纹理，细节很重要。","适合做这一段的背景，字幕放在右上方。","先保持静止，等旁白说完再推进镜头。","被树影遮住了一些，想看看调整构图后的效果。","对比度偏高，可以稍微调整一下阴影。","是这一幕的重点，过渡时请保留完整轮廓。","适合加一层浅灰色的雾，远景会更柔和。","需要出现在片尾，用来呼应开头。"]
        let contents = NSMutableAttributedString()
        let style=NSMutableParagraphStyle()
        style.paragraphSpacing=17
        style.lineSpacing=6
        for i in 0..<53 {
            let a=subjects[(i*13)%subjects.count], b=remarks[(i/20+(i*7))%remarks.count]
            let line = String(format:"%03d",i+1)+"     "+a+b+"\n"
            let part=NSMutableAttributedString(string:line,attributes:[.font:NSFont.systemFont(ofSize:18),.foregroundColor:NSColor(calibratedWhite:0.18,alpha:1),.paragraphStyle:style])
            part.addAttributes([.foregroundColor:NSColor.systemTeal,.font:NSFont.monospacedDigitSystemFont(ofSize:16,weight:.semibold)],range:NSRange(location:0,length:3))
            contents.append(part)
        }
        note.textStorage?.setAttributedString(contents)
        note.layoutManager?.ensureLayout(for:note.textContainer!)
        note.setFrameSize(NSSize(width:bodyWidth,height:max(h,note.layoutManager!.usedRect(for:note.textContainer!).height+96)))
        scroll.documentView=note
        root.addSubview(scroll)
        note.setAccessibilityElement(false)
        note.delegate=self
        scroll.contentView.postsBoundsChangedNotifications=true
        NotificationCenter.default.addObserver(self,selector:#selector(scrolled),name:NSView.boundsDidChangeNotification,object:scroll.contentView)
        let closeControl=NSButton(title:"退出验收页",target:window,action:#selector(NSWindow.performClose(_:)))
        closeControl.frame=NSRect(x:18,y:16,width:132,height:36)
        pane.addSubview(closeControl)
        window.makeKeyAndOrderFront(nil)
        closeControl.keyEquivalent="\u{1b}"
        DispatchQueue.main.asyncAfter(deadline:.now()+120) { [weak self] in self?.window.performClose(nil) }
        window.makeFirstResponder(button)
        update("ready")
        logLine("window=\(window.frame) button=\(window.convertToScreen(button.convert(button.bounds,to:nil))) body=\(note.bounds)")
    }
    @objc func replay() {
        player.seek(to:.zero)
        if isPlaying { player.play() }
    }
    @objc func toggleVideo() {
        clicks += 1
        isPlaying.toggle()
        if isPlaying { player.play() } else { player.pause() }
        button.title = isPlaying ? "暂停视频" : "播放视频"
        update("click")
    }
    @objc func scrolled() {
        let y=Int(scroll.contentView.bounds.origin.y.rounded())
        if y != offset { offset=y; update("scroll") }
    }
    func textViewDidChangeSelection(_ notification: Notification) {
        let len=note.selectedRange().length
        if selected != len { selected=len; update("selection") }
    }
    func update(_ event:String) {
        status.stringValue="点击播放按钮   \(clicks) 次\n\n正文滚动距离   \(offset) 点\n\n选中文字          \(selected) 字"
        logLine("\(event) clicks=\(clicks) y=\(offset) selected=\(selected) playing=\(isPlaying) rate=\(player.rate) time=\(player.currentTime().seconds)")
    }
}
MainActor.assumeIsolated {
let application=NSApplication.shared
let controller=Practice()
application.setActivationPolicy(.regular)
application.delegate=controller
withExtendedLifetime(controller) { application.run() }
}
