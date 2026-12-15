import AppKit
import Carbon
import Foundation

// The helper has no windows and only registers the user's chosen chord.
// Never register a fallback key and never open the legacy URL handler.
let home = FileManager.default.homeDirectoryForCurrentUser
let dataRoot = home.appendingPathComponent("Library/Application Support/screen-annotation-preview")
let config = dataRoot.appendingPathComponent("settings.json")
let status = dataRoot.appendingPathComponent("shortcut/state.json")
// Existing user agents have no arguments and always pointed at the personal
// Applications folder. New agents pin exactly the copy selected at install.
let appURL: URL = {
    let personal = home.appendingPathComponent("Applications/屏幕批注.app")
    let args = CommandLine.arguments
    guard let i = args.firstIndex(of: "--app-path") else { return personal }
    guard i + 1 < args.count, args[i+1].hasPrefix("/") else { exit(64) }
    let chosen = URL(fileURLWithPath: args[i+1]).standardizedFileURL
    let allowed = [personal, URL(fileURLWithPath: "/Applications/屏幕批注.app")]
    guard allowed.contains(where: { $0.resolvingSymlinksInPath().path == chosen.path }) else { exit(64) }
    return chosen
}()
let expectedID = "local.inspiration.annotation.preview"
let signature: OSType = 0x53434E53
let fallback = "Control+KeyS"
let keys: [UInt32] = [0,11,8,2,14,3,5,4,34,38,40,37,46,45,31,35,12,15,1,17,32,9,13,7,16,6]
let digits: [UInt32] = [29,18,19,20,21,23,22,26,28,25]
let functions: [UInt32] = [122,120,99,118,96,97,98,100,101,109,103,111]
let bits: [String:Int] = ["Control": controlKey, "Alt": optionKey, "Shift": shiftKey, "Meta": cmdKey]
func descriptor(_ key:String) -> (UInt32,UInt32)? {
    var fields=key.split(separator:"+").map(String.init)
    guard fields.count>1 else{return nil}
    let code=fields.removeLast()
    var flags=0
    for f in fields {
        guard let bit=bits[f], (flags & bit)==0 else{return nil}
        flags |= bit
    }
    if code.count==4,code.hasPrefix("Key"),let c=code.last?.asciiValue,(65...90).contains(c) {
        return (keys[Int(c)-65],UInt32(flags))
    }
    if code.count==6,code.hasPrefix("Digit"),let n=Int(code.dropFirst(5)), digits.indices.contains(n) {
        return (digits[n],UInt32(flags))
    }
    if code.hasPrefix("F"),let n=Int(code.dropFirst()),(1...12).contains(n) {
        return (functions[n-1],UInt32(flags))
    }
    return nil
}

func requested() -> String {
    guard let data=try? Data(contentsOf:config),
          let json=try? JSONSerialization.jsonObject(with:data) as? [String:Any],
          let key=json["openKey"] as? String else {return fallback}
    return key
}

var ref:EventHotKeyRef?
var active="", attempted=""
var currentID:UInt32=0
var pending=false
var lastPress = -Double.infinity
func registerShortcut() {
    let key=requested()
    if attempted==key && key==active{return}
    attempted=key
    var err=OSStatus(paramErr)
    if key==active {err=noErr}
    else if let (code,flags)=descriptor(key) {
        var next:EventHotKeyRef?
        let id=currentID &+ 1
        err=RegisterEventHotKey(code,flags,EventHotKeyID(signature:signature,id:id),target,
                               OptionBits(kEventHotKeyExclusive),&next)
        if err==noErr, let next=next {
            if let ref=ref {UnregisterEventHotKey(ref)}
            ref=next;active=key;currentID=id
        }
    }
    let result:[String:Any]=["key":active,"requested":key,"pid":Int(getpid()),"error":Int(err),"appPath":appURL.path]
    do {try JSONSerialization.data(withJSONObject:result).write(to:status,options:.atomic)}
    catch {NSLog("无法写入屏幕批注快捷键状态，%@",error.localizedDescription)}
}

func openApp(check: Bool=false) {
    guard appURL.resolvingSymlinksInPath().path == appURL.path,
          let bundle=Bundle(url:appURL),bundle.bundleIdentifier==expectedID else {
        if check {exit(12)}
        NSLog("找不到屏幕批注");return
    }
    let options=NSWorkspace.OpenConfiguration()
    options.activates=false
    // Always deliver arguments, even when LaunchServices already has a
    // running instance. Electron forwards them to the owner of its lock.
    options.createsNewApplicationInstance=true
    options.arguments=check ? ["--check-shortcut","--background"] : ["--capture"]
    pending=true
    NSWorkspace.shared.openApplication(at:appURL,configuration:options){ _,error in
        pending=false
        if let error=error {NSLog("无法打开屏幕批注，%@",error.localizedDescription)}
        if check {exit(error == nil ? 0 : 13)}
    }
}

let handler:EventHandlerUPP = { _,event,_ in
    guard let event=event else{return OSStatus(eventNotHandledErr)}
    var hot=EventHotKeyID()
    guard GetEventParameter(event,EventParamName(kEventParamDirectObject),EventParamType(typeEventHotKeyID),
        nil,MemoryLayout<EventHotKeyID>.size,nil,&hot)==noErr,
        hot.signature==signature,hot.id==currentID else{return OSStatus(eventNotHandledErr)}
    if GetEventKind(event)==UInt32(kEventHotKeyReleased){lastPress = -Double.infinity;return noErr}
    let now=ProcessInfo.processInfo.systemUptime
    if !pending && now-lastPress>1.5 {openApp()}
    lastPress=now
    return noErr
}
if CommandLine.arguments.contains("--self-check") {
    precondition(descriptor(fallback)?.0==UInt32(kVK_ANSI_S))
    precondition(descriptor(fallback)?.1==UInt32(controlKey))
    precondition(descriptor("Control+KeyX")?.0==UInt32(kVK_ANSI_X))
    precondition(descriptor("KeyS")==nil && descriptor("Control+F13")==nil)
    print("PASS Control+S (ANSI S, Control only)");exit(0)
}
let application=NSApplication.shared
let target = GetApplicationEventTarget()
application.setActivationPolicy(.prohibited)
if CommandLine.arguments.contains("--check-launch") {
    openApp(check:true)
    DispatchQueue.main.asyncAfter(deadline:.now()+10){exit(14)}
    application.run();exit(0)
}
var spec=[kEventHotKeyPressed,kEventHotKeyReleased].map {
    EventTypeSpec(eventClass:OSType(kEventClassKeyboard),eventKind:UInt32($0))
}
guard InstallEventHandler(target,handler,spec.count,&spec,nil,nil)==noErr else{exit(2)}
registerShortcut()
let fd=open(dataRoot.path,O_EVTONLY)
var monitor:DispatchSourceFileSystemObject?
if fd>=0 {
    let s=DispatchSource.makeFileSystemObjectSource(fileDescriptor:fd,eventMask:.write,queue:.main)
    s.setEventHandler {if requested() != attempted {registerShortcut()}}
    s.setCancelHandler {close(fd)}
    s.resume();monitor=s
}
let retry=Timer.scheduledTimer(withTimeInterval:15,repeats:true){_ in registerShortcut()}
retry.tolerance=3
application.run()
