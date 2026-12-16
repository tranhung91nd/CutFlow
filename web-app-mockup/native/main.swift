#!/usr/bin/swift
import AppKit
import WebKit
import UniformTypeIdentifiers

struct AdError: LocalizedError {
    let message: String
    var errorDescription: String? { message }
    init(_ message: String) { self.message = message }
}

struct ModelChoice {
    let provider: String
    let flags: [String]

    init(_ request: [String: Any]) throws {
        guard let name = request["provider"] as? String, ["codex", "claude", "gemini"].contains(name) else {
            throw AdError("Hãy chọn công cụ AI hợp lệ.")
        }
        if name == "gemini" {
            guard let model = request["model"] as? String, ["gemini-4-neon", "gemini-4-carbon"].contains(model),
                  let effort = request["effort"] as? String,
                  ["low", "medium", "high"].contains(effort) || (model == "gemini-4-neon" && effort == "xhigh") else {
                throw AdError("Hãy kiểm tra mô hình và mức suy luận Gemini.")
            }
            provider = "agy"
            flags = ["--model", model + "-" + effort]
            return
        }
        provider = name
        if request["model"] == nil && request["effort"] == nil {
            flags = []
            return
        }
        let models = name == "claude" ? ["claude-opus-5-5", "claude-sonnet-5-5"] : ["gpt-6.3-astra", "gpt-6.2-sol"]
        guard let model = request["model"] as? String, models.contains(model) else {
            throw AdError("Mô hình không phù hợp với công cụ đã chọn.")
        }
        guard let effort = request["effort"] as? String,
              ["low", "medium", "high", "xhigh", "max"].contains(effort) || (name == "codex" && effort == "ultra") else {
            throw AdError("Mức suy luận không phù hợp với mô hình đã chọn.")
        }
        flags = ["--model", model] + (name == "claude" ? ["--effort", effort] : ["-c", "model_reasoning_effort=\"\(effort)\""])
    }
}

