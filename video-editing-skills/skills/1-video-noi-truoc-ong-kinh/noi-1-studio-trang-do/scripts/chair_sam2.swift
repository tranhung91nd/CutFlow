// Segment the same seated chair across sampled frames with Apple's SAM 2.1 Tiny Core ML models.
// Models (Apache-2.0): https://huggingface.co/apple/coreml-sam2.1-tiny
// Upstream: https://github.com/facebookresearch/sam2
// hf download apple/coreml-sam2.1-tiny --include "*.mlpackage/*" --local-dir <model-directory>
// swiftc -O chair_sam2.swift -o chair_sam2
// chair_sam2 <model-directory> <square-jpeg-directory> <output-directory> <normalized-x> <normalized-y>
// Input frames must use the same crop. Each PGM contains the selected chair mask at 256x256.
import CoreML
import Foundation

enum InputError: Error { case usage, missingImageConstraint, missingFeature(String), invalidMask }
func loadModel(_ component: String, from directory: URL) throws -> MLModel {
    let name = "SAM2_1Tiny" + component + "FLOAT16"
    var compiled = directory.appendingPathComponent(name + ".mlmodelc")
    if !FileManager.default.fileExists(atPath: compiled.path) {
        let package = directory.appendingPathComponent(name + ".mlpackage")
        compiled = try MLModel.compileModel(at: package)
    }
    let config = MLModelConfiguration()
    config.computeUnits = .cpuAndGPU
    return try MLModel(contentsOf: compiled, configuration: config)
}
func feature(_ name: String, from result: MLFeatureProvider) throws -> MLFeatureValue {
    guard let val = result.featureValue(for: name) else { throw InputError.missingFeature(name) }
    return val
}
func writeMask(_ output: MLFeatureProvider, to url: URL) throws {
    guard let scores = try feature("scores", from: output).multiArrayValue,
          let masks = try feature("low_res_masks", from: output).multiArrayValue,
          masks.dataType == .float16, masks.shape.count == 4 else { throw InputError.invalidMask }
    let best = (0..<scores.count).max(by: {scores[$0].doubleValue < scores[$1].doubleValue})!
    let h = masks.shape[2].intValue
    let w = masks.shape[3].intValue
    let stride = masks.strides.map(\.intValue)
    var data = Data("P5\n\(w) \(h)\n255\n".utf8)
    var bytes = [UInt8](repeating: 0, count: h*w)
    let ptr = masks.dataPointer.assumingMemoryBound(to: UInt16.self)
    for y in 0..<h {
        for x in 0..<w {
            let index = best*stride[1] + y*stride[2] + x*stride[3]
            let logit = Float(Float16(bitPattern: ptr[index]))
            bytes[y*w+x] = UInt8(max(0, min(255, 128 + 96*logit)))
        }
    }
    data.append(contentsOf: bytes)
    try data.write(to: url, options: .atomic)
}
func run() throws {
    let args = CommandLine.arguments
    guard args.count == 6, let x = Double(args[4]), let y = Double(args[5]),
          (0...1).contains(x), (0...1).contains(y) else { throw InputError.usage }
    let modelDir = URL(fileURLWithPath: args[1])
    let input = URL(fileURLWithPath: args[2])
    let output = URL(fileURLWithPath: args[3])
    try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
    let encoder = try loadModel("ImageEncoder", from: modelDir)
    let prompts = try loadModel("PromptEncoder", from: modelDir)
    let decoder = try loadModel("MaskDecoder", from: modelDir)
    guard let constraint = encoder.modelDescription.inputDescriptionsByName["image"]?.imageConstraint else {
        throw InputError.missingImageConstraint
    }
    let point = try MLMultiArray(shape:[1,1,2], dataType:.float32)
    point[0] = NSNumber(value: x * 1024)
    point[1] = NSNumber(value: y * 1024)
    let label = try MLMultiArray(shape:[1,1], dataType:.int32)
    label[0] = 1
    let prompt = try prompts.prediction(from: MLDictionaryFeatureProvider(dictionary:["points":point, "labels":label]))
    let sparse = try feature("sparse_embeddings", from: prompt)
    let dense = try feature("dense_embeddings", from: prompt)
    let frames = try FileManager.default.contentsOfDirectory(at: input, includingPropertiesForKeys: nil)
        .filter { $0.pathExtension.lowercased() == "jpg" }.sorted { $0.lastPathComponent < $1.lastPathComponent }
    for frame in frames {
        try autoreleasepool {
            let url = output.appendingPathComponent(frame.deletingPathExtension().lastPathComponent + ".pgm")
            if FileManager.default.fileExists(atPath: url.path) { return }
            let pix = try MLFeatureValue(imageAt:frame, constraint:constraint, options:[:])
            let image = try encoder.prediction(from:MLDictionaryFeatureProvider(dictionary:["image":pix]))
            let features = ["image_embedding":try feature("image_embedding", from:image),
                            "feats_s0":try feature("feats_s0", from:image),
                            "feats_s1":try feature("feats_s1", from:image),
                            "sparse_embedding":sparse, "dense_embedding":dense]
            let mask = try decoder.prediction(from:MLDictionaryFeatureProvider(dictionary:features))
            try writeMask(mask, to:url)
        }
    }
}
do { try run() } catch {
    FileHandle.standardError.write(Data("chair_sam2: \(error)\n".utf8))
    exit(1)
}
