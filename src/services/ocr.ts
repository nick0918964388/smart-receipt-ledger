/**
 * OCR Service Layer
 * Handles text recognition from images
 * Primary: iOS Vision Framework (offline, local)
 * Fallback: Google Cloud Vision API (online)
 */

import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Conditionally import Vision OCR for iOS
let VisionOcr: typeof import('../../modules/vision-ocr') | null = null;
if (Platform.OS === 'ios') {
  try {
    VisionOcr = require('../../modules/vision-ocr');
  } catch (e) {
    console.warn('VisionOcr module not available:', e);
  }
}

const GOOGLE_VISION_API_KEY_STORAGE = '@srl/google_vision_api_key';
const OCR_PROVIDER_STORAGE = '@srl/ocr_provider';

export type OCRProvider = 'vision' | 'google' | 'mock';

interface OCRResult {
  success: boolean;
  text?: string;
  confidence?: number;
  blocks?: TextBlock[];
  error?: string;
  provider?: OCRProvider;
  isDemo?: boolean;
}

interface TextBlock {
  text: string;
  boundingBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  confidence: number;
}

interface GoogleVisionResponse {
  responses: Array<{
    textAnnotations?: Array<{
      description: string;
      boundingPoly?: {
        vertices: Array<{ x: number; y: number }>;
      };
    }>;
    fullTextAnnotation?: {
      text: string;
    };
    error?: {
      message: string;
    };
  }>;
}

class OCRService {
  private apiKey: string | null = null;
  private preferredProvider: OCRProvider = 'vision';

  constructor() {
    this.loadSettings();
  }

  /**
   * Load settings from storage
   */
  private async loadSettings(): Promise<void> {
    try {
      this.apiKey = await AsyncStorage.getItem(GOOGLE_VISION_API_KEY_STORAGE);
      const provider = await AsyncStorage.getItem(OCR_PROVIDER_STORAGE);
      if (provider === 'vision' || provider === 'google' || provider === 'mock') {
        this.preferredProvider = provider;
      }
    } catch (error) {
      console.error('Failed to load OCR settings:', error);
    }
  }

  /**
   * Set preferred OCR provider
   */
  async setProvider(provider: OCRProvider): Promise<void> {
    this.preferredProvider = provider;
    await AsyncStorage.setItem(OCR_PROVIDER_STORAGE, provider);
  }

  /**
   * Get current provider
   */
  getProvider(): OCRProvider {
    return this.preferredProvider;
  }

  /**
   * Set Google Cloud Vision API key
   */
  async setApiKey(apiKey: string): Promise<void> {
    this.apiKey = apiKey;
    await AsyncStorage.setItem(GOOGLE_VISION_API_KEY_STORAGE, apiKey);
  }

  /**
   * Get current API key
   */
  async getApiKey(): Promise<string | null> {
    if (!this.apiKey) {
      await this.loadSettings();
    }
    return this.apiKey;
  }

  /**
   * Remove API key
   */
  async removeApiKey(): Promise<void> {
    this.apiKey = null;
    await AsyncStorage.removeItem(GOOGLE_VISION_API_KEY_STORAGE);
  }

  /**
   * Check if Vision OCR (native iOS) is available
   */
  async isVisionOCRAvailable(): Promise<boolean> {
    if (Platform.OS !== 'ios' || !VisionOcr) {
      return false;
    }
    try {
      return await VisionOcr.isAvailable();
    } catch {
      return false;
    }
  }

  /**
   * Check if Google Cloud Vision is available (has API key)
   */
  async isGoogleVisionAvailable(): Promise<boolean> {
    const key = await this.getApiKey();
    return !!key && key.length > 0;
  }

  /**
   * Recognize text from an image file
   */
  async recognizeText(imageUri: string): Promise<OCRResult> {
    try {
      // Validate image file exists
      const fileInfo = await FileSystem.getInfoAsync(imageUri);
      if (!fileInfo.exists) {
        return {
          success: false,
          error: 'Image file not found',
        };
      }

      // Try preferred provider first
      if (this.preferredProvider === 'vision') {
        const visionAvailable = await this.isVisionOCRAvailable();
        if (visionAvailable) {
          return this.recognizeWithVision(imageUri);
        }
        // Fallback to Google if Vision not available
        const googleAvailable = await this.isGoogleVisionAvailable();
        if (googleAvailable) {
          console.log('OCR: Vision not available, falling back to Google Cloud Vision');
          return this.recognizeWithGoogleVision(imageUri);
        }
      } else if (this.preferredProvider === 'google') {
        const googleAvailable = await this.isGoogleVisionAvailable();
        if (googleAvailable) {
          return this.recognizeWithGoogleVision(imageUri);
        }
        // Fallback to Vision if Google not available
        const visionAvailable = await this.isVisionOCRAvailable();
        if (visionAvailable) {
          console.log('OCR: Google API not configured, falling back to Vision');
          return this.recognizeWithVision(imageUri);
        }
      }

      // Use mock implementation as last resort
      console.warn('OCR: No OCR provider available, using demo mode');
      return this.mockRecognize(imageUri);
    } catch (error) {
      console.error('OCR recognition failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'OCR recognition failed',
      };
    }
  }

