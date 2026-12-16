import AppKit
import AVFoundation
import CryptoKit
import Darwin
import ImageIO
import UniformTypeIdentifiers

@MainActor
final class CutLibrary {
    private struct Video {
        let url: URL
        let project: String
        let modified: Double
        let bytes: Int
    }

    private let workspace: URL
    private var extraProjects: URL?
    private var videos: [String: Video] = [:]
    private var clips: [String: Video] = [:]
    private var previews: [String: [String: Any]] = [:]

    init(workspace: URL) {
        self.workspace = workspace.standardizedFileURL.resolvingSymlinksInPath()
    }

    func setProjectsRoot(_ url: URL) {
        let path = url.deletingLastPathComponent().resolvingSymlinksInPath().appendingPathComponent(url.lastPathComponent)
        extraProjects = path.path == workspace.appendingPathComponent("CutFlow Projects").path ? nil : path
    }

    func list() async -> [[String: Any]] {
        let root = workspace, extra = extraProjects
        let found = await Task.detached { Self.scan(root, extra) }.value
        return refresh(found, sources: false)
    }

    func sources() async -> [[String: Any]] {
        let root = workspace, extra = extraProjects
        let found = await Task.detached { Self.scanSources(root, extra) }.value
        return refresh(found, sources: true)
    }

    private func refresh(_ found: [String: Video], sources: Bool) -> [[String: Any]] {
        let old = sources ? clips : videos
        for (id, item) in old where found[id]?.modified != item.modified || found[id]?.bytes != item.bytes {
            previews.removeValue(forKey: id)
        }
        if sources { clips = found } else { videos = found }
        let sorted = found.sorted {
            $0.value.modified == $1.value.modified ? $0.key < $1.key : $0.value.modified > $1.value.modified
        }
        return sorted.prefix(sources ? sorted.count : 5).map { id, video in
            ["id": id, "name": video.url.lastPathComponent, "project": video.project,
             "modified": video.modified, "bytes": video.bytes]
        }
    }

    func url(for id: String) -> URL? {
        guard let url = (videos[id] ?? clips[id])?.url, url.resolvingSymlinksInPath().path == url.path,
              FileManager.default.fileExists(atPath: url.path) else { return nil }
        return url
    }

    func reveal(_ id: String) {
        guard let url = url(for: id) else { return }
        NSWorkspace.shared.activateFileViewerSelecting([url])
    }

    func preview(_ id: String) async -> [String: Any] {
        if let cached = previews[id] { return cached }
        guard let url = url(for: id), let item = videos[id] ?? clips[id] else { return [:] }
        let asset = AVURLAsset(url: url)
        guard let seconds = try? await asset.load(.duration).seconds, seconds.isFinite, seconds > 0 else { return [:] }
        var result: [String: Any] = ["duration": seconds]
        let generator = AVAssetImageGenerator(asset: asset)
        generator.appliesPreferredTrackTransform = true
        generator.maximumSize = CGSize(width: 400, height: 400)
        let time = CMTime(seconds: min(2, seconds / 4), preferredTimescale: 600)
        let buffer = NSMutableData()
        if let image = try? await generator.image(at: time).image,
           let encoder = CGImageDestinationCreateWithData(buffer, UTType.jpeg.identifier as CFString, 1, nil) {
            CGImageDestinationAddImage(encoder, image, [kCGImageDestinationLossyCompressionQuality: 0.68] as CFDictionary)
            if CGImageDestinationFinalize(encoder) {
                result["poster"] = "data:image/jpeg;base64," + buffer.base64EncodedString(options: [])
            }
        }
        if (videos[id] ?? clips[id])?.modified == item.modified { previews[id] = result }
        return result
    }

