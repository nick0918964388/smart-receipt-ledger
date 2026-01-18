# 離線 AI 辨識模組開發計劃

## 目標
實現完全離線的發票辨識功能：
- **OCR**: iOS Vision Framework (本地、免費)
- **LLM**: react-native-executorch + Llama-3.2-1B-Instruct (本地)
- **開發模式**: Development Build（非 Expo Go）

---

## 開發環境設定

### 為什麼使用 Development Build？
本計劃需要自定義原生模組（iOS Vision OCR + Executorch），這些無法在 Expo Go 中運行。
Development Build 提供與 Expo Go 相同的開發體驗（Hot Reload、錯誤提示等），但支援原生模組。

### 初始設定步驟
```bash
# 1. 安裝 expo-dev-client
npx expo install expo-dev-client

# 2. 產生原生專案檔案
npx expo prebuild

# 3. 在 iOS 模擬器或實機上編譯運行
npx expo run:ios

# 或使用 Xcode 開啟專案
open ios/SmartReceiptLedger.xcworkspace
```

### 日常開發流程
```bash
# 啟動開發伺服器（與 Expo Go 相同）
npx expo start --dev-client

# 如果修改了原生程式碼，需重新編譯
npx expo run:ios
```

---

## 架構概覽

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   Camera/Image  │ ──▶ │  iOS Vision OCR │ ──▶ │  Executorch LLM │
│                 │     │  (Native Module) │     │  (RN Executorch) │
└─────────────────┘     └─────────────────┘     └─────────────────┘
                              │                        │
                              ▼                        ▼
                        Raw Text (日/中/英)      Parsed Receipt JSON
```

---

## 第一部分：iOS Vision OCR Native Module

### 1.1 建立 Expo Local Module
```bash
npx create-expo-module@latest --local modules/vision-ocr
```

### 1.2 模組結構
```
modules/vision-ocr/
├── expo-module.config.json
├── index.ts                    # JavaScript API
├── src/
│   └── VisionOcrModule.ts      # TypeScript 定義
└── ios/
    ├── VisionOcrModule.swift   # 主要模組定義
    └── TextRecognizer.swift    # Vision Framework 封裝
```

### 1.3 iOS Vision OCR 實現 (Swift)

**VisionOcrModule.swift**
```swift
import ExpoModulesCore
import Vision

public class VisionOcrModule: Module {
  public func definition() -> ModuleDefinition {
    Name("VisionOcr")

    AsyncFunction("recognizeText") { (imageUri: String, languages: [String]) -> [String: Any] in
      return try await self.performOCR(imageUri: imageUri, languages: languages)
    }

    Function("getSupportedLanguages") { () -> [String] in
      return VNRecognizeTextRequest.supportedRecognitionLanguages(
        for: .accurate, revision: VNRecognizeTextRequestRevision3
      )
    }
  }

  private func performOCR(imageUri: String, languages: [String]) async throws -> [String: Any] {
    // 1. 載入圖片
    // 2. 建立 VNRecognizeTextRequest
    // 3. 設定語言 (ja, zh-Hant, zh-Hans, en)
    // 4. 執行辨識
    // 5. 回傳結果
  }
}
```

### 1.4 支援的語言
- `ja` - 日文
- `zh-Hant` - 繁體中文
- `zh-Hans` - 簡體中文
- `en` - 英文

---

## 第二部分：LLM 整合 (react-native-executorch)

### 2.1 安裝套件
```bash
npx expo install react-native-executorch
```

### 2.2 模型下載
使用 Llama-3.2-1B-Instruct 4-bit 量化模型 (約 700MB)
- 格式：`.pte` (ExecuTorch serialized model)
- 來源：HuggingFace 或 Meta 官方

### 2.3 JavaScript API
```typescript
import { useLLM } from 'react-native-executorch';

const { generate, isReady } = useLLM({
  modelSource: 'file://path/to/llama-3.2-1b.pte',
  tokenizerSource: 'file://path/to/tokenizer.bin',
});

const result = await generate(prompt, { maxTokens: 1024 });
```

---

## 第三部分：服務層整合

### 3.1 更新 OCR Service (`src/services/ocr.ts`)
```typescript
import VisionOcr from '../modules/vision-ocr';

