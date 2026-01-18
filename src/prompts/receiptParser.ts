/**
 * Receipt Parser Prompt Template
 * Specialized prompts for parsing receipt OCR text with local LLM
 */

export interface ReceiptParserConfig {
  maxTokens: number;
  temperature: number;
}

class ReceiptParserPrompt {
  private systemPrompt: string;
  private defaultConfig: ReceiptParserConfig;

  constructor() {
    this.systemPrompt = `你是一個專業的發票/收據解析助手。你的任務是從OCR掃描的文字中提取結構化的收據資訊。

請嚴格按照以下JSON格式輸出解析結果：
{
  "storeName": "商店名稱",
  "date": "YYYY-MM-DD",
  "items": [
    {
      "name": "品項名稱",
      "quantity": 數量,
      "unitPrice": 單價,
      "totalPrice": 總價
    }
  ],
  "totalAmount": 總金額,
  "category": "分類"
}

分類選項：
- food: 餐飲
- groceries: 日用品/超市
- transport: 交通
- entertainment: 娛樂
- shopping: 購物
- medical: 醫療
- other: 其他

注意事項：
1. 日期格式必須是 YYYY-MM-DD
2. 所有金額必須是數字，不要包含貨幣符號
3. 如果無法辨識某個欄位，使用合理的預設值
4. 品項名稱要簡潔明確
5. 只輸出JSON，不要有其他文字`;

    this.defaultConfig = {
      maxTokens: 1024,
      temperature: 0.1,
    };
  }

  /**
   * Build the full prompt for receipt parsing
   */
  buildPrompt(ocrText: string): string {
    return `${this.systemPrompt}

以下是OCR掃描的收據內容，請解析並以JSON格式輸出：

---
${ocrText}
---

JSON輸出：`;
  }

  /**
   * Build prompt with specific language instruction
   */
  buildPromptWithLanguage(ocrText: string, language: 'zh-TW' | 'en'): string {
    const languageInstruction =
      language === 'zh-TW'
        ? '收據內容為繁體中文，請用繁體中文輸出品項名稱。'
        : 'The receipt is in English. Please output item names in English.';

    return `${this.systemPrompt}

${languageInstruction}

以下是OCR掃描的收據內容，請解析並以JSON格式輸出：

---
${ocrText}
---

JSON輸出：`;
  }

  /**
   * Get the default configuration for LLM inference
   */
  getConfig(): ReceiptParserConfig {
    return { ...this.defaultConfig };
  }

  /**
   * Build a shorter prompt for low-memory scenarios
   */
  buildCompactPrompt(ocrText: string): string {
    return `Parse this receipt to JSON with: storeName, date (YYYY-MM-DD), items (name, quantity, unitPrice, totalPrice), totalAmount, category (food/groceries/transport/entertainment/shopping/medical/other)

Receipt:
${ocrText.slice(0, 1000)}

JSON:`;
  }

  /**
   * Build prompt for re-parsing with hints
   */
  buildRepairPrompt(
    ocrText: string,
    previousResult: string,
    errorHint: string
  ): string {
    return `${this.systemPrompt}

之前的解析結果有問題：${errorHint}

請重新解析以下收據內容：

---
${ocrText}
---

之前的錯誤輸出：
${previousResult}

請修正並輸出正確的JSON：`;
  }

  /**
   * Extract and validate JSON from LLM response
   */
  parseResponse(response: string): object | null {
    try {
      // Try to find JSON in response
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (!jsonMatch) return null;

      const parsed = JSON.parse(jsonMatch[0]);

      // Basic validation
      if (typeof parsed.storeName !== 'string') return null;
      if (!Array.isArray(parsed.items)) return null;

      return parsed;
    } catch {
      return null;
    }
  }
}

export const receiptParserPrompt = new ReceiptParserPrompt();
