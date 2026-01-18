import { requireNativeModule } from 'expo-modules-core';

// Load native module
const VisionOcrModule = requireNativeModule('VisionOcr');

export interface TextBlock {
  text: string;
  confidence: number;
  boundingBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface OCRResult {
  success: boolean;
  text: string;
  blocks: TextBlock[];
  confidence: number;
}

export interface OCROptions {
  languages?: string[];
  recognitionLevel?: 'fast' | 'accurate';
}

/**
 * Recognize text from an image using iOS Vision Framework
 * @param imageUri - File URI of the image to process
 * @param options - Recognition options
 * @returns OCR result with recognized text and text blocks
 */
export async function recognizeText(
  imageUri: string,
  options: OCROptions = {}
): Promise<OCRResult> {
  const { languages = ['ja', 'zh-Hant', 'zh-Hans', 'en'], recognitionLevel = 'accurate' } = options;
  return VisionOcrModule.recognizeText(imageUri, languages, recognitionLevel);
}

/**
 * Get supported recognition languages
 * @returns Array of supported language codes
 */
export function getSupportedLanguages(): Promise<string[]> {
  return VisionOcrModule.getSupportedLanguages();
}

/**
 * Check if Vision OCR is available on this device
 * @returns Whether Vision OCR is available
 */
export function isAvailable(): Promise<boolean> {
  return VisionOcrModule.isAvailable();
}

export default {
  recognizeText,
  getSupportedLanguages,
  isAvailable,
};
