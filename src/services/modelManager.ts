/**
 * Model Manager Service
 * Handles downloading, storage, and version management of the LLM model
 * Supports Executorch .pte models for local inference
 */

import * as FileSystem from 'expo-file-system/legacy';
import AsyncStorage from '@react-native-async-storage/async-storage';

const MODEL_STORAGE_KEY = '@srl/model_info';
const MODEL_DIR = `${FileSystem.documentDirectory}models/`;
const MODEL_VERSION = '1.0.0';

// Model configurations
const MODELS = {
  llama: {
    filename: 'llama-3.2-1b-instruct.pte',
    // HuggingFace model URL (example - replace with actual URL)
    downloadUrl: 'https://huggingface.co/software-mansion/react-native-executorch-llama-3.2-1B-instruct/resolve/main/llama-3.2-1b-instruct-rn-executorch.pte',
    sizeBytes: 1400 * 1024 * 1024, // ~1.4GB for the quantized model
  },
  tokenizer: {
    filename: 'tokenizer.bin',
    downloadUrl: 'https://huggingface.co/software-mansion/react-native-executorch-llama-3.2-1B-instruct/resolve/main/tokenizer.bin',
    sizeBytes: 2 * 1024 * 1024, // ~2MB
  },
};

export interface ModelStatus {
  isDownloaded: boolean;
  isDownloading: boolean;
  downloadProgress: number;
  version: string | null;
  error: string | null;
  modelSize: number;
  tokenizerDownloaded: boolean;
}

interface StoredModelInfo {
  version: string;
  downloadedAt: string;
  modelSize: number;
  tokenizerSize: number;
}

interface DownloadProgress {
  model: number;
  tokenizer: number;
  overall: number;
}

class ModelManager {
  private downloadResumable: FileSystem.DownloadResumable | null = null;
  private isDownloading = false;
  private currentProgress: DownloadProgress = { model: 0, tokenizer: 0, overall: 0 };

  /**
   * Get the full path to the model file
   */
  getModelPath(): string {
    return `${MODEL_DIR}${MODELS.llama.filename}`;
  }

  /**
   * Get the full path to the tokenizer file
   */
  getTokenizerPath(): string {
    return `${MODEL_DIR}${MODELS.tokenizer.filename}`;
  }

  /**
   * Get model source URL for react-native-executorch
   * Returns file:// URL that can be used with useLLM hook
   */
  getModelSource(): string {
    return `file://${this.getModelPath()}`;
  }

  /**
   * Get tokenizer source URL for react-native-executorch
   */
  getTokenizerSource(): string {
    return `file://${this.getTokenizerPath()}`;
  }

  /**
   * Check current model status
   */
  async getStatus(): Promise<ModelStatus> {
    try {
      const modelPath = this.getModelPath();
      const tokenizerPath = this.getTokenizerPath();

      const [modelInfo, tokenizerInfo] = await Promise.all([
        FileSystem.getInfoAsync(modelPath),
        FileSystem.getInfoAsync(tokenizerPath),
      ]);

      const modelExists = modelInfo.exists;
      const tokenizerExists = tokenizerInfo.exists;
      const isDownloaded = modelExists && tokenizerExists;

      if (!isDownloaded) {
        return {
          isDownloaded: false,
          isDownloading: this.isDownloading,
          downloadProgress: this.currentProgress.overall,
          version: null,
          error: null,
          modelSize: 0,
          tokenizerDownloaded: tokenizerExists,
        };
      }

      const storedInfo = await this.getStoredModelInfo();

      return {
        isDownloaded: true,
        isDownloading: false,
        downloadProgress: 100,
        version: storedInfo?.version || MODEL_VERSION,
        error: null,
        modelSize: storedInfo?.modelSize || 0,
        tokenizerDownloaded: true,
      };
    } catch (error) {
      console.error('Failed to get model status:', error);
      return {
        isDownloaded: false,
        isDownloading: false,
        downloadProgress: 0,
        version: null,
        error: 'Failed to check model status',
        modelSize: 0,
        tokenizerDownloaded: false,
      };
    }
  }

  /**
   * Download both model and tokenizer with progress callback
   */
  async downloadModel(
    onProgress?: (progress: DownloadProgress) => void
  ): Promise<boolean> {
    if (this.isDownloading) {
      throw new Error('Download already in progress');
    }

    this.isDownloading = true;
    this.currentProgress = { model: 0, tokenizer: 0, overall: 0 };

    try {
      // Ensure model directory exists
      const dirInfo = await FileSystem.getInfoAsync(MODEL_DIR);
      if (!dirInfo.exists) {
        await FileSystem.makeDirectoryAsync(MODEL_DIR, { intermediates: true });
      }

      // Download tokenizer first (smaller file)
      console.log('Downloading tokenizer...');
      await this.downloadFile(
        MODELS.tokenizer.downloadUrl,
        this.getTokenizerPath(),
        (progress) => {
          this.currentProgress.tokenizer = progress;
          this.updateOverallProgress();
          onProgress?.(this.currentProgress);
        }
      );

      // Download model
      console.log('Downloading model...');
      await this.downloadFile(
        MODELS.llama.downloadUrl,
        this.getModelPath(),
        (progress) => {
          this.currentProgress.model = progress;
          this.updateOverallProgress();
          onProgress?.(this.currentProgress);
        }
      );

      // Verify downloads
      const [modelInfo, tokenizerInfo] = await Promise.all([
        FileSystem.getInfoAsync(this.getModelPath()),
        FileSystem.getInfoAsync(this.getTokenizerPath()),
      ]);

      if (!modelInfo.exists || !tokenizerInfo.exists) {
        throw new Error('Download verification failed');
      }

      // Save model info
      await this.saveModelInfo({
        version: MODEL_VERSION,
        downloadedAt: new Date().toISOString(),
        modelSize: 'size' in modelInfo ? (modelInfo.size ?? 0) : 0,
        tokenizerSize: 'size' in tokenizerInfo ? (tokenizerInfo.size ?? 0) : 0,
      });

      this.isDownloading = false;
      this.currentProgress = { model: 100, tokenizer: 100, overall: 100 };
      return true;
    } catch (error) {
      console.error('Model download failed:', error);
      this.isDownloading = false;
      throw error;
    }
  }