class OCRService {
  async recognizeText(imageUri: string): Promise<OCRResult> {
    // 使用原生 Vision Framework
    const result = await VisionOcr.recognizeText(imageUri, ['ja', 'zh-Hant', 'en']);
    return {
      success: true,
      text: result.text,
      confidence: result.confidence,
    };
  }
}
```

### 3.2 更新 LLM Service (`src/services/llm.ts`)
```typescript
import { useLLM } from 'react-native-executorch';

class LLMService {
  private llm: ReturnType<typeof useLLM>;

  async parseReceiptText(ocrText: string): Promise<LLMResponse> {
    const prompt = receiptParserPrompt.buildPrompt(ocrText);
    const response = await this.llm.generate(prompt);
    return this.parseJSONResponse(response);
  }
}
```

---

## 第四部分：模型管理

### 4.1 更新 ModelManager
- 下載 Llama-3.2-1B .pte 模型
- 下載 tokenizer.bin
- 驗證模型完整性
- 管理模型版本

### 4.2 模型來源
優先使用 HuggingFace 上預先轉換好的 .pte 模型：
- `nickyinluo/llama-3.2-1b-instruct-executorch` (假設)
- 或自行使用 ExecuTorch 工具轉換

---

## 實施步驟

### Phase 0: Development Build 環境設定 ✅ 已完成
- [x] 安裝 expo-dev-client (`npx expo install expo-dev-client`)
- [x] 更新 app.json 加入 expo-dev-client plugin
- [x] 執行 `npx expo prebuild` 產生 ios/ 目錄
- [ ] 執行 `npx expo run:ios` 確認基本編譯成功 (需在 macOS 上執行)
- [ ] 確認 Hot Reload 正常運作 (需在 macOS 上執行)

### Phase 1: iOS Vision OCR Module ✅ 已完成
- [x] 建立 Expo local module 結構 (`modules/vision-ocr/`)
- [x] 實現 VisionOcrModule.swift (使用 Expo Modules API)
- [x] 建立 TypeScript 類型定義 (index.ts)
- [x] 更新 ocr.ts 服務使用原生模組 (含 fallback 到 Google Vision)
- [ ] 重新編譯並測試日文/中文/英文辨識 (需在 macOS 上執行)

### Phase 2: LLM Integration ✅ 已完成
- [x] 安裝 react-native-executorch
- [x] 更新 modelManager.ts 下載 .pte 模型和 tokenizer
- [x] 更新 llm.ts 使用 Executorch 進行本地推理
- [x] 建立 LLMContext.tsx Provider 組件
- [ ] 重新編譯並測試發票解析功能 (需在 macOS 上執行)

### Phase 3: 整合測試與優化 (待執行)
- [ ] 端到端測試：拍照 → OCR → LLM → 儲存
- [ ] 離線模式測試（關閉網路）
- [ ] 效能優化（記憶體、推理速度）
- [ ] 錯誤處理與 fallback 機制

---

## 已完成的檔案修改

| 檔案 | 修改類型 | 狀態 | 說明 |
|-----|---------|------|------|
| `app.json` | 修改 | ✅ | 加入 expo-dev-client plugin |
| `package.json` | 修改 | ✅ | 加入 expo-dev-client, react-native-executorch |
| `ios/` | 自動產生 | ✅ | prebuild 產生的原生專案 |
| `modules/vision-ocr/` | 新建 | ✅ | Expo 原生模組目錄 |
| `modules/vision-ocr/index.ts` | 新建 | ✅ | TypeScript API 定義 |
| `modules/vision-ocr/ios/VisionOcrModule.swift` | 新建 | ✅ | iOS Vision Framework 整合 |
| `src/services/ocr.ts` | 修改 | ✅ | 支援原生 Vision OCR + Google Vision fallback |
| `src/services/llm.ts` | 修改 | ✅ | 使用 Executorch 本地推理 |
| `src/services/modelManager.ts` | 修改 | ✅ | 下載 .pte 模型和 tokenizer |
| `src/contexts/LLMContext.tsx` | 新建 | ✅ | LLM Provider 組件 |

---

## 現有程式碼分析

### 已存在的檔案
1. **ios/VisionOCR/** - 已有基本的 Vision OCR 原生模組（使用舊版 RCTBridgeModule）
2. **src/services/ocr.ts** - 目前使用 Google Cloud Vision API，需改為原生
3. **src/services/llm.ts** - 已有 mock 實現，需整合 Executorch
4. **src/services/modelManager.ts** - 已有模型管理框架，需更新下載邏輯

### 需要的改進
1. 將 VisionOCR 從舊版 RCTBridgeModule 遷移到 Expo Modules API
2. 更新 OCR service 使用原生模組
3. 整合 react-native-executorch 進行本地 LLM 推理

---

## 驗證方法

1. **OCR 測試**：拍攝日文發票，確認文字正確辨識
2. **LLM 測試**：確認 OCR 結果能正確解析為 JSON
3. **完整流程**：從拍照到儲存的完整測試
4. **離線測試**：關閉網路確認完全離線運作

---

## 注意事項

### Development Build 相關
1. **首次編譯較慢**：第一次 `npx expo run:ios` 需要編譯原生程式碼，約需 5-10 分鐘
2. **原生程式碼修改**：修改 Swift/Objective-C 後需重新執行 `npx expo run:ios`
3. **JavaScript 修改**：修改 JS/TS 程式碼仍支援 Hot Reload，無需重新編譯
4. **ios/ 目錄管理**：可加入 `.gitignore`，每次用 `npx expo prebuild` 重新產生

### 技術限制
1. **模型大小**：Llama-3.2-1B 約 700MB，需提供下載進度指示
2. **iOS 版本**：Vision Framework 進階 OCR 需要 iOS 13+
3. **記憶體需求**：LLM 推理需要較多記憶體，建議 iPhone 12+ (4GB RAM)
4. **首次啟動**：模型載入需要時間，建議顯示載入畫面

### 開發建議
1. 使用實機測試 LLM 效能（模擬器較慢）
2. 開發時可用 mock 資料加速迭代
3. 保留 Google Cloud Vision API 作為 fallback 選項

---

## 參考資源

- [Expo Development Builds](https://docs.expo.dev/develop/development-builds/introduction/)
- [Expo Modules API](https://docs.expo.dev/modules/get-started/)
- [iOS Vision Framework](https://developer.apple.com/documentation/vision/vnrecognizetextrequest)
- [react-native-executorch](https://docs.swmansion.com/react-native-executorch/)
- [ExecuTorch Llama iOS](https://docs.pytorch.org/executorch/0.5/llm/llama-demo-ios.html)

---

## 快速開始 (Quick Start)

```bash
# Step 1: 安裝 Development Build 依賴
npx expo install expo-dev-client

