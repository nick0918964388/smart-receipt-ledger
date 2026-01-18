# Smart Receipt Ledger (SRL)

智慧發票記帳本 - 一款完全離線運作的 iOS App，使用本地 AI 辨識發票內容並以 S-Curve 視覺化消費趨勢。

## 功能特色

- 📷 **智慧掃描**: 使用相機掃描發票，自動辨識內容
- 🤖 **本地 AI 解析**: 使用本地 LLM (Llama-3.2-1B) 解析發票明細
- 📊 **S-Curve 視覺化**: 以 S-Curve 圖表呈現消費趨勢與預算對比
- 🔒 **完全離線**: 所有資料處理皆在本地進行，保護您的隱私
- 💰 **預算管理**: 設定月預算，追蹤消費進度

## 技術棧

- **框架**: React Native + Expo (TypeScript)
- **導航**: Expo Router (file-based routing)
- **資料庫**: expo-sqlite
- **OCR**: iOS Vision Framework (Native Module)
- **AI**: Executorch (Llama-3.2-1B)
- **圖表**: react-native-chart-kit

## 快速開始

### 環境需求

- Node.js 18+
- Expo CLI
- iOS 14+ (模擬器或實機)
- Xcode 14+ (用於開發模式)

### 安裝步驟

```bash
# 1. 安裝依賴
npm install

# 2. 啟動開發伺服器
npx expo start

# 3. 在 iOS 模擬器或實機上運行
# 按 'i' 開啟 iOS 模擬器
# 或掃描 QR Code 在實機上運行
```

### 建置開發版本 (需要 Native Module)

由於本專案使用 iOS Native Module (Vision Framework)，需要建置開發版本：

```bash
# 建置 iOS 開發版本
npx expo prebuild --platform ios
npx expo run:ios
```

## 專案結構

```
smart-receipt-ledger/
├── app/                      # 頁面路由 (Expo Router)
│   ├── (tabs)/              # Tab 導航頁面
│   │   ├── index.tsx        # Dashboard (儀表板)
│   │   ├── scanner.tsx      # Scanner (掃描器)
│   │   └── settings.tsx     # Settings (設定)
│   ├── review.tsx           # Review Page (發票確認)
│   └── _layout.tsx          # Root Layout
├── src/
│   ├── components/          # UI 元件
│   │   ├── SCurveChart.tsx  # S-Curve 圖表
│   │   ├── ReceiptCard.tsx  # 發票卡片
│   │   ├── StatCard.tsx     # 統計卡片
│   │   ├── ItemEditor.tsx   # 品項編輯器
│   │   └── CategoryPicker.tsx # 分類選擇器
│   ├── services/            # 服務層
│   │   ├── database.ts      # 資料庫服務
│   │   ├── ocr.ts           # OCR 服務
│   │   ├── llm.ts           # LLM 服務
│   │   ├── modelManager.ts  # 模型管理
│   │   ├── analytics.ts     # 分析服務
│   │   └── notifications.ts # 通知服務
│   ├── types/               # TypeScript 型別
│   ├── prompts/             # LLM Prompt 模板
│   ├── contexts/            # React Context
│   ├── hooks/               # Custom Hooks
│   ├── constants/           # 常數定義
│   └── utils/               # 工具函式
├── ios/
│   └── VisionOCR/           # iOS Native Module
└── assets/                  # 靜態資源
```

## 功能說明

### 掃描發票

1. 點擊「掃描」Tab
2. 將發票對準相機框內
3. 按下快門按鈕拍照
4. 確認照片後，系統會自動進行 OCR 和 AI 解析
5. 在確認頁面檢查並編輯解析結果
6. 儲存發票

### S-Curve 圖表

S-Curve 圖表顯示兩條曲線：
- **灰色 (計畫)**: 基於預算的預期消費曲線
- **藍色 (實際)**: 實際累積消費

這種視覺化方式可以幫助您：
- 一眼看出消費是否超前或落後於預算
- 預測月底可能的總支出
- 及時調整消費習慣

### 預算管理

在「設定」頁面可以：
- 設定每月預算
- 下載/管理 AI 模型
- 清除資料

## AI 模型

本 App 使用 Llama-3.2-1B 模型進行發票解析：

- **模型大小**: ~700MB
- **首次使用**: 需要下載模型 (僅一次)
- **離線運作**: 下載後無需網路連線
- **隱私保護**: 所有推理在本地進行

## 開發指南

### 新增分類

編輯 `app/review.tsx` 中的 `DEFAULT_CATEGORIES` 陣列。

### 修改 Prompt

編輯 `src/prompts/receiptParser.ts` 中的 prompt 模板。

### 自訂 S-Curve 分佈

編輯 `src/services/analytics.ts` 中的 `calculateSCurveDistribution` 方法。

## 注意事項

- **iOS 限定**: 目前僅支援 iOS，因為使用了 Vision Framework
- **開發版本**: 需要使用 Expo Development Build，不支援 Expo Go
- **模型大小**: 首次下載模型需要約 700MB 儲存空間
- **記憶體**: AI 推理時需要約 2GB 記憶體

## License

MIT