  /**
   * Download a single file with progress
   */
  private async downloadFile(
    url: string,
    destPath: string,
    onProgress: (progress: number) => void
  ): Promise<void> {
    const downloadCallback = (downloadProgress: FileSystem.DownloadProgressData) => {
      const progress = downloadProgress.totalBytesExpectedToWrite > 0
        ? (downloadProgress.totalBytesWritten / downloadProgress.totalBytesExpectedToWrite) * 100
        : 0;
      onProgress(progress);
    };

    this.downloadResumable = FileSystem.createDownloadResumable(
      url,
      destPath,
      {},
      downloadCallback
    );

    const result = await this.downloadResumable.downloadAsync();

    if (!result) {
      throw new Error('Download failed - no result returned');
    }

    this.downloadResumable = null;
  }

  /**
   * Update overall progress (weighted by file size)
   */
  private updateOverallProgress(): void {
    const tokenizerWeight = MODELS.tokenizer.sizeBytes / (MODELS.llama.sizeBytes + MODELS.tokenizer.sizeBytes);
    const modelWeight = MODELS.llama.sizeBytes / (MODELS.llama.sizeBytes + MODELS.tokenizer.sizeBytes);

    this.currentProgress.overall =
      this.currentProgress.tokenizer * tokenizerWeight +
      this.currentProgress.model * modelWeight;
  }

  /**
   * Cancel ongoing download
   */
  async cancelDownload(): Promise<void> {
    if (this.downloadResumable) {
      await this.downloadResumable.pauseAsync();
      this.downloadResumable = null;
    }
    this.isDownloading = false;
    this.currentProgress = { model: 0, tokenizer: 0, overall: 0 };
  }

  /**
   * Delete downloaded model and tokenizer
   */
  async deleteModel(): Promise<void> {
    try {
      const modelPath = this.getModelPath();
      const tokenizerPath = this.getTokenizerPath();

      const [modelInfo, tokenizerInfo] = await Promise.all([
        FileSystem.getInfoAsync(modelPath),
        FileSystem.getInfoAsync(tokenizerPath),
      ]);

      if (modelInfo.exists) {
        await FileSystem.deleteAsync(modelPath);
      }

      if (tokenizerInfo.exists) {
        await FileSystem.deleteAsync(tokenizerPath);
      }

      await AsyncStorage.removeItem(MODEL_STORAGE_KEY);
    } catch (error) {
      console.error('Failed to delete model:', error);
      throw error;
    }
  }

  /**
   * Check if a newer model version is available
   */
  async checkForUpdates(): Promise<{
    hasUpdate: boolean;
    currentVersion: string | null;
    latestVersion: string;
  }> {
    const storedInfo = await this.getStoredModelInfo();
    const currentVersion = storedInfo?.version || null;

    // In production, this would fetch from a version API
    const latestVersion = MODEL_VERSION;

    return {
      hasUpdate: currentVersion !== null && currentVersion !== latestVersion,
      currentVersion,
      latestVersion,
    };
  }

  /**
   * Get storage space required for the model (model + tokenizer)
   */
  getRequiredSpace(): number {
    return MODELS.llama.sizeBytes + MODELS.tokenizer.sizeBytes;
  }

  /**
   * Get human readable required space
   */
  getRequiredSpaceReadable(): string {
    const bytes = this.getRequiredSpace();
    const mb = bytes / (1024 * 1024);
    if (mb >= 1000) {
      return `${(mb / 1024).toFixed(1)} GB`;
    }
    return `${Math.round(mb)} MB`;
  }

  /**
   * Check if device has enough storage for model
   */
  async hasEnoughStorage(): Promise<boolean> {
    try {
      const freeSpace = await FileSystem.getFreeDiskStorageAsync();
      // Need at least model size + tokenizer + 200MB buffer
      return freeSpace > this.getRequiredSpace() + 200 * 1024 * 1024;
    } catch {
      return false;
    }
  }

  /**
   * Get stored model information
   */
  private async getStoredModelInfo(): Promise<StoredModelInfo | null> {
    try {
      const json = await AsyncStorage.getItem(MODEL_STORAGE_KEY);
      return json ? JSON.parse(json) : null;
    } catch {
      return null;
    }
  }

  /**
   * Save model information
   */
  private async saveModelInfo(info: StoredModelInfo): Promise<void> {
    await AsyncStorage.setItem(MODEL_STORAGE_KEY, JSON.stringify(info));
  }

  /**
   * Check if model is currently being downloaded
   */
  isCurrentlyDownloading(): boolean {
    return this.isDownloading;
  }

  /**
   * Get current download progress
   */
  getCurrentProgress(): DownloadProgress {
    return { ...this.currentProgress };
  }
}

export const modelManager = new ModelManager();
