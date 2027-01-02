import Foundation
import Vision
import CoreImage
import AppKit

// usage: mask <in.jpg> <out.png> ...   (pairs) — writes the subject cut out on a transparent ground
let args = Array(CommandLine.arguments.dropFirst())
let ctx = CIContext()
var i = 0
while i + 1 < args.count {
    let inURL = URL(fileURLWithPath: args[i]), outURL = URL(fileURLWithPath: args[i + 1]); i += 2
    guard let ci = CIImage(contentsOf: inURL, options: [.applyOrientationProperty: true]) else { print("cannot read", inURL.path); continue }
    let handler = VNImageRequestHandler(ciImage: ci, options: [:])
    let req = VNGenerateForegroundInstanceMaskRequest()
    do {
        try handler.perform([req])
        guard let obs = req.results?.first else { print("no subject", inURL.lastPathComponent); continue }
        let buf = try obs.generateMaskedImage(ofInstances: obs.allInstances, from: handler, croppedToInstancesExtent: false)
        let out = CIImage(cvPixelBuffer: buf)
        guard let cg = ctx.createCGImage(out, from: out.extent) else { continue }
        let rep = NSBitmapImageRep(cgImage: cg)
        try rep.representation(using: .png, properties: [:])!.write(to: outURL)
        print("ok", inURL.lastPathComponent, obs.allInstances.count)
    } catch { print("failed", inURL.lastPathComponent, error.localizedDescription) }
}
