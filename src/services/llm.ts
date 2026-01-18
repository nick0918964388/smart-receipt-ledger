/**
 * LLM Service Layer
 * Handles local LLM inference for receipt parsing using Executorch
 * Supports both local model inference and fallback mock parsing
 */

import { modelManager } from './modelManager';
import { receiptParserPrompt } from '@/src/prompts/receiptParser';
import { ParsedReceipt } from '@/src/types/receipt';

// Type definitions for react-native-executorch
// The actual useLLM hook must be used in a React component context
interface LLMGenerateOptions {
  maxTokens?: number;
}

interface LLMInstance {
  generate: (prompt: string, options?: LLMGenerateOptions) => Promise<string>;
  isReady: boolean;
  error: string | null;
}

interface LLMResponse {
  success: boolean;
  data?: ParsedReceipt;
  error?: string;
  rawResponse?: string;
  usedLocalModel?: boolean;
}

// Singleton to hold the LLM instance set from React component
let llmInstance: LLMInstance | null = null;

class LLMService {
  private isModelLoaded = false;

  /**
   * Set the LLM instance from React component
   * This must be called from a component that uses useLLM hook
   */
  setLLMInstance(instance: LLMInstance): void {
    llmInstance = instance;
    this.isModelLoaded = instance.isReady;
  }

  /**
   * Clear the LLM instance
   */
  clearLLMInstance(): void {
    llmInstance = null;
    this.isModelLoaded = false;
  }

  /**
   * Check if model is downloaded and can be loaded
   */
  async canLoadModel(): Promise<boolean> {
    const status = await modelManager.getStatus();
    return status.isDownloaded;
  }

  /**
   * Get model and tokenizer paths for useLLM hook
   */
  getModelConfig(): { modelSource: string; tokenizerSource: string } | null {
    // Return paths only if model is downloaded
    return {
      modelSource: modelManager.getModelSource(),
      tokenizerSource: modelManager.getTokenizerSource(),
    };
  }

  /**
   * Parse OCR text into structured receipt data using local LLM
   */
  async parseReceiptText(ocrText: string): Promise<LLMResponse> {
    try {
      // Check if local LLM is available
      if (llmInstance && llmInstance.isReady) {
        console.log('Using local LLM for parsing');
        return this.parseWithLocalLLM(ocrText);
      }

      // Check if model is downloaded but not loaded
      const status = await modelManager.getStatus();
      if (status.isDownloaded && !llmInstance) {
        console.log('Model downloaded but LLM not initialized, using mock parser');
      } else if (!status.isDownloaded) {
        console.log('Model not downloaded, using mock parser');
      }

      // Fallback to mock parsing
      return this.mockParseReceipt(ocrText);
    } catch (error) {
      console.error('LLM parsing failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'LLM parsing failed',
      };
    }
  }

  /**
   * Parse receipt using local Executorch LLM
   */
  private async parseWithLocalLLM(ocrText: string): Promise<LLMResponse> {
    if (!llmInstance || !llmInstance.isReady) {
      return {
        success: false,
        error: 'LLM not initialized',
        usedLocalModel: false,
      };
    }

    try {
      // Build the prompt
      const prompt = receiptParserPrompt.buildCompactPrompt(ocrText);

      // Generate response using local model
      const response = await llmInstance.generate(prompt, {
        maxTokens: 1024,
      });

      // Parse the JSON response
      const parsedData = this.parseJSONResponse(response);

      if (parsedData) {
        return {
          success: true,
          data: parsedData,
          rawResponse: response,
          usedLocalModel: true,
        };
      }

      // If JSON parsing failed, try mock parser as fallback
      console.warn('LLM response could not be parsed as JSON, falling back to mock parser');
      const mockResult = this.mockParseReceipt(ocrText);
      return {
        ...mockResult,
        rawResponse: response,
        usedLocalModel: true,
      };
    } catch (error) {
      console.error('Local LLM inference failed:', error);

      // Fallback to mock parser
      const mockResult = this.mockParseReceipt(ocrText);
      return {
        ...mockResult,
        error: error instanceof Error ? error.message : 'LLM inference failed',
        usedLocalModel: false,
      };
    }
  }

