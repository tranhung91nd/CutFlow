import WebKit
import CryptoKit

private struct RenderError: LocalizedError {
    var errorDescription: String?
    init(_ message: String) { errorDescription = message }
}

private final class MediaGuard: NSObject, URLSessionTaskDelegate {
    static func isPublic(_ url: URL) -> Bool {
        guard let host = url.host, ["https", "http"].contains(url.scheme?.lowercased()),
              url.user == nil, url.password == nil, !host.contains("%") else { return false }
        var first: UnsafeMutablePointer<addrinfo>?
        guard getaddrinfo(host, nil, nil, &first) == 0, let first else { return false }
        defer { freeaddrinfo(first) }
        var current: UnsafeMutablePointer<addrinfo>? = first
        while let info = current?.pointee {
            let address = UnsafeRawPointer(info.ai_addr)!
            if info.ai_family == AF_INET {
                let ip = UInt32(bigEndian: address.load(as: sockaddr_in.self).sin_addr.s_addr)
                switch (ip >> 24, (ip >> 16) & 255) {
                case (0, _), (10, _), (127, _), (224..., _), (169, 254), (192, 168),
                     (172, 16...31), (100, 64...127), (198, 18...19): return false
                default: break
                }
            } else if info.ai_family == AF_INET6 {
                let ip = address.load(as: sockaddr_in6.self).sin6_addr
                guard ip.__u6_addr.__u6_addr8.0 >> 5 == 1 else { return false }
            } else { return false }
            current = info.ai_next
        }
        return true
    }

    func urlSession(_ session: URLSession, task: URLSessionTask, willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest) async -> URLRequest? {
        guard let url = request.url, Self.isPublic(url) else { return nil }
        return request
    }
}

@MainActor
final class CutRender {
    private weak var web: EditorWeb?
    private var job: Task<Void, Never>?
    private var process: Process?
    private var paused = false
    private var stage = ""
    private var progress = 0.0
    private var files = [String: String]()
    private let fm = FileManager.default
    private let inputs = ["-protocol_whitelist", "file", "-format_whitelist",
                          "mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,avi,mpeg,mpegts,mp3,wav,aac,flac,ogg,aiff"]
    var active: Bool { job != nil }

    init(web: EditorWeb) { self.web = web }

    func start(project: URL, source: String, music: String, options: [String: Any], manual: Bool) throws {
        guard !active else { throw RenderError("Đang dựng một bản khác. Hãy đợi hoặc dừng bản đó.") }
        guard !source.isEmpty else { throw RenderError("Hãy chọn video trước khi dựng.") }
        files.removeAll()
        job = Task {
            do {
                let output = try await render(project, source, music, options, manual: manual)
                files["path"] = output.path
                job = nil
                event("done", manual ? "Đã lưu bản nháp trong thư mục dự án." : "Đã lưu bản dựng vào kho video.", 1)
            } catch {
                job = nil
                if Task.isCancelled { event("cancelled", "Đã dừng dựng.") }
                else { event("error", error.localizedDescription) }
            }
        }
    }

    private var processTarget: pid_t? {
        guard let p = process, p.isRunning else { return nil }
        let pid = p.processIdentifier
        return getpgid(pid) == pid ? -pid : pid
    }

    func pause() throws {
        guard !paused, job?.isCancelled == false, let target = processTarget, kill(target, SIGSTOP) == 0 else {
            throw RenderError("Chỉ có thể tạm dừng khi công cụ xử lý video đang chạy.")
        }
        paused = true
        event("paused", "Đã tạm dừng dựng video.", progress)
    }

    func resume() throws {
        guard paused, job?.isCancelled == false, let target = processTarget, kill(target, SIGCONT) == 0 else {
            throw RenderError("Không có bản dựng đang tạm dừng để tiếp tục.")
        }
        paused = false
        event("running", stage, progress)
    }

