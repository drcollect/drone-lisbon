// Opens a page in Safari's engine (WKWebView) in a window that stays out of the way.   swift tools/webkit.swift <url> [width height seconds]
import Cocoa
import WebKit
let a = CommandLine.arguments, W = a.count > 3 ? Double(a[2])! : 1200, H = a.count > 3 ? Double(a[3])! : 760, secs = a.count > 4 ? Double(a[4])! : 75
let app = NSApplication.shared; app.setActivationPolicy(.prohibited)
let c = WKWebViewConfiguration(); c.mediaTypesRequiringUserActionForPlayback = []
let v = WKWebView(frame: NSRect(x: 0, y: 0, width: W, height: H), configuration: c)
let s = NSSelectorFromString("_setWindowOcclusionDetectionEnabled:")
if v.responds(to: s) { typealias F = @convention(c) (AnyObject, Selector, Bool) -> Void; unsafeBitCast(v.method(for: s), to: F.self)(v, s, false) }
let w = NSWindow(contentRect: NSRect(x: -4000, y: 0, width: W, height: H), styleMask: [.borderless], backing: .buffered, defer: false)
w.contentView = v; w.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopWindow)) - 1); w.orderBack(nil); w.setFrameOrigin(NSPoint(x: -4000, y: 0))
v.load(URLRequest(url: URL(string: a[1])!))
DispatchQueue.main.asyncAfter(deadline: .now() + secs) { exit(0) }
app.run()