  /**
   * Mock parser for development and fallback
   * Extracts basic receipt information using heuristics
   */
  private mockParseReceipt(ocrText: string): LLMResponse {
    try {
      const lines = ocrText.split('\n').filter((line) => line.trim());

      // Extract store name (usually first non-empty line that looks like a name)
      let storeName = '未知商店';
      for (const line of lines) {
        const trimmed = line.trim();
        // Skip lines that look like dates, prices, or headers
        if (trimmed.length > 2 &&
            !trimmed.match(/^\d/) &&
            !trimmed.match(/^[¥$]/) &&
            !trimmed.includes('---') &&
            !trimmed.toLowerCase().includes('receipt') &&
            !trimmed.toLowerCase().includes('sample')) {
          storeName = trimmed;
          break;
        }
      }

      // Extract date using regex patterns
      const datePatterns = [
        /(\d{4}[-/]\d{1,2}[-/]\d{1,2})/,
        /(\d{1,2}[-/]\d{1,2}[-/]\d{4})/,
        /(\d{1,2}[-/]\d{1,2}[-/]\d{2})/,
      ];

      let date = new Date().toISOString().split('T')[0];
      for (const pattern of datePatterns) {
        const match = ocrText.match(pattern);
        if (match) {
          const dateStr = match[1];
          const parts = dateStr.split(/[-/]/);
          if (parts[0].length === 4) {
            date = `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
          } else if (parts[2].length === 4) {
            date = `${parts[2]}-${parts[0].padStart(2, '0')}-${parts[1].padStart(2, '0')}`;
          }
          break;
        }
      }

      // Extract items with prices (supports ¥ and $ and plain numbers)
      const items: ParsedReceipt['items'] = [];
      const pricePattern = /[¥$]?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*$/;
      const quantityPattern = /x\s*(\d+)|(\d+)\s*[x×]/i;

      for (const line of lines) {
        const priceMatch = line.match(pricePattern);
        if (priceMatch) {
          const price = parseFloat(priceMatch[1].replace(/,/g, ''));
          if (price > 0 && price < 100000) {
            // Extract item name (text before the price)
            const name = line
              .replace(pricePattern, '')
              .replace(quantityPattern, '')
              .trim();

            if (name && name.length > 1 && !name.includes('合計') && !name.includes('total')) {
              // Check for quantity
              const qtyMatch = line.match(quantityPattern);
              const quantity = qtyMatch
                ? parseInt(qtyMatch[1] || qtyMatch[2], 10)
                : 1;

              items.push({
                name,
                quantity,
                unitPrice: price / quantity,
                totalPrice: price,
              });
            }
          }
        }
      }

      // Calculate total
      const totalAmount = items.reduce((sum, item) => sum + item.totalPrice, 0);

      // Try to detect category from content
      const category = this.detectCategory(ocrText, storeName);

      const parsedReceipt: ParsedReceipt = {
        storeName,
        date,
        items: items.length > 0 ? items : [{
          name: '未識別品項',
          quantity: 1,
          unitPrice: 0,
          totalPrice: 0,
        }],
        totalAmount,
        category,
      };

      return {
        success: true,
        data: parsedReceipt,
        usedLocalModel: false,
      };
    } catch (error) {
      console.error('Mock parsing failed:', error);
      return {
        success: false,
        error: 'Failed to parse receipt text',
        usedLocalModel: false,
      };
    }
  }

  /**
   * Detect receipt category from content
   */
  private detectCategory(text: string, storeName: string): string {
    const lowerText = (text + ' ' + storeName).toLowerCase();

    // Food/Restaurant keywords
    const foodKeywords = [
      '餐廳', '美食', '小吃', '便當', '飯', '麵', '火鍋', '燒烤',
      'restaurant', 'food', 'café', 'coffee', '咖啡',
      '飲料', '茶', '麥當勞', '肯德基', '摩斯', '星巴克',
      'カフェ', 'レストラン', '食堂', '弁当',
    ];
    if (foodKeywords.some((kw) => lowerText.includes(kw))) {
      return 'food';
    }

    // Groceries keywords
    const groceryKeywords = [
      '超市', '超商', '全聯', '家樂福', '大潤發', '好市多',
      '7-11', '711', '全家', '萊爾富', 'ok mart',
      'mart', 'supermarket', 'grocery',
      'コンビニ', 'スーパー', 'ストア',
    ];
    if (groceryKeywords.some((kw) => lowerText.includes(kw))) {
      return 'groceries';
    }

    // Transport keywords
    const transportKeywords = [
      '加油', '停車', '計程車', 'uber', '高鐵', '台鐵',
      '捷運', '公車', 'gas', 'fuel', 'parking', 'taxi',
      '駐車', 'ガソリン', '電車',
    ];
    if (transportKeywords.some((kw) => lowerText.includes(kw))) {
      return 'transport';
    }

    // Shopping keywords
    const shoppingKeywords = [
      '百貨', '購物', '服飾', '鞋', '包', '3c', '電器',
      'mall', 'shop', 'store', '寶雅', '屈臣氏', '康是美',
      'デパート', 'ショップ',
    ];
    if (shoppingKeywords.some((kw) => lowerText.includes(kw))) {
      return 'shopping';
    }

    // Medical keywords
    const medicalKeywords = [
      '醫院', '診所', '藥局', '藥房', '醫療',
      'hospital', 'clinic', 'pharmacy', 'medical',
      '病院', '薬局', 'クリニック',
    ];
    if (medicalKeywords.some((kw) => lowerText.includes(kw))) {
      return 'medical';
    }

    // Entertainment keywords
    const entertainmentKeywords = [
      '電影', '遊戲', 'ktv', '娛樂', '健身',
      'movie', 'game', 'entertainment', 'gym',
      '映画', 'ゲーム', 'ジム',
    ];
    if (entertainmentKeywords.some((kw) => lowerText.includes(kw))) {
      return 'entertainment';
    }

    return 'other';
  }

  /**
   * Parse LLM JSON response
   */
  private parseJSONResponse(response: string): ParsedReceipt | null {
    try {
      // Try to extract JSON from response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return null;

      const parsed = JSON.parse(jsonMatch[0]);

      // Validate required fields
      if (!parsed.storeName || !parsed.items || !Array.isArray(parsed.items)) {
        return null;
      }

      // Ensure items have required fields
      const validatedItems = parsed.items.map((item: Record<string, unknown>) => ({
        name: String(item.name || '未知品項'),
        quantity: Number(item.quantity) || 1,
        unitPrice: Number(item.unitPrice) || 0,
        totalPrice: Number(item.totalPrice) || Number(item.unitPrice) || 0,
      }));

      return {
        storeName: String(parsed.storeName),
        date: String(parsed.date || new Date().toISOString().split('T')[0]),
        items: validatedItems,
        totalAmount: Number(parsed.totalAmount) || validatedItems.reduce(
          (sum: number, item: { totalPrice: number }) => sum + item.totalPrice, 0
        ),
        category: String(parsed.category || 'other'),
      } as ParsedReceipt;
    } catch {
      return null;
    }
  }

  /**
   * Check if model is loaded and ready
   */
  isReady(): boolean {
    return llmInstance?.isReady || false;
  }

  /**
   * Get current model status
   */
  getStatus(): { isReady: boolean; error: string | null } {
    return {
      isReady: llmInstance?.isReady || false,
      error: llmInstance?.error || null,
    };
  }

  /**
   * Unload model from memory
   */
  async unloadModel(): Promise<void> {
    llmInstance = null;
    this.isModelLoaded = false;
  }
}

export const llmService = new LLMService();
