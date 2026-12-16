// Draws the Markleaf app icon (1024px PNG). Usage: swift make-icon.swift <out.png>
import Cocoa

let size = 1024
let rep = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: size, pixelsHigh: size, bitsPerSample: 8,
                           samplesPerPixel: 4, hasAlpha: true, isPlanar: false,
                           colorSpaceName: .deviceRGB, bytesPerRow: 0, bitsPerPixel: 0)!
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)

let top = NSColor(red: 0.20, green: 0.78, blue: 0.52, alpha: 1)
let bottom = NSColor(red: 0.03, green: 0.42, blue: 0.36, alpha: 1)
let vein = NSColor(red: 0.07, green: 0.52, blue: 0.40, alpha: 1)

let plate = NSBezierPath(roundedRect: NSRect(x: 100, y: 100, width: 824, height: 824), xRadius: 186, yRadius: 186)
NSGradient(starting: top, ending: bottom)!.draw(in: plate, angle: -90)

func line(_ a: NSPoint, _ b: NSPoint, _ width: CGFloat, _ color: NSColor) {
    let p = NSBezierPath()
    p.lineWidth = width
    p.lineCapStyle = .round
    p.move(to: a)
    p.line(to: b)
    color.setStroke()
    p.stroke()
}

// Stem
line(NSPoint(x: 352, y: 342), NSPoint(x: 272, y: 262), 44, .white)

// Leaf blade
let base = NSPoint(x: 340, y: 330)
let tip = NSPoint(x: 742, y: 752)
let leaf = NSBezierPath()
leaf.move(to: base)
leaf.curve(to: tip, controlPoint1: NSPoint(x: 250, y: 610), controlPoint2: NSPoint(x: 470, y: 790))
leaf.curve(to: base, controlPoint1: NSPoint(x: 790, y: 480), controlPoint2: NSPoint(x: 620, y: 250))
leaf.close()
NSColor.white.setFill()
leaf.fill()

// Veins, clipped to the blade
NSGraphicsContext.saveGraphicsState()
leaf.addClip()
line(NSPoint(x: 330, y: 320), NSPoint(x: 668, y: 678), 30, vein)
line(NSPoint(x: 452, y: 448), NSPoint(x: 452, y: 640), 24, vein)
line(NSPoint(x: 452, y: 448), NSPoint(x: 660, y: 448), 24, vein)
line(NSPoint(x: 556, y: 558), NSPoint(x: 556, y: 720), 24, vein)
line(NSPoint(x: 556, y: 558), NSPoint(x: 730, y: 558), 24, vein)
NSGraphicsContext.restoreGraphicsState()

NSGraphicsContext.current?.flushGraphics()
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: CommandLine.arguments[1]))
