import ExpoModulesCore
import Vision
import UIKit

public class VisionOcrModule: Module {
  public func definition() -> ModuleDefinition {
    Name("VisionOcr")

    AsyncFunction("recognizeText") { (imageUri: String, languages: [String], recognitionLevel: String) -> [String: Any] in
      return try await self.performOCR(imageUri: imageUri, languages: languages, recognitionLevel: recognitionLevel)
    }

    AsyncFunction("getSupportedLanguages") { () -> [String] in
      if #available(iOS 16.0, *) {
        let revision = VNRecognizeTextRequest.currentRevision
        do {
          let languages = try VNRecognizeTextRequest.supportedRecognitionLanguages(for: .accurate, revision: revision)
          return languages
        } catch {
          return ["en-US", "zh-Hant", "zh-Hans", "ja-JP"]
        }
      } else {
        return ["en-US", "zh-Hant", "zh-Hans", "ja-JP"]
      }
    }

    AsyncFunction("isAvailable") { () -> Bool in
      if #available(iOS 13.0, *) {
        return true
      }
      return false
    }
  }

  private func performOCR(imageUri: String, languages: [String], recognitionLevel: String) async throws -> [String: Any] {
    // Load image from URI
    guard let image = await loadImage(from: imageUri) else {
      throw OCRError.invalidImage("Failed to load image from URI: \(imageUri)")
    }

    guard let cgImage = image.cgImage else {
      throw OCRError.invalidImage("Failed to get CGImage from UIImage")
    }

    return try await withCheckedThrowingContinuation { continuation in
      let request = VNRecognizeTextRequest { request, error in
        if let error = error {
          continuation.resume(throwing: OCRError.recognitionFailed(error.localizedDescription))
          return
        }

        guard let observations = request.results as? [VNRecognizedTextObservation] else {
          continuation.resume(throwing: OCRError.noResults("No text observations found"))
          return
        }

        var fullText = ""
        var textBlocks: [[String: Any]] = []
        var totalConfidence: Float = 0

        for observation in observations {
          guard let candidate = observation.topCandidates(1).first else { continue }

          fullText += candidate.string + "\n"
          totalConfidence += candidate.confidence

          let boundingBox = observation.boundingBox
          let block: [String: Any] = [
            "text": candidate.string,
            "confidence": Double(candidate.confidence),
            "boundingBox": [
              "x": boundingBox.origin.x,
              "y": boundingBox.origin.y,
              "width": boundingBox.width,
              "height": boundingBox.height
            ]
          ]
          textBlocks.append(block)
        }

        let averageConfidence = textBlocks.isEmpty ? 0.0 : Double(totalConfidence) / Double(textBlocks.count)

        let result: [String: Any] = [
          "success": true,
          "text": fullText.trimmingCharacters(in: .whitespacesAndNewlines),
          "blocks": textBlocks,
          "confidence": averageConfidence
        ]

        continuation.resume(returning: result)
      }

      // Configure request
      request.recognitionLevel = recognitionLevel == "fast" ? .fast : .accurate
      request.recognitionLanguages = languages
      request.usesLanguageCorrection = true

      // Perform request
      let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])

      DispatchQueue.global(qos: .userInitiated).async {
        do {
          try handler.perform([request])
        } catch {
          continuation.resume(throwing: OCRError.recognitionFailed(error.localizedDescription))
        }
      }
    }
  }

  private func loadImage(from uri: String) async -> UIImage? {
    // Handle file:// URLs
    if uri.hasPrefix("file://") {
      let path = String(uri.dropFirst(7))
      return UIImage(contentsOfFile: path)
    }

    // Handle ph:// (Photos library) URLs - convert to file path first
    if uri.hasPrefix("ph://") {
      // For Photos library assets, we need to use PHImageManager
      // This is a simplified version - in production you'd use PHAsset
      return nil
    }

    // Handle http/https URLs
    if uri.hasPrefix("http://") || uri.hasPrefix("https://") {
      guard let url = URL(string: uri) else { return nil }
      do {
        let (data, _) = try await URLSession.shared.data(from: url)
        return UIImage(data: data)
      } catch {
        return nil
      }
    }

    // Try as a direct file path
    return UIImage(contentsOfFile: uri)
  }
}

enum OCRError: Error {
  case invalidImage(String)
  case recognitionFailed(String)
  case noResults(String)
}