# Step 2: 產生原生專案
npx expo prebuild

# Step 3: 編譯並運行 (首次約需 5-10 分鐘)
npx expo run:ios

# 之後的日常開發
npx expo start --dev-client
```

完成 Phase 0 後，即可開始實作 Vision OCR 模組。

---

## 實作進度摘要

**最後更新時間**: 2026-01-18

### 已完成項目
1. ✅ **Phase 0**: Development Build 環境設定
   - expo-dev-client 已安裝
   - app.json 已更新
   - ios/ 目錄已產生

2. ✅ **Phase 1**: iOS Vision OCR Module
   - `modules/vision-ocr/` 完整模組結構
   - VisionOcrModule.swift 使用 Expo Modules API
   - 支援日文、繁體中文、簡體中文、英文 OCR
   - ocr.ts 已更新，支援 Vision + Google Vision fallback

3. ✅ **Phase 2**: LLM Integration
   - react-native-executorch 已安裝
   - modelManager.ts 支援下載 .pte 模型
   - llm.ts 支援本地 LLM 推理
   - LLMContext.tsx 提供 React context

### 待完成項目 (需在 macOS 上執行)
- [ ] 執行 `pod install` 安裝 CocoaPods 依賴
- [ ] 執行 `npx expo run:ios` 編譯 iOS 應用
- [ ] 測試 Vision OCR 功能
- [ ] 測試 LLM 推理功能
- [ ] 進行 Phase 3 整合測試

### 下一步
在 macOS 上執行以下命令完成編譯：
```bash
cd ios && pod install && cd ..
npx expo run:ios
```
