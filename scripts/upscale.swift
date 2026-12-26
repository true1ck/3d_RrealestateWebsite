// Sharpens video frames: upscales every PNG in a folder 1.5x with the super resolution
// built into macOS 26 and later (nothing to download). add-media.sh uses it when it can.
// Usage: upscale <in-dir> <out-dir>
import CoreImage
import CoreMedia
import VideoToolbox

guard #available(macOS 26.0, *) else { exit(1) }
let inDir = URL(fileURLWithPath: CommandLine.arguments[1]), outDir = URL(fileURLWithPath: CommandLine.arguments[2])
try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)
let names = try FileManager.default.contentsOfDirectory(atPath: inDir.path).filter { $0.hasSuffix(".png") }.sorted()
let ci = CIContext()
let srgb = CGColorSpace(name: CGColorSpace.sRGB)!

guard let first = names.first, let size = CIImage(contentsOf: inDir.appendingPathComponent(first))?.extent.size else { exit(1) }
let width = Int(size.width), height = Int(size.height)
guard VTLowLatencySuperResolutionScalerConfiguration.supportedScaleFactors(frameWidth: width, frameHeight: height).contains(1.5) else { exit(1) }

let config = VTLowLatencySuperResolutionScalerConfiguration(frameWidth: width, frameHeight: height, scaleFactor: 1.5)
let processor = VTFrameProcessor()
try processor.startSession(configuration: config)

func pool(_ attributes: [String: Any]) -> CVPixelBufferPool {
    var made: CVPixelBufferPool?
    CVPixelBufferPoolCreate(nil, nil, attributes as CFDictionary, &made)
    return made!
}
let sources = pool(config.sourcePixelBufferAttributes), destinations = pool(config.destinationPixelBufferAttributes)

for (n, name) in names.enumerated() {
    var a: CVPixelBuffer?, b: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, sources, &a)
    CVPixelBufferPoolCreatePixelBuffer(nil, destinations, &b)
    ci.render(CIImage(contentsOf: inDir.appendingPathComponent(name))!, to: a!)
    let time = CMTime(value: CMTimeValue(n), timescale: 12)
    let parameters = VTLowLatencySuperResolutionScalerParameters(
        sourceFrame: VTFrameProcessorFrame(buffer: a!, presentationTimeStamp: time)!,
        destinationFrame: VTFrameProcessorFrame(buffer: b!, presentationTimeStamp: time)!)
    let done = DispatchSemaphore(value: 0)
    var failure: Error?
    processor.process(parameters: parameters) { _, error in
        failure = error
        done.signal()
    }
    done.wait()
    if let failure { fatalError("\(name): \(failure)") }
    try ci.writePNGRepresentation(of: CIImage(cvPixelBuffer: b!), to: outDir.appendingPathComponent(name), format: .RGBA8, colorSpace: srgb)
}
processor.endSession()
