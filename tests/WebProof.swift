import AppKit
import WebKit

// A normal native WebKit window. Only load the actual public tutorial over
// HTTPS. No local HTML, injected styles, input generation or event suppression.
@MainActor
final class WebProof: NSObject, NSApplicationDelegate, WKNavigationDelegate {
    let url = URL(string:"https://docs.python.org/zh-cn/3/tutorial/introduction.html")!
    var window: NSWindow!
    var view: WKWebView!
    let stats = NSTextField(labelWithString:"正在打开 Python 官网")
    var poll: Timer?
    var received=0, pressed=0, addressed=0
    func applicationShouldTerminateAfterLastWindowClosed(_ app:NSApplication) -> Bool { true }
    func applicationDidFinishLaunching(_ note:Notification) {
        let display = NSScreen.main!
        let safe = display.visibleFrame
        let size = NSSize(width:min(928,safe.width*0.76),height:min(748,safe.height*0.83))
        let bounds = NSRect(origin:NSPoint(x:floor(safe.midX-size.width/2),y:floor(safe.midY-size.height/2)),size:size)
        window=NSWindow(contentRect:bounds,styleMask:[.titled,.closable,.miniaturizable],backing:.buffered,defer:false)
        window.title = url.absoluteString
        window.level = .normal
        window.collectionBehavior = [.managed]
        window.setFrame(bounds,display:true)
        window.isReleasedWhenClosed=false
        window.appearance=NSAppearance(named:.aqua)
        let root=window.contentView!
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let w=min(846,root.bounds.width-24), h=min(604,root.bounds.height-108)
        let rect=NSRect(x:floor((root.bounds.width-w)/2),y:floor((root.bounds.height-h)/2),width:w,height:h)
        view=WKWebView(frame:rect,configuration:config)
        view.navigationDelegate=self
        root.addSubview(view)
        let frame=window.convertToScreen(rect)
        let desc="官网正文  x=\(Int(frame.minX)) y=\(Int(display.frame.maxY-frame.maxY))   \(Int(w)) × \(Int(h))"
        let label=NSTextField(labelWithString:desc)
        label.frame=NSRect(x:rect.minX,y:rect.maxY+8,width:w,height:26)
        root.addSubview(label)
        stats.frame=NSRect(x:rect.minX,y:rect.minY-42,width:w,height:34)
        stats.font = .monospacedSystemFont(ofSize:14,weight:.medium)
        root.addSubview(stats)
        let dismiss=NSButton(title:"退出测试  Esc",target:window,action:#selector(NSWindow.performClose(_:)))
        dismiss.keyEquivalent="\u{1b}"
        dismiss.frame=NSRect(x:rect.maxX-142,y:rect.maxY+7,width:142,height:34)
        root.addSubview(dismiss)
        window.makeKeyAndOrderFront(nil)
        DispatchQueue.main.asyncAfter(deadline:.now()+120) { [weak self] in self?.window.performClose(nil) }
        NSEvent.addLocalMonitorForEvents(matching:[.leftMouseDown,.scrollWheel]){ [weak self] event in
            if event.type == .scrollWheel { self?.received += 1 } else { self?.pressed += 1 }
            if event.window == self?.window { self?.addressed += 1 }
            return event
        }
        view.load(URLRequest(url:url))
    }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: any Error) {
        stats.stringValue=error.localizedDescription
    }
    func webView(_ webView: WKWebView, didFinish navigation:WKNavigation!) {
        guard webView.url?.host=="docs.python.org" else {return}
        let js="""
        (()=>{const obs=window.webProof={down:0,click:0,wheels:0,scrolls:0,sel:0,max:0};
          for(const [key,type] of Object.entries({down:'mousedown',click:'click',wheels:'wheel',scrolls:'scroll'})){
             document.addEventListener(type,()=>obs[key]++,{passive:true,capture:true});
          }
          document.addEventListener('selectionchange',()=>{const n=String(getSelection()).length;if(n){obs.sel++;obs.max=Math.max(n,obs.max)}},{passive:true});
          return document.title;})()
        """
        view.evaluateJavaScript(js){ [weak self] _,_ in self?.refresh() }
        poll=Timer.scheduledTimer(withTimeInterval:0.25,repeats:true) { [weak self] _ in
            Task { @MainActor in self?.refresh() }
        }
    }
    func refresh() {
        view.evaluateJavaScript("""
        (()=>{const o=window.webProof;const r=document.querySelector('section p')?.getBoundingClientRect();
        return '正文监测  down='+o.down+' click='+o.click+' wheels='+o.wheels+' scrolls='+o.scrolls+' Y='+scrollY+' selected='+String(getSelection()).length+' selections='+o.sel+' max='+o.max+' first='+Math.round(r?.y||0)})()
        """){[weak self] result,error in
            self?.stats.stringValue=(result as? String) ?? error?.localizedDescription ?? "未读到页面"
            if let self { self.stats.stringValue += " NS=\(self.pressed)/\(self.received)/\(self.addressed)" }
        }
    }
}
let app=NSApplication.shared
let delegate=WebProof()
app.delegate=delegate
app.setActivationPolicy(.regular)
app.run()