    func cancel() {
        job?.cancel()
        guard let p = process, let target = processTarget else { return }
        kill(target, SIGTERM)
        if paused { kill(target, SIGCONT) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
            if p.isRunning { kill(target, SIGKILL) }
        }
    }

    private func event(_ state: String, _ message: String, _ progress: Double = 0) {
        if state == "running" {
            guard !paused else { return }
            stage = message
            self.progress = progress
        }
        var payload: [String: Any] = files
        payload["state"] = state
        payload["message"] = message
        payload["progress"] = min(1, max(0, progress))
        #if WEB_BRIDGE
        web?.event("render", payload)
        #else
        guard let data = try? JSONSerialization.data(withJSONObject: payload) else { return }
        web?.evaluateJavaScript("window.cutRenderEvent?.(\(String(decoding: data, as: UTF8.self)))")
        #endif
    }

    private func run(_ tool: String, _ args: [String], _ failure: String, duration: Double = 0, cwd: URL? = nil) async throws -> String {
        try Task.checkCancellation()
        let p = Process(), pipe = Pipe()
        let paths = [fm.homeDirectoryForCurrentUser.path + "/.local/bin", "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"] + (ProcessInfo.processInfo.environment["PATH"] ?? "").split(separator: ":").map(String.init)
        guard let path = paths.map({ $0 + "/" + tool }).first(where: fm.isExecutableFile(atPath:)) else {
            throw RenderError("Không tìm thấy \(tool) trên máy.")
        }
        var env = ProcessInfo.processInfo.environment
        env["PATH"] = paths.joined(separator: ":") + ":/bin"
        p.environment = env
        if let cwd { p.currentDirectoryURL = cwd }
        p.executableURL = URL(fileURLWithPath: path)
        p.arguments = args
        p.standardInput = FileHandle.nullDevice
        p.standardOutput = pipe
        p.standardError = FileHandle.nullDevice
        let exitCodes = AsyncStream<Int32> { continuation in
            p.terminationHandler = { child in
                continuation.yield(child.terminationStatus)
                continuation.finish()
            }
        }
        try p.run()
        process = p
        defer { process = nil; paused = false }
        var result = ""
        for try await line in pipe.fileHandleForReading.bytes.lines {
            if tool == "ffprobe" { result += line }
            if duration > 0, line.hasPrefix("out_time_us="), let us = Double(line.dropFirst(12)), !Task.isCancelled {
                event("running", "Đang dựng video…", min(0.99, us / 1_000_000 / duration))
            }
        }
        var completion = exitCodes.makeAsyncIterator()
        let code = await completion.next()
        try Task.checkCancellation()
        guard code == 0 else { throw RenderError(failure) }
        return result
    }