    private nonisolated static func scan(_ root: URL, _ extra: URL?) -> [String: Video] {
        let fm = FileManager.default
        let outputFolders: Set<String> = ["out", "output", "outputs", "exports", "export", "renders", "render", "final"]
        let ignore: Set<String> = ["assets", "media", "source", "sources", "input", "inputs", "raw", "stock",
                                   "footage", "work", "tmp", "temp", "cache", "node_modules", "tools", "vendor",
                                   "audio", "music", "voice", "models", "public", "reference", "references",
                                   "analysis", "clips", "segments", "broll", "archive-pending", "venv"]
        let skip = try! NSRegularExpression(pattern: #"^(?:source|input|reference|opening|clip|base|overlays?|cover-segment|sample|joined|qc|patch|fix|picture|proxy|fast-review|tmp|temp|raw|stock)(?:[-_. ]|$)|(?:[._-](?:partial|tmp|part))$"#)
        var found: [String: Video] = [:]
        var roots = (try? fm.contentsOfDirectory(at: root, includingPropertiesForKeys: nil)) ?? []
        if let extra { roots.append(extra) }
        for base in roots {
            let directory = base.lastPathComponent
            let external = base.path == extra?.path
            let job = directory.hasPrefix("job-")
            let native = directory == "CutFlow Projects" || external
            let allowed = external ? base : root.appendingPathComponent(directory)
            guard job || native || directory == "outputs",
                  base.resolvingSymlinksInPath().path == allowed.path,
                  let files = fm.enumerator(at: base, includingPropertiesForKeys: [.isDirectoryKey, .isSymbolicLinkKey],
                                            options: [.skipsHiddenFiles, .skipsPackageDescendants]) else { continue }
            for case let url as URL in files {
                guard let type = try? url.resourceValues(forKeys: [.isDirectoryKey, .isSymbolicLinkKey]) else { continue }
                if type.isSymbolicLink == true { continue }
                if type.isDirectory == true {
                    let folder = url.lastPathComponent.lowercased()
                    if (external && files.level == 2 && folder != "renders") || ignore.contains(folder) || folder.hasSuffix("-clips") {
                        files.skipDescendants()
                    }
                    continue
                }
                guard ["mp4", "m4v", "mov", "webm"].contains(url.pathExtension.lowercased()) else { continue }
                let name = url.deletingPathExtension().lastPathComponent.lowercased()
                let folders = url.deletingLastPathComponent().pathComponents.suffix(files.level - 1)
                let export = folders.contains { outputFolders.contains($0.lowercased()) }
                if skip.firstMatch(in: name, range: NSRange(name.startIndex..., in: name)) != nil { continue }
                if native {
                    guard !folders.isEmpty && (folders.count == 1 || export) else { continue }
                    if external && folders.count < 2 { continue }
                } else if job && !export {
                    guard name.range(of: #"^(final|render|export|tvc[-_])|[-_]v[0-9]+"#, options: .regularExpression) != nil else { continue }
                } else if !job && !export {
                    if name.range(of: #"^[0-9]+(?:$|-)"#, options: .regularExpression) != nil { continue }
                    if folders.first?.hasPrefix("tiktok-") == true && !name.contains("-v") { continue }
                }
                let project = job ? String(directory.dropFirst(4)) : (native ? folders.first : folders.last) ?? "Video đã xuất"
                let label = native ? project.replacingOccurrences(of: #" - [A-F0-9]{8}$"#, with: "", options: .regularExpression)
                    : (folders.isEmpty && !job ? project : project.replacingOccurrences(of: "-", with: " ").capitalized)
                index(url, under: allowed, label: label, in: &found)
            }
        }
        return found
    }

    private nonisolated static func index(_ url: URL, under base: URL, label: String, in items: inout [String: Video]) {
        guard let data = try? url.resourceValues(forKeys: [.fileSizeKey, .contentModificationDateKey, .isRegularFileKey]),
              data.isRegularFile == true, let bytes = data.fileSize, bytes > 0,
              let date = data.contentModificationDate else { return }
        let path = url.resolvingSymlinksInPath()
        guard path.path.hasPrefix(base.path + "/") else { return }
        let id = SHA256.hash(data: Data(path.path.utf8)).prefix(16).map { String(format: "%02x", $0) }.joined()
        items[id] = Video(url: path, project: label, modified: date.timeIntervalSince1970, bytes: bytes)
    }

    private nonisolated static let sourceFormats: Set<String> = ["mp4", "mov", "m4v", "webm", "mkv", "avi"]

    private nonisolated static func scanSources(_ root: URL, _ extra: URL?) -> [String: Video] {
        let fm = FileManager.default
        let places = [
            "tulip-cruise":"Hạ Long", "tulip-v2":"Hạ Long", "tulip-v3":"Hạ Long", "ha-long":"Hạ Long",
            "halong":"Hạ Long", "hl":"Hạ Long", "orig_hl":"Hạ Long", "hlcruise":"Hạ Long",
            "ha-giang-loop":"Hà Giang", "hagiang":"Hà Giang", "hg":"Hà Giang", "nhoque":"Hà Giang",
            "jetski-phuquoc":"Phú Quốc", "phuquoc":"Phú Quốc", "dhawa-ho-tram":"Hồ Tràm", "hotram":"Hồ Tràm",
            "ninhbinh-day":"Ninh Bình", "ninhbinh":"Ninh Bình", "hanoi-airport-taxi":"Hà Nội", "hanoi":"Hà Nội",
            "tsn-airport-transfer":"TP. Hồ Chí Minh", "sapa":"Sa Pa", "topas":"Sa Pa", "dalat":"Đà Lạt",
            "nhatrang":"Nha Trang", "vungtau":"Vũng Tàu", "hoian":"Hội An", "hue":"Huế"
        ]
        var found: [String: Video] = [:]
        func add(_ base: URL, fallback: String? = nil) {
            guard base.resolvingSymlinksInPath().path == base.path,
                  let entries = fm.enumerator(at: base, includingPropertiesForKeys: [.isDirectoryKey, .isSymbolicLinkKey],
                                             options: [.skipsHiddenFiles, .skipsPackageDescendants]) else { return }
            for case let url as URL in entries {
                guard let type = try? url.resourceValues(forKeys: [.isDirectoryKey, .isSymbolicLinkKey]),
                      type.isSymbolicLink != true else { continue }
                if type.isDirectory == true {
                    let dir = url.lastPathComponent.lowercased()
                    if fallback != nil && (dir.hasPrefix("proc_v") || ["ref","reference","temp","cache","tagtest","style"].contains(dir)) {
                        entries.skipDescendants()
                    }
                    continue
                }
                guard sourceFormats.contains(url.pathExtension.lowercased()) else { continue }
                let group: String
                if let fallback {
                    let key = url.lastPathComponent.lowercased().components(separatedBy: "-")[0]
                    group = places[key] ?? places[fallback] ?? fallback.replacingOccurrences(of: "-", with: " ").capitalized
                } else {
                    group = url.deletingLastPathComponent().pathComponents.suffix(entries.level - 1).first ?? "Chưa phân loại"
                }
                index(url, under: base, label: group, in: &found)
            }
        }
        add(root.appendingPathComponent("CutFlow Sources"))
        if let extra { add(extra.deletingLastPathComponent().appendingPathComponent("CutFlow Sources")) }
        let jobs = (try? fm.contentsOfDirectory(atPath: root.path)) ?? []
        for job in jobs where job.hasPrefix("job-") {
            for folder in ["source", "sources", "media", "footage", "raw", "clips", "broll", "work/cand"] {
                add(root.appendingPathComponent(job + "/" + folder), fallback: String(job.dropFirst(4)))
            }
        }
        var parents = [root.appendingPathComponent("outputs"), root.appendingPathComponent("CutFlow Projects")]
        if let extra { parents.append(extra) }
        for base in parents {
            guard base.resolvingSymlinksInPath().path == base.path else { continue }
            for name in (try? fm.contentsOfDirectory(atPath: base.path)) ?? [] where !name.hasPrefix(".") {
                for folder in ["sources", "raw-clips", "footage"] {
                    add(base.appendingPathComponent(name + "/" + folder), fallback: name)
                }
            }
        }
        return found
    }

    func importSource(_ url: URL, name: String, group: String) throws {
        func error(_ message: String) -> NSError {
            NSError(domain: "CutFlow.Sources", code: 1, userInfo: [NSLocalizedDescriptionKey: message])
        }
        let folder = group.trimmingCharacters(in: .whitespacesAndNewlines)
        let filename = name.trimmingCharacters(in: .whitespacesAndNewlines)
        let forbidden = CharacterSet(charactersIn: "/\\:").union(.controlCharacters)
        for part in [folder, filename] {
            guard !part.isEmpty, !part.hasPrefix("."), part.utf8.count <= 235, part.rangeOfCharacter(from: forbidden) == nil else {
                throw error("Tên nhóm hoặc tên video không hợp lệ.")
            }
        }
        let ext = url.pathExtension.lowercased()
        let suffix = (filename as NSString).pathExtension
        guard url.isFileURL, Self.sourceFormats.contains(ext), suffix.isEmpty || suffix.lowercased() == ext else {
            throw error("Định dạng video không hợp lệ.")
        }
        let input = open(url.path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK)
        guard input >= 0 else { throw error("Không mở được tệp đã tải lên.") }
        defer { close(input) }
        var data = stat()
        guard fstat(input, &data) == 0, (data.st_mode & S_IFMT) == S_IFREG, data.st_size > 0 else {
            throw error("Video trống hoặc không hợp lệ.")
        }

        // Anchor each step to an open directory so a replaced symlink cannot redirect the copy.
        let flags = O_RDONLY | O_DIRECTORY | O_NOFOLLOW
        func subfolder(_ parent: Int32, _ component: String) throws -> Int32 {
            guard mkdirat(parent, component, 0o755) == 0 || errno == EEXIST else { throw error("Không tạo được thư mục nguồn.") }
            let fd = openat(parent, component, flags)
            guard fd >= 0 else { throw error("Thư mục nguồn không hợp lệ.") }
            return fd
        }
        let root = open((extraProjects?.deletingLastPathComponent() ?? workspace).path, flags)
        guard root >= 0 else { throw error("Không mở được thư mục dự án.") }
        defer { close(root) }
        let sources = try subfolder(root, "CutFlow Sources")
        defer { close(sources) }
        let destination = try subfolder(sources, folder)
        defer { close(destination) }

        let stem = (filename as NSString).deletingPathExtension
        var n = 1
        while true {
            let target = stem + (n == 1 ? "" : " (\(n))") + "." + ext
            let output = openat(destination, target, O_CREAT | O_EXCL | O_WRONLY | O_NOFOLLOW, 0o600)
            if output < 0 && errno == EEXIST { n += 1; continue }
            guard output >= 0 else { throw error("Không tạo được tệp trong kho nguồn.") }
            defer { close(output) }
            guard fcopyfile(input, output, nil, copyfile_flags_t(COPYFILE_DATA)) == 0 else {
                unlinkat(destination, target, 0)
                throw error("Không sao chép được video vào kho nguồn.")
            }
            return
        }
    }
}
