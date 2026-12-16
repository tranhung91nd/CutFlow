import AppKit

// usage: text_overlay <out.png> <text> <fontSize> <centerYFraction> [fontName] [strong]
// Transparent 1080x1920 PNG, white centered text, CoreText so emoji flags render correctly.
// Default shadow is soft (the look the user prefers); "strong" = darker shadow for very bright footage.
let a = CommandLine.arguments
let out = a[1], text = a[2], size = CGFloat(Double(a[3])!), cy = CGFloat(Double(a[4])!)
let soft = !(a.count > 6 && a[6] == "strong")
let W = 1080, H = 1920
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: W, pixelsHigh: H, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
rep.size = NSSize(width: W, height: H)
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
let font = NSFont(name: a.count > 5 ? a[5] : "AvenirNext-DemiBold", size: size)!
let para = NSMutableParagraphStyle(); para.alignment = .center
let shadow = NSShadow(); shadow.shadowColor = NSColor.black.withAlphaComponent(soft ? 0.55 : 0.9); shadow.shadowBlurRadius = soft ? 10 : 14; shadow.shadowOffset = NSSize(width: 0, height: -2)
let s = NSAttributedString(string: text, attributes: [.font: font, .foregroundColor: NSColor.white, .paragraphStyle: para, .shadow: shadow])
let b = s.boundingRect(with: NSSize(width: 960, height: 600), options: [.usesLineFragmentOrigin])
let y = CGFloat(H) * (1 - cy) - b.height / 2
let r = NSRect(x: 60, y: y, width: 960, height: b.height)
for _ in 0..<(soft ? 2 : 4) { s.draw(with: r, options: [.usesLineFragmentOrigin]) }
NSGraphicsContext.restoreGraphicsState()
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: out))
print(out, b.width, b.height)