    private func input(_ value: String, _ kind: String, _ work: URL, _ media: URL) async throws -> (file: URL, cache: URL?) {
        let url = value.hasPrefix("/") ? URL(fileURLWithPath: value) : URL(string: value)
        guard let url else { throw RenderError("Đường dẫn không hợp lệ.") }
        if url.isFileURL {
            guard ["", "localhost"].contains(url.host ?? ""), fm.isReadableFile(atPath: url.path),
                  (try? url.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true else {
                throw RenderError("Không đọc được tệp \(url.lastPathComponent).")
            }
            return (url, nil)
        }
        let key = kind + "-" + SHA256.hash(data: Data(url.absoluteString.utf8)).prefix(8).map { String(format: "%02x", $0) }.joined()
        try fm.createDirectory(at: media, withIntermediateDirectories: true)
        if let cached = try fm.contentsOfDirectory(at: media, includingPropertiesForKeys: nil).first(where: { $0.deletingPathExtension().lastPathComponent == key }) {
            return (cached, nil)
        }
        let label = kind == "music" ? "nhạc nền" : "video"
        event("running", "Đang tải \(label)…")
        guard await Task.detached(operation: { MediaGuard.isPublic(url) }).value else {
            throw RenderError("Cần link HTTP hoặc HTTPS công khai, truy cập được cho \(label).")
        }
        try Task.checkCancellation()
        let host = url.host!.lowercased()
        let social = ["tiktok.com", "youtube.com", "youtu.be", "soundcloud.com", "facebook.com", "fb.watch", "instagram.com", "vimeo.com"]
        let local: URL
        let failure = "Không tải được \(label). Hãy kiểm tra link công khai hoặc dùng tệp trên máy."
        if social.contains(where: { host == $0 || host.hasSuffix("." + $0) }) {
            let format = kind == "music" ? "bestaudio/best" : "best[ext=mp4]/best/bestvideo"
            _ = try await run("yt-dlp", ["--ignore-config", "--no-plugin-dirs", "--no-playlist", "--no-progress", "--quiet",
                                       "--socket-timeout", "20", "--retries", "1", "--fixup", "never", "-f", format,
                                       "-o", work.appendingPathComponent(kind + ".%(ext)s").path, "--", url.absoluteString], failure)
            guard let file = try fm.contentsOfDirectory(at: work, includingPropertiesForKeys: nil).first(where: { $0.deletingPathExtension().lastPathComponent == kind }) else { throw RenderError(failure) }
            local = file
        } else {
            let (file, response) = try await URLSession.shared.download(for: URLRequest(url: url), delegate: MediaGuard())
            guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else { throw RenderError(failure) }
            let ext = url.pathExtension.lowercased()
            local = work.appendingPathComponent(kind + "." + (["mp4","mov","m4a","mp3","wav","webm","aac","mkv","ogg","flac"].contains(ext) ? ext : "media"))
            try fm.moveItem(at: file, to: local)
        }
        return (local, media.appendingPathComponent(key + "." + local.pathExtension))
    }

    private func keptRanges(_ cuts: [[String: Any]], within trim: Range<Double>, work: URL) async throws -> [Range<Double>] {
        var ranges = [Range<Double>]()
        func keep(_ start: Double, _ end: Double) {
            let a = max(start, trim.lowerBound), b = min(end, trim.upperBound)
            guard b > a else { return }
            if let last = ranges.last, a <= last.upperBound {
                ranges[ranges.count - 1] = last.lowerBound..<max(last.upperBound, b)
            } else { ranges.append(a..<b) }
        }
        if cuts.isEmpty {
            event("running", "Đang tìm khoảng lặng…")
            let args = ["-nostdin", "-loglevel", "error", "-ss", String(trim.lowerBound), "-t", String(trim.upperBound - trim.lowerBound)] + inputs
            _ = try await run("ffmpeg", args + ["-i", files["source"]!, "-vn", "-af",
                "silencedetect=n=-36dB:d=0.45,ametadata=mode=print:file=silence.txt", "-f", "null", "-"],
                "Không phân tích được khoảng lặng.", cwd: work)
            let log = try String(contentsOf: work.appendingPathComponent("silence.txt"), encoding: .utf8)
            var from: Double? = trim.lowerBound
            for line in log.split(separator: "\n") {
                let parts = line.split(separator: "=")
                guard parts.count == 2, let time = Double(parts[1]) else { continue }
                let t = trim.lowerBound + time
                if parts[0] == "lavfi.silence_start" {
                    if let from, t > from { keep(from, t + 0.10) }
                    from = nil
                } else if parts[0] == "lavfi.silence_end" { from = t - 0.10 }
            }
            if let from { keep(from, trim.upperBound) }
        } else {
            for cut in cuts.sorted(by: { ($0["start"] as? Double ?? 0) < ($1["start"] as? Double ?? 0) }) {
                if let a = cut["start"] as? Double, let b = cut["end"] as? Double { keep(a, b) }
            }
        }
        guard !ranges.isEmpty else { throw RenderError("Không còn đoạn nói trong khoảng cắt. Hãy đổi mốc hoặc tắt cắt khoảng lặng.") }
        return ranges
    }

    private func captions(_ segments: [[String: Any]], ranges: [Range<Double>], work: URL) throws -> String {
        func milliseconds(_ t: Double) -> Int {
            let kept = ranges.reduce(0.0) { $0 + max(0, min(t, $1.upperBound) - $1.lowerBound) }
            return Int((kept * 1000).rounded())
        }
        func stamp(_ ms: Int) -> String {
            String(format: "%02d:%02d:%02d,%03d", ms / 3600000, ms / 60000 % 60, ms / 1000 % 60, ms % 1000)
        }
        var lines = [String]()
        for segment in segments {
            guard let a = segment["start"] as? Double, let b = segment["end"] as? Double,
                  let raw = segment["text"] as? String else { continue }
            let start = milliseconds(a), end = milliseconds(b)
            let text = raw.split(whereSeparator: \.isWhitespace).joined(separator: " ")
                .replacingOccurrences(of: "<", with: "&lt;").replacingOccurrences(of: "{", with: "｛")
                .replacingOccurrences(of: "\\", with: "＼")
            guard start < end, !text.isEmpty else { continue }
            lines.append("\(lines.count + 1)\n\(stamp(start)) --> \(stamp(end))\n\(text)\n")
        }
        guard !lines.isEmpty else { return "" }
        try lines.joined(separator: "\n").write(to: work.appendingPathComponent("captions.srt"), atomically: true, encoding: .utf8)
        return ",subtitles=captions.srt:force_style='FontName=Arial,FontSize=11,Bold=1,Outline=1,Shadow=0,MarginV=38,MarginL=25,MarginR=25'"
    }

    private func render(_ project: URL, _ source: String, _ music: String, _ options: [String: Any], manual: Bool) async throws -> URL {
        let media = project.appendingPathComponent("media")
        let output = project.appendingPathComponent(manual ? "drafts" : "renders")
        let work = project.appendingPathComponent(".render-" + UUID().uuidString)
        try fm.createDirectory(at: work, withIntermediateDirectories: true)
        defer { try? fm.removeItem(at: work) }
        func number(_ key: String, _ fallback: Double) -> Double {
            (options[key] as? NSNumber)?.doubleValue ?? Double(options[key] as? String ?? "") ?? fallback
        }
        let start = number("start", 0), end = number("end", 0)
        let original = number("sourceVolume", 1), volume = number("musicVolume", 0.2)
        guard start >= 0, end == 0 || end > start, (0...1).contains(volume), (0...1).contains(original) else {
            throw RenderError("Kiểm tra lại mốc đầu, mốc cuối và âm lượng.")
        }
        event("running", "Đang đọc video…")
        var duration = 0.0, hasSound = false
        for (kind, value) in [("video", source), ("music", music)] where !value.isEmpty {
            let (file, cache) = try await input(value, kind, work, media)
            let failure = kind == "video" ? "Nguồn không có video đọc được." : "Nguồn nhạc không có âm thanh đọc được."
            let info = try await run("ffprobe", ["-v", "error"] + inputs + ["-show_entries", "stream=codec_type,duration:format=duration", "-of", "json", file.path], failure)
            guard let json = try JSONSerialization.jsonObject(with: Data(info.utf8)) as? [String: Any],
                  let streams = json["streams"] as? [[String: Any]],
                  let stream = streams.first(where: { $0["codec_type"] as? String == (kind == "video" ? "video" : "audio") }) else { throw RenderError(failure) }
            if kind == "video" {
                duration = Double(stream["duration"] as? String ?? "") ?? Double((json["format"] as? [String: Any])?["duration"] as? String ?? "") ?? 0
                hasSound = streams.contains { $0["codec_type"] as? String == "audio" }
            }
            if let cache { try fm.moveItem(at: file, to: cache) }
            files[kind == "video" ? "source" : "music"] = (cache ?? file).path
        }
        var length = (end > 0 ? min(duration, end) : duration) - start
        guard length > 0 else { throw RenderError("Điểm bắt đầu phải nằm trong video.") }
        let short = number("quality", 720) == 1080 ? 1080 : 720
        let long = short * 16 / 9
        let (w, h) = options["wide"] as? Bool == true ? (long, short) : (short, long)
        let fit = options["fit"] as? Bool == true
        let mode = fit ? "decrease" : "increase"
        let frame = fit ? "pad=\(w):\(h):(ow-iw)/2:(oh-ih)/2" : "crop=\(w):\(h)"
        var vf = "scale=\(w):\(h):force_original_aspect_ratio=\(mode):force_divisible_by=2,\(frame),setsar=1"
        var args = ["-nostdin", "-n", "-loglevel", "error", "-progress", "pipe:1", "-nostats"]
        var ranges = [start..<(start + length)]
        var filters = ""
        if !manual, let speech = options["speech"] as? [String: Any] {
            let cuts = speech["cuts"] as? [[String: Any]] ?? []
            if speech["trimSilence"] as? Bool == true, hasSound || !cuts.isEmpty {
                ranges = try await keptRanges(cuts, within: ranges[0], work: work)
                length = ranges.reduce(0.0) { $0 + $1.upperBound - $1.lowerBound }
            }
            if speech["subtitles"] as? Bool == true, let segments = speech["segments"] as? [[String: Any]] {
                vf += try captions(segments, ranges: ranges, work: work)
            }
            if speech["denoise"] as? Bool == true { filters += "afftdn=nr=10:nf=-40:tn=1," }
            if speech["normalize"] as? Bool == true { filters += "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000," }
        }
        if ranges.count == 1 {
            args += ["-ss", String(ranges[0].lowerBound)] + inputs + ["-i", files["source"]!]
        } else {
            // One edit list for both tracks. Discard decoder preroll before adding subtitles or music.
            try fm.createSymbolicLink(atPath: work.appendingPathComponent("source").path, withDestinationPath: files["source"]!)
            let list = ranges.map { "file source\ninpoint \($0.lowerBound)\noutpoint \($0.upperBound)\n" }.joined()
            try ("ffconcat version 1.0\n" + list).write(to: work.appendingPathComponent("cuts.ffconcat"), atomically: true, encoding: .utf8)
            args += ["-copyts", "-segment_time_metadata", "1", "-protocol_whitelist", "file", "-safe", "1", "-i", "cuts.ffconcat"]
            vf = "select=concatdec_select," + vf
            filters = "aselect=concatdec_select," + filters
        }
        var audio = ""
        if hasSound && original > 0 { audio = "[0:a:0]\(filters)volume=\(original)" }
        if let soundtrack = files["music"], volume > 0 {
            args += ["-stream_loop", "-1"] + inputs + ["-i", soundtrack]
            let bed = "[1:a:0]volume=\(volume)"
            audio = audio.isEmpty ? bed :
                "\(audio)[a0];\(bed)[a1];[a0][a1]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.96:level=false:latency=1"
        }
        args += ["-map", "0:v:0", "-vf", vf]
        if !audio.isEmpty {
            args += ["-filter_complex", audio + "[mix]", "-map", "[mix]", "-c:a", "aac", "-b:a", "192k"]
        }
        let temp = work.appendingPathComponent("draft.mp4")
        args += ["-t", String(length), "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-movflags", "+faststart", temp.path]
        event("running", "Đang dựng video…")
        _ = try await run("ffmpeg", args, "Không dựng được video. Hãy kiểm tra định dạng tệp và mốc cắt.", duration: length, cwd: work)
        try fm.createDirectory(at: output, withIntermediateDirectories: true)
        let stamp = DateFormatter()
        stamp.dateFormat = "yyyy-MM-dd HH.mm.ss"
        let prefix = manual ? "Bản nháp " : "Bản dựng "
        let target = output.appendingPathComponent(prefix + stamp.string(from: Date()) + " " + UUID().uuidString.prefix(6) + ".mp4")
        try fm.moveItem(at: temp, to: target)
        return target
    }
}
