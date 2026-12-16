import Foundation
import Vision
import CoreVideo
import CoreImage
let w=Int(CommandLine.arguments[1])!, h=Int(CommandLine.arguments[2])!
let req=VNGeneratePersonSegmentationRequest()
req.qualityLevel = .balanced
req.outputPixelFormat = kCVPixelFormatType_OneComponent8
let handler = VNSequenceRequestHandler()
let context = CIContext(options:[.cacheIntermediates:false])
let size=w*h*4
let input=FileHandle.standardInput
var count=0
while true {
 var data = Data()
 while data.count<size {
    let chunk=input.readData(ofLength:size-data.count)
    if chunk.isEmpty {break}
    data.append(chunk)
 }
 if data.count<size {break}
 try autoreleasepool {
  let src=CIImage(bitmapData:data,bytesPerRow:w*4,size:CGSize(width:w,height:h),format:.BGRA8,colorSpace:CGColorSpaceCreateDeviceRGB())
  let im=context.createCGImage(src,from:src.extent)!
  try handler.perform([req],on:im)
  var raw=Data(count:w*h)
  if let mask=req.results?.first?.pixelBuffer {
    let aa=CIImage(cvPixelBuffer:mask)
    let b=aa.transformed(by:CGAffineTransform(scaleX:CGFloat(w)/aa.extent.width,y:CGFloat(h)/aa.extent.height))
    raw.withUnsafeMutableBytes {ptr in context.render(b,toBitmap:ptr.baseAddress!,rowBytes:w,bounds:CGRect(x:0,y:0,width:w,height:h),format:.L8,colorSpace:nil)}
  }
  FileHandle.standardOutput.write(raw)
 }
 count+=1
}
FileHandle.standardError.write(Data("Masks \(count)\n".utf8))
