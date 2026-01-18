/**
 * Image Processing Utilities
 * Functions for preprocessing images before OCR
 */

import * as FileSystem from 'expo-file-system/legacy';

interface ImageInfo {
  width: number;
  height: number;
  uri: string;
}

interface ProcessingOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
}

/**
 * Get basic information about an image
 */
export async function getImageInfo(uri: string): Promise<ImageInfo | null> {
  try {
    const fileInfo = await FileSystem.getInfoAsync(uri);
    if (!fileInfo.exists) return null;

    // Note: In a full implementation, we would use a native module
    // or expo-image-manipulator to get actual dimensions
    return {
      width: 0,
      height: 0,
      uri,
    };
  } catch (error) {
    console.error('Failed to get image info:', error);
    return null;
  }
}

/**
 * Resize image if needed for processing
 */
export async function resizeImage(
  uri: string,
  options: ProcessingOptions = {}
): Promise<string> {
  const { maxWidth = 2048, maxHeight = 2048, quality = 0.8 } = options;

  // In a full implementation, this would use expo-image-manipulator:
  // import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
  // const result = await manipulateAsync(
  //   uri,
  //   [{ resize: { width: maxWidth, height: maxHeight } }],
  //   { compress: quality, format: SaveFormat.JPEG }
  // );
  // return result.uri;

  return uri;
}

/**
 * Apply perspective correction to a receipt image
 * Uses corner detection to find the document edges
 */
export async function correctPerspective(
  uri: string,
  corners?: { topLeft: Point; topRight: Point; bottomLeft: Point; bottomRight: Point }
): Promise<string> {
  // In a full implementation, this would use a native module
  // or OpenCV-based solution to:
  // 1. Detect document corners if not provided
  // 2. Apply perspective transformation
  // 3. Return corrected image

  return uri;
}

interface Point {
  x: number;
  y: number;
}

/**
 * Enhance image contrast for better OCR
 */
export async function enhanceContrast(uri: string): Promise<string> {
  // In a full implementation:
  // 1. Convert to grayscale
  // 2. Apply adaptive histogram equalization
  // 3. Apply sharpening filter

  return uri;
}

/**
 * Remove noise from image
 */
export async function denoiseImage(uri: string): Promise<string> {
  // In a full implementation:
  // Apply Gaussian blur or bilateral filter to reduce noise
  // while preserving edges

  return uri;
}

/**
 * Apply binarization (black and white conversion)
 * using adaptive thresholding
 */
export async function binarizeImage(uri: string): Promise<string> {
  // In a full implementation:
  // Apply Otsu's binarization or adaptive thresholding

  return uri;
}

/**
 * Full preprocessing pipeline for receipt images
 */
export async function preprocessReceiptImage(
  uri: string,
  options?: ProcessingOptions
): Promise<string> {
  try {
    // Step 1: Resize if too large
    let processedUri = await resizeImage(uri, options);

    // Step 2: Perspective correction
    processedUri = await correctPerspective(processedUri);

    // Step 3: Enhance contrast
    processedUri = await enhanceContrast(processedUri);

    // Step 4: Denoise
    processedUri = await denoiseImage(processedUri);

    return processedUri;
  } catch (error) {
    console.error('Image preprocessing failed:', error);
    // Return original image if preprocessing fails
    return uri;
  }
}

/**
 * Validate that the image is suitable for OCR
 */
export async function validateImage(uri: string): Promise<{
  isValid: boolean;
  issues: string[];
}> {
  const issues: string[] = [];

  try {
    const fileInfo = await FileSystem.getInfoAsync(uri);

    if (!fileInfo.exists) {
      return { isValid: false, issues: ['Image file not found'] };
    }

    // Check file size (too small might be corrupted, too large might be slow)
    if ('size' in fileInfo && fileInfo.size !== undefined) {
      if (fileInfo.size < 1000) {
        issues.push('Image file is too small');
      }
      if (fileInfo.size > 50 * 1024 * 1024) {
        issues.push('Image file is too large (>50MB)');
      }
    }

    return {
      isValid: issues.length === 0,
      issues,
    };
  } catch (error) {
    return {
      isValid: false,
      issues: ['Failed to validate image'],
    };
  }
}

/**
 * Create a thumbnail for preview
 */
export async function createThumbnail(
  uri: string,
  size: number = 200
): Promise<string> {
  // In a full implementation, create a small preview image
  return uri;
}

/**
 * Save processed image to cache directory
 */
export async function saveProcessedImage(
  uri: string,
  filename?: string
): Promise<string> {
  try {
    const cacheDir = `${FileSystem.cacheDirectory}processed_images/`;

    // Ensure directory exists
    const dirInfo = await FileSystem.getInfoAsync(cacheDir);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(cacheDir, { intermediates: true });
    }

    const finalFilename = filename || `processed_${Date.now()}.jpg`;
    const destUri = `${cacheDir}${finalFilename}`;

    await FileSystem.copyAsync({
      from: uri,
      to: destUri,
    });

    return destUri;
  } catch (error) {
    console.error('Failed to save processed image:', error);
    throw error;
  }
}

/**
 * Clean up old processed images from cache
 */
export async function cleanupProcessedImages(
  maxAge: number = 7 * 24 * 60 * 60 * 1000 // 7 days
): Promise<void> {
  try {
    const cacheDir = `${FileSystem.cacheDirectory}processed_images/`;
    const dirInfo = await FileSystem.getInfoAsync(cacheDir);

    if (!dirInfo.exists) return;

    const files = await FileSystem.readDirectoryAsync(cacheDir);
    const now = Date.now();

    for (const file of files) {
      const fileUri = `${cacheDir}${file}`;
      const fileInfo = await FileSystem.getInfoAsync(fileUri);

      if ('modificationTime' in fileInfo && fileInfo.modificationTime) {
        const fileAge = now - fileInfo.modificationTime * 1000;
        if (fileAge > maxAge) {
          await FileSystem.deleteAsync(fileUri, { idempotent: true });
        }
      }
    }
  } catch (error) {
    console.error('Failed to cleanup processed images:', error);
  }
}
