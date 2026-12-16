import AVFoundation
import Vision

let args = CommandLine.arguments
guard (4...5).contains(args.count),
      let start = Double(args[2]), let end = Double(args[3]),
      start >= 0, end.isFinite, end > start,
      args.count == 4 || ["tip", "wrist"].contains(args[4]) else {
    FileHandle.standardError.write(Data("swift track.swift video.mp4 start end [tip|wrist]\n".utf8))
    exit(2)
}

let asset = AVURLAsset(url: URL(fileURLWithPath: args[1]))
let duration = try await asset.load(.duration).seconds
let images = AVAssetImageGenerator(asset: asset)
images.appliesPreferredTrackTransform = true
images.maximumSize = CGSize(width: 1024, height: 1024)
images.requestedTimeToleranceBefore = .zero
images.requestedTimeToleranceAfter = .zero
let pose = VNDetectHumanHandPoseRequest()
pose.maximumHandCount = 2
let joint: VNHumanHandPoseObservation.JointName = args.last == "wrist" ? .wrist : .indexTip
var points: [[Double]] = []
for time in stride(from: start, to: min(end, duration), by: 1.0 / 12) {
    let (image, actual) = try await images.image(at: CMTime(seconds: time, preferredTimescale: 60000))
    let t = actual.seconds
    guard (start..<end).contains(t), t > (points.last?.first ?? -1) else { continue }
    try autoreleasepool {
        try VNImageRequestHandler(cgImage: image).perform([pose])
        let candidates = (pose.results ?? []).compactMap { try? $0.recognizedPoint(joint) }
            .filter { $0.confidence >= 0.45 && (0...1).contains($0.x) && (0...1).contains($0.y) }
        var best = candidates.max { $0.confidence < $1.confidence }
        if let last = points.last, t - last[0] <= 0.35 {
            func distance(_ p: VNRecognizedPoint) -> Double { hypot(p.x - last[1], 1 - p.y - last[2]) }
            best = candidates.min { distance($0) < distance($1) }
            if let p = best, distance(p) > 0.25 { return }
        }
        if let p = best {
            points.append([t, p.x, 1 - p.y].map { ($0 * 10000).rounded() / 10000 })
        }
    }
}
FileHandle.standardOutput.write(try JSONEncoder().encode(points))
print()
