import PDFKit
import AppKit
// 用法：render <pdf> <outdir> <scale> [pages,逗號分隔，1 起算；省略=全部]
let a = CommandLine.arguments
guard let doc = PDFDocument(url: URL(fileURLWithPath: a[1])) else { print("open fail"); exit(1) }
let out = a[2]; let scale = CGFloat(Double(a[3]) ?? 1)
let pages: [Int] = a.count > 4 ? a[4].split(separator: ",").compactMap { Int($0) } : Array(1...doc.pageCount)
try? FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
for n in pages where n >= 1 && n <= doc.pageCount {
  let p = doc.page(at: n - 1)!; let r = p.bounds(for: .mediaBox)
  let w = Int(r.width * scale), h = Int(r.height * scale)
  let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: w, pixelsHigh: h, bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
  NSGraphicsContext.saveGraphicsState(); let ctx = NSGraphicsContext(bitmapImageRep: rep)!; NSGraphicsContext.current = ctx
  ctx.cgContext.setFillColor(NSColor.white.cgColor); ctx.cgContext.fill(CGRect(x: 0, y: 0, width: w, height: h))
  ctx.cgContext.scaleBy(x: scale, y: scale); p.draw(with: .mediaBox, to: ctx.cgContext)
  NSGraphicsContext.restoreGraphicsState()
  try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: "\(out)/p\(String(format: "%02d", n)).png"))
}
print("pages", doc.pageCount)
