// Prints an MP4's duration, size, frame rate and codec, and saves frames decoded from the MP4
// itself, so checks look at what viewers will see rather than at the source PNGs.
// Usage: probe <video.mp4> <outDir> <seconds,seconds,...>
import AVFoundation
import Foundation
import ImageIO
import UniformTypeIdentifiers

let args = CommandLine.arguments
guard args.count >= 4 else { print("usage: probe <video.mp4> <outDir> <t1,t2,...>"); exit(1) }
let asset = AVURLAsset(url: URL(fileURLWithPath: args[1]))
let outDir = args[2]
let times = args[3].split(separator: ",").compactMap { Double($0) }

let done = DispatchSemaphore(value: 0)
var failed = false
Task {
    defer { done.signal() }
    do {
        let duration = try await asset.load(.duration)
        guard let track = try await asset.loadTracks(withMediaType: .video).first else {
            print("no video track"); failed = true; return
        }
        let size = try await track.load(.naturalSize)
        let rate = try await track.load(.nominalFrameRate)
        var codec = "?"
        if let format = try await track.load(.formatDescriptions).first {
            let subtype = CMFormatDescriptionGetMediaSubType(format).bigEndian
            codec = String(bytes: withUnsafeBytes(of: subtype) { Array($0) }, encoding: .ascii) ?? "?"
        }
        print(String(format: "mp4: %.2fs, %dx%d, %.0ffps, %@", duration.seconds, Int(size.width), Int(size.height), rate, codec))

        let generator = AVAssetImageGenerator(asset: asset)
        generator.requestedTimeToleranceBefore = .zero
        generator.requestedTimeToleranceAfter = .zero
        for seconds in times {
            let (image, _) = try await generator.image(at: CMTime(seconds: seconds, preferredTimescale: 600))
            let url = URL(fileURLWithPath: "\(outDir)/mp4-\(String(format: "%06.2f", seconds)).png")
            guard let destination = CGImageDestinationCreateWithURL(url as CFURL, UTType.png.identifier as CFString, 1, nil) else { continue }
            CGImageDestinationAddImage(destination, image, nil)
            CGImageDestinationFinalize(destination)
            print("checked frame \(url.path)")
        }
    } catch {
        print("probe failed: \(error)"); failed = true
    }
}
done.wait()
exit(failed ? 1 : 0)
