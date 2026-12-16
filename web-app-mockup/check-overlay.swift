import AVFoundation
import Vision

let total = 16
var checked = 0
var hits: [Double] = []

func report(_ error: String? = nil) -> Never {
    let verdict = !hits.isEmpty ? "text_detected" : checked == total ? "no_text_in_samples" : "unknown"
    struct Result: Encodable {
        let verdict: String, samples_checked: Int, samples_requested: Int, text_times_seconds: [Double], error: String?
        let limitation = "Chỉ kiểm tra khung hình mẫu. Có thể bỏ sót chữ nhỏ, mờ, không dùng chữ Latin hoặc hiện nhanh, hoặc nhầm chữ trong cảnh với chữ chèn. Cần xem lại đoạn đã chọn."
    }
    let result = Result(verdict: verdict, samples_checked: checked, samples_requested: total, text_times_seconds: hits, error: error)
    let data = try! JSONEncoder().encode(result)
    print(String(decoding: data, as: UTF8.self))
    exit(0)
}

let args = CommandLine.arguments
guard (2...4).contains(args.count), FileManager.default.isReadableFile(atPath: args[1]) else {
    report("Cần một tệp video trên máy và tùy chọn mốc đầu, mốc cuối theo giây.")
}
let url = URL(fileURLWithPath: args[1])
guard (try? url.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true,
      ["mp4", "m4v", "mov", "mkv", "webm", "avi"].contains(url.pathExtension.lowercased()) else {
    report("Hãy dùng một tệp video cục bộ, ưu tiên MP4 hoặc MOV.")
}
let asset = AVURLAsset(url: url, options: [AVURLAssetReferenceRestrictionsKey: AVAssetReferenceRestrictions.forbidAll.rawValue])
guard let duration = try? await asset.load(.duration).seconds, duration.isFinite, duration > 0 else {
    report("Không đọc được thời lượng video.")
}
let start = args.count > 2 ? Double(args[2]) ?? .nan : 0
let end = args.count > 3 ? Double(args[3]) ?? .nan : duration
guard start >= 0, start < end, end <= duration else { report("Mốc đầu hoặc mốc cuối nằm ngoài video.") }

let frames = AVAssetImageGenerator(asset: asset)
frames.appliesPreferredTrackTransform = true
frames.maximumSize = CGSize(width: 1600, height: 1600)
frames.requestedTimeToleranceBefore = .zero
frames.requestedTimeToleranceAfter = .zero

let ocr = VNRecognizeTextRequest()
ocr.recognitionLevel = .fast
ocr.minimumTextHeight = 0.012
ocr.usesLanguageCorrection = false
for index in 0..<total {
    let seconds = start + (end - start) * (Double(index) + 0.5) / Double(total)
    do {
        let frame = try await frames.image(at: CMTime(seconds: seconds, preferredTimescale: 60000))
        try VNImageRequestHandler(cgImage: frame.image).perform([ocr])
        guard let observations = ocr.results else { continue }
        checked += 1
        if observations.contains(where: { observation in
            guard let text = observation.topCandidates(1).first, text.confidence >= 0.4 else { return false }
            let count = text.string.filter { $0.isLetter || $0.isNumber }.count
            return count >= 2 || (count == 1 && observation.boundingBox.height >= 0.05)
        }) {
            hits.append((seconds * 1000).rounded() / 1000)
        }
    } catch { continue }
}
report(checked == total ? nil : "Không đọc được tất cả khung hình. Hãy kiểm tra video thủ công.")