  /**
   * iOS Vision Framework implementation (offline, local)
   */
  private async recognizeWithVision(imageUri: string): Promise<OCRResult> {
    if (!VisionOcr) {
      return {
        success: false,
        error: 'Vision OCR module not available',
      };
    }

    try {
      const result = await VisionOcr.recognizeText(imageUri, {
        languages: ['ja', 'zh-Hant', 'zh-Hans', 'en'],
        recognitionLevel: 'accurate',
      });

      return {
        success: result.success,
        text: result.text,
        confidence: result.confidence,
        blocks: result.blocks,
        provider: 'vision',
        isDemo: false,
      };
    } catch (error) {
      console.error('Vision OCR failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Vision OCR failed',
        provider: 'vision',
      };
    }
  }

  /**
   * Google Cloud Vision API implementation
   */
  private async recognizeWithGoogleVision(imageUri: string): Promise<OCRResult> {
    try {
      // Read image and convert to base64
      const base64Image = await FileSystem.readAsStringAsync(imageUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Prepare request to Google Cloud Vision API
      const requestBody = {
        requests: [
          {
            image: {
              content: base64Image,
            },
            features: [
              {
                type: 'TEXT_DETECTION',
                maxResults: 50,
              },
            ],
            imageContext: {
              languageHints: ['ja', 'zh-TW', 'zh-CN', 'en'],
            },
          },
        ],
      };

      const response = await fetch(
        `https://vision.googleapis.com/v1/images:annotate?key=${this.apiKey}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(requestBody),
        }
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Google Vision API error:', errorText);
        return {
          success: false,
          error: `API request failed: ${response.status}`,
          provider: 'google',
        };
      }

      const data: GoogleVisionResponse = await response.json();

      if (data.responses[0]?.error) {
        return {
          success: false,
          error: data.responses[0].error.message,
          provider: 'google',
        };
      }

      const fullText = data.responses[0]?.fullTextAnnotation?.text || '';
      const annotations = data.responses[0]?.textAnnotations || [];

      if (!fullText) {
        return {
          success: false,
          error: 'No text detected in image',
          provider: 'google',
        };
      }

      // Build text blocks from annotations (skip first one which is full text)
      const blocks: TextBlock[] = annotations.slice(1).map((annotation) => {
        const vertices = annotation.boundingPoly?.vertices || [];
        const x = vertices[0]?.x || 0;
        const y = vertices[0]?.y || 0;
        const width = (vertices[1]?.x || 0) - x;
        const height = (vertices[2]?.y || 0) - y;

        return {
          text: annotation.description,
          boundingBox: { x, y, width, height },
          confidence: 0.95,
        };
      });

      return {
        success: true,
        text: fullText,
        confidence: 0.95,
        blocks,
        provider: 'google',
        isDemo: false,
      };
    } catch (error) {
      console.error('Google Vision API call failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'OCR API call failed',
        provider: 'google',
      };
    }
  }

  /**
   * Mock OCR implementation for development/testing
   * Returns sample receipt data with demo flag
   */
  private async mockRecognize(_imageUri: string): Promise<OCRResult> {
    // Simulate processing delay
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Return mock receipt data (demo mode)
    const mockReceiptText = `サンプル発票 Sample Receipt

店名: サンプルストア
日期: ${new Date().toISOString().split('T')[0]}

商品A              x1    ¥1,000
商品B              x2    ¥500
商品C              x1    ¥300

合計                    ¥1,800
`;

    return {
      success: true,
      text: mockReceiptText,
      confidence: 0.92,
      blocks: this.parseTextToBlocks(mockReceiptText),
      provider: 'mock',
      isDemo: true,
    };
  }

  /**
   * Parse text into blocks (simulated)
   */
  private parseTextToBlocks(text: string): TextBlock[] {
    const lines = text.split('\n').filter((line) => line.trim());
    return lines.map((line, index) => ({
      text: line,
      boundingBox: {
        x: 10,
        y: 10 + index * 30,
        width: 280,
        height: 25,
      },
      confidence: 0.9 + Math.random() * 0.1,
    }));
  }

  /**
   * Preprocess image for better OCR results
   */
  async preprocessImage(imageUri: string): Promise<string> {
    // For now, return original image
    // In production, could add image enhancement
    return imageUri;
  }

  /**
   * Batch process multiple images
   */
  async recognizeMultiple(imageUris: string[]): Promise<OCRResult[]> {
    const results: OCRResult[] = [];
    for (const uri of imageUris) {
      const result = await this.recognizeText(uri);
      results.push(result);
    }
    return results;
  }

  /**
   * Get supported languages
   */
  getSupportedLanguages(): string[] {
    return [
      'zh-Hant', // Traditional Chinese
      'zh-Hans', // Simplified Chinese
      'en',      // English
      'ja',      // Japanese
      'ko',      // Korean
    ];
  }

  /**
   * Get available providers info
   */
  async getAvailableProviders(): Promise<{
    vision: boolean;
    google: boolean;
    mock: boolean;
  }> {
    return {
      vision: await this.isVisionOCRAvailable(),
      google: await this.isGoogleVisionAvailable(),
      mock: true, // Always available
    };
  }
}

export const ocrService = new OCRService();
