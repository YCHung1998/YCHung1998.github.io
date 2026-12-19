import AppKit
// 用法：compose <out.jpg> <W> <H> <gap> <img:x,y,w,h> [<img:x,y,w,h> ...]
// 每個面板等寬並排，從來源矩形用 cover 方式填滿面板（置中裁切）。
let a = CommandLine.arguments
let out = a[1], W = Int(a[2])!, H = Int(a[3])!, gap = Int(a[4])!
let specs = Array(a[5...])
let n = specs.count, pw = (W - gap * (n - 1)) / n
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: W, pixelsHigh: H, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.saveGraphicsState(); let ctx = NSGraphicsContext(bitmapImageRep: rep)!; NSGraphicsContext.current = ctx
let cg = ctx.cgContext; cg.setFillColor(NSColor.white.cgColor); cg.fill(CGRect(x: 0, y: 0, width: W, height: H)); cg.interpolationQuality = .high
for (i, s) in specs.enumerated() {
  let parts = s.split(separator: ":", maxSplits: 1); let r = parts[1].split(separator: ",").map { Double($0)! }
  let src = NSImage(contentsOfFile: String(parts[0]))!.cgImage(forProposedRect: nil, context: nil, hints: nil)!
  var sx = r[0], sy = r[1], sw = r[2], sh = r[3]
  let target = Double(pw) / Double(H)
  if sw / sh > target { let nw = sh * target; sx += (sw - nw) / 2; sw = nw } else { let nh = sw / target; sy += (sh - nh) / 2; sh = nh }
  let crop = src.cropping(to: CGRect(x: sx, y: sy, width: sw, height: sh))!
  cg.draw(crop, in: CGRect(x: i * (pw + gap), y: 0, width: pw, height: H))
}
NSGraphicsContext.restoreGraphicsState()
try! rep.representation(using: .jpeg, properties: [.compressionFactor: 0.82])!.write(to: URL(fileURLWithPath: out))
