#if WEB_BRIDGE
import Foundation
import PDFKit

@MainActor
final class EditorWeb {
    var selected: [String: URL] = [:]

    func send(_ response: [String: Any]) {
        guard var line = try? JSONSerialization.data(withJSONObject: response, options: .withoutEscapingSlashes) else { return }
        line.append(10)
        try? FileHandle.standardOutput.write(contentsOf: line)
    }

    func event(_ name: String, _ value: Any) {
        send(["event": name, "value": value])
    }

    func register(_ key: String) throws {
        let parts = key.components(separatedBy: ".")
        let allowed = ["mp4", "mov", "m4v", "webm", "avi", "mkv", "mp3", "m4a", "aac", "wav", "ogg", "flac", "aif", "aiff", "opus"]
        guard let path = ProcessInfo.processInfo.environment["CUTFLOW_UPLOADS"], path.hasPrefix("/"),
              parts.count == 2, parts[0].utf8.count == 36, UUID(uuidString: parts[0]) != nil,
              allowed.contains(parts[1].lowercased()) else { throw AdError("Tên tệp tải lên không hợp lệ.") }
        let root = URL(fileURLWithPath: path, isDirectory: true).resolvingSymlinksInPath()
        let file = root.appendingPathComponent(key)
        guard file.lastPathComponent == key, file.resolvingSymlinksInPath().path == file.path,
              let info = try? file.resourceValues(forKeys: [.isRegularFileKey, .isSymbolicLinkKey]),
              info.isRegularFile == true, info.isSymbolicLink == false else { throw AdError("Tệp tải lên không hợp lệ.") }
        selected[key] = file
    }
}

extension CutFlow {
    private func handle(_ line: String) async {
        guard let request = try? JSONSerialization.jsonObject(with: Data(line.utf8)) as? [String: Any],
              let id = request["id"] as? Int, let data = request["data"] as? [String: Any] else {
            web.send(["id": 0, "error": "Yêu cầu không hợp lệ."])
            return
        }
        do {
            let result: Any
            switch data["action"] as? String {
            case "register":
                try web.register(data["key"] as? String ?? "")
                result = true
            case "tourPDF":
                let encoded = data["content"] as? String ?? ""
                result = try await Task.detached {
                    guard let bytes = Data(base64Encoded: encoded), let pdf = PDFDocument(data: bytes), !pdf.isLocked else {
                        throw AdError("Không mở được PDF. Hãy kiểm tra tệp hoặc mật khẩu.")
                    }
                    var text = ""
                    for page in 0..<pdf.pageCount {
                        if text.count > 20000 { break }
                        if let line = pdf.page(at: page)?.string { text += line + "\n" }
                    }
                    guard !text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
                        throw AdError("Không tìm thấy văn bản trong PDF. Tệp có thể là bản quét.")
                    }
                    return String(text.prefix(20001))
                }.value
            case "writeAd":
                let choice = try ModelChoice(data)
                let prompt = data["prompt"] as? String ?? ""
                result = try await Task.detached { try writeAd(choice, prompt: prompt) }.value
            default:
                result = try await studio(data)
            }
            web.send(["id": id, "result": result])
        } catch {
            web.send(["id": id, "error": error.localizedDescription])
        }
    }

    func runBridge() -> Never {
        signal(SIGPIPE, SIG_IGN)
        DispatchQueue.global().async {
            let pending = DispatchGroup()
            while let line = readLine() {
                pending.enter()
                Task { @MainActor in
                    await self.handle(line)
                    pending.leave()
                }
            }
            _ = pending.wait(timeout: .now() + 3)
            DispatchQueue.main.async {
                let delay = self.renderer.active ? 2.2 : self.console?.active == true ? 1.2 : 0
                self.console?.stop()
                self.renderer.cancel()
                // Let the PTY and encoder finish their timed shutdown before the bridge exits.
                DispatchQueue.main.asyncAfter(deadline: .now() + delay) { exit(0) }
            }
        }
        dispatchMain()
    }
}
#endif