func writeAd(_ choice: ModelChoice, prompt: String) throws -> String {
    guard !prompt.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
        throw AdError("Hãy nhập thông tin quảng cáo.")
    }
    guard prompt.count <= 30000 else { throw AdError("Hãy rút gọn yêu cầu xuống tối đa 30.000 ký tự.") }
    let process = Process()
    var input = Data(prompt.utf8)
    if choice.provider == "agy" {
        process.arguments = choice.flags + ["--input-format", "stream-json", "--output-format", "stream-json",
            "--disable-slash-commands", "--settings", #"{"permissions":{"deny":["*"]}}"#]
        input = try JSONSerialization.data(withJSONObject: ["event": "user", "message": ["content": prompt]])
        input.append(10)
    } else if choice.provider == "claude" {
        process.arguments = choice.flags + ["-p", "--safe-mode", "--tools", "", "--disable-slash-commands", "--strict-mcp-config",
                             "--no-session-persistence", "--output-format", "text", "--system-prompt",
                             "Chỉ trả về lời quảng cáo tiếng Việt để đọc thành tiếng, không tiêu đề hoặc chỉ dẫn dựng. Không tự thêm dữ kiện, giá hoặc ưu đãi."]
    } else {
        let flags = choice.flags.isEmpty ? ["-c", "model_reasoning_effort=\"low\""] : choice.flags
        process.arguments = ["--no-daemon", "exec", "--ignore-user-config", "--ephemeral", "--skip-git-repo-check",
                             "--sandbox", "read-only", "--disable", "shell_tool", "--disable", "unified_exec",
                             "--disable", "apps", "--disable", "plugins", "--disable", "multi_agent",
                             "--disable", "shell_snapshot", "-c", "web_search=\"disabled\""] + flags + ["--color", "never", "-"]
    }
    let fm = FileManager.default
    var env = ProcessInfo.processInfo.environment
    let paths = [fm.homeDirectoryForCurrentUser.path + "/.local/bin", "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/Applications/Gemini.app/Contents/Helpers"] + (ProcessInfo.processInfo.environment["PATH"] ?? "").split(separator: ":").map(String.init)
    env["PATH"] = paths.joined(separator: ":")
    guard let path = paths.map({ $0 + "/" + choice.provider }).first(where: fm.isExecutableFile(atPath:)) else {
        throw AdError("Chưa tìm thấy công cụ AI đã chọn trên máy.")
    }
    let directory = fm.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
    try fm.createDirectory(at: directory, withIntermediateDirectories: false, attributes: [.posixPermissions: 0o700])
    defer { try? fm.removeItem(at: directory) }
    env["PWD"] = directory.path
    process.environment = env
    process.currentDirectoryURL = directory
    process.executableURL = URL(fileURLWithPath: path)

    // Unlinked files avoid pipe deadlocks and leave no prompt or response on disk after close.
    func stream(_ name: String, data: Data = Data()) throws -> FileHandle {
        let url = directory.appendingPathComponent(name)
        try data.write(to: url)
        let handle = try FileHandle(forUpdating: url)
        try fm.removeItem(at: url)
        return handle
    }
    let output = try stream("output")
    process.standardInput = try stream("input", data: input)
    process.standardOutput = output
    process.standardError = FileHandle.nullDevice
    let finished = DispatchSemaphore(value: 0)
    process.terminationHandler = { _ in finished.signal() }
    do { try process.run() }
    catch { throw AdError("Không thể khởi động công cụ AI đã chọn.") }
    if finished.wait(timeout: .now() + 120) == .timedOut {
        if process.isRunning { process.terminate() }
        if finished.wait(timeout: .now() + 2) == .timedOut && process.isRunning { kill(process.processIdentifier, SIGKILL) }
        throw AdError("AI chưa phản hồi sau 2 phút. Hãy thử lại.")
    }
    try output.seek(toOffset: 0)
    var text = String(decoding: try output.readToEnd() ?? Data(), as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
    if choice.provider == "agy" {
        guard let line = text.split(separator: "\n").last,
              let event = try? JSONSerialization.jsonObject(with: Data(line.utf8)) as? [String: Any],
              let result = event["result"] as? [String: Any], result["status"] as? String == "SUCCESS",
              let response = result["response"] as? String else {
            throw AdError("Gemini chưa viết được lời thoại. Kiểm tra đăng nhập và kết nối mạng.")
        }
        text = response.trimmingCharacters(in: .whitespacesAndNewlines)
    }
    guard process.terminationStatus == 0, !text.isEmpty else {
        throw AdError("AI chưa viết được lời thoại. Hãy kiểm tra đăng nhập và kết nối mạng.")
    }
    return text
}

#if !WEB_BRIDGE
final class EditorWeb: WKWebView {
    var selected: [String: URL] = [:]
    override func performDragOperation(_ sender: NSDraggingInfo) -> Bool {
        if let urls = sender.draggingPasteboard.readObjects(forClasses: [NSURL.self]) as? [URL] {
            for url in urls where url.isFileURL { selected[url.lastPathComponent] = url }
        }
        return super.performDragOperation(sender)
    }
}
#endif

@MainActor
final class CutFlow: NSObject {
    let appDir = URL(fileURLWithPath: FileManager.default.currentDirectoryPath, isDirectory: true)
    lazy var workspace = appDir.deletingLastPathComponent()
    lazy var page = appDir.appendingPathComponent("chon-mau.html")
    lazy var library = CutLibrary(workspace: workspace)
    lazy var renderer = CutRender(web: web)
    var console: CutConsole?
    var project: URL?
    var lastEdit = Data()
    #if WEB_BRIDGE
    let web = EditorWeb()
    #else
    var web: EditorWeb!
    var window: NSWindow!
    #endif
}

#if !WEB_BRIDGE
extension CutFlow: NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
    func applicationDidFinishLaunching(_ notification: Notification) {
        let menu = NSMenu()
        let app = NSMenu()
        let edit = NSMenu(title: "Chỉnh sửa")
        menu.addItem(withTitle: "CutFlow", action: nil, keyEquivalent: "").submenu = app
        app.addItem(withTitle: "Thoát CutFlow", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        menu.addItem(withTitle: "Chỉnh sửa", action: nil, keyEquivalent: "").submenu = edit
        for (title, command, key) in [("Hoàn tác", "undo:", "z"), ("Cắt", "cut:", "x"), ("Sao chép", "copy:", "c"), ("Dán", "paste:", "v"), ("Chọn tất cả", "selectAll:", "a")] {
            edit.addItem(withTitle: title, action: NSSelectorFromString(command), keyEquivalent: key)
        }
        NSApp.mainMenu = menu

        let config = WKWebViewConfiguration()
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "writeAd")
        config.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: "studio")
        config.preferences.isElementFullscreenEnabled = true
        web = EditorWeb(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1510, height: 890),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "CutFlow"
        if let visible = NSScreen.main?.visibleFrame {
            window.setFrame(window.frame.intersection(NSRect(origin: .zero, size: visible.size)), display: false)
        }
        window.contentView = web
        window.isReleasedWhenClosed = false
        window.center()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate()
        web.loadFileURL(page, allowingReadAccessTo: workspace)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                 decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
        decisionHandler(navigationAction.request.url == page ? .allow : .cancel)
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping @MainActor ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowedContentTypes = [.movie, .video, .audio]
        panel.beginSheetModal(for: window) { response in
            if response == .OK, let file = panel.url {
                self.web.selected[file.lastPathComponent] = file
                completionHandler([file])
            } else { completionHandler(nil) }
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage,
                               replyHandler: @escaping @MainActor (Any?, String?) -> Void) {
        guard message.frameInfo.isMainFrame, message.webView?.url == page else {
            return replyHandler(nil, "Trang không hợp lệ.")
        }
        if message.name == "studio", let data = message.body as? [String: Any] {
            Task {
                do { replyHandler(try await studio(data), nil) }
                catch { replyHandler(nil, error.localizedDescription) }
            }
            return
        }
        guard let request = message.body as? [String: String], let prompt = request["prompt"] else {
            return replyHandler(nil, "Yêu cầu viết lời không hợp lệ.")
        }
        Task {
            do {
                let choice = try ModelChoice(request)
                let text = try await Task.detached { try writeAd(choice, prompt: prompt) }.value
                replyHandler(text, nil)
            } catch {
                replyHandler(nil, (error as? AdError)?.message ?? "Không thể chạy công cụ AI. Hãy kiểm tra cài đặt trên máy.")
            }
        }
    }
}
#endif

let arguments = CommandLine.arguments
if arguments.count > 1 && arguments[1] == "--write-ad" {
    do {
        guard arguments.count == 3 || arguments.count == 5 else { throw AdError("Thiếu thông tin mô hình hoặc mức suy luận.") }
        var request = ["provider": arguments[2]]
        if arguments.count == 5 {
            request["model"] = arguments[3]
            request["effort"] = arguments[4]
        }
        let choice = try ModelChoice(request)
        let prompt = String(decoding: FileHandle.standardInput.readDataToEndOfFile(), as: UTF8.self)
        print(try writeAd(choice, prompt: prompt))
    } catch {
        fputs(error.localizedDescription + "\n", stderr)
        exit(1)
    }
} else {
    #if WEB_BRIDGE
    MainActor.assumeIsolated { CutFlow().runBridge() }
    #else
    MainActor.assumeIsolated {
        let application = NSApplication.shared
        let cutFlow = CutFlow()
        application.setActivationPolicy(.regular)
        application.delegate = cutFlow
        withExtendedLifetime(cutFlow) { application.run() }
    }
    #endif
}
