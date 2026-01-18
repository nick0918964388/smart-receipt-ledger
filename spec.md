Smart Receipt Ledger (SRL) 智慧型在地化發票帳本 — 技術規格書
1. 專案目標
開發一款無需聯網、具備高度隱私、反應敏捷的 iOS App。透過手機端本地 LLM 辨識發票明細，並將消費數據視覺化為 S-Curve 曲線，協助使用者精確掌握預算執行進度。

2. 系統架構 (System Architecture)
採用 React Native + Expo 為核心，並透過原生模組橋接（Native Modules）實現高效能的本地 AI 推理。

前端層： React Native (Expo) 提供 UI 交互。

辨識層 (Local AI Pipeline)： 1. OCR 引擎： 使用 iOS 原生 Vision Framework (完全在地化，免費且快)。 2. LLM 解析： 透過 Executorch 或 MLC LLM 跑 Llama-3.2-1B-Instruct 4-bit 量化模型。

儲存層： expo-sqlite (本地關聯式資料庫)。

分析層： 數據聚合引擎，產出 S-Curve 消費趨勢。

3. 功能需求 (Functional Requirements)
3.1 影像捕捉與辨識 (Local AI Scanning)
相機掃描： 支援自動對焦、補光燈，並在捕捉後自動進行透視矯正與灰階處理。

在地化 OCR： 提取發票上的原始文字塊（Text Blocks）。

本地 LLM 解析： * 輸入：OCR 原始文字。

輸出：結構化 JSON（包含日期、店名、品項清單、單價、總金額）。

註：完全不需調用外部 API，保護個人消費隱私。

3.2 資料管理 (Data Management)
即時修正： 辨識完成後顯示預覽介面，允許使用者手動修正錯誤。

多維度分類： 支援設定「必要支出」、「慾望支出」等標籤。

歷史檢索： 提供類似 SQL 的進階篩選功能（按時間、店名、金額範圍）。

3.3 預算與 S-Curve 分析 (Analytics)
預算設定： 使用者設定每月預算上限。

S-Curve 視覺化： * Baseline (BCWS)： 預定的平均消費進度線。

Actual Cost (ACWP)： 實際掃描發票後產生的累積消費曲線。

預警功能： 當實際曲線斜率過大（消費過快）時發出提醒。

4. 技術規格 (Technical Specifications)
4.1 開發環境與框架
Framework: Expo (Managed Workflow with Development Builds).

Language: TypeScript.

OCR: expo-vision-camera + Apple Vision Framework.

LLM Engine: react-native-executorch (用於執行 .pte 格式模型)。

Model: Llama-3.2-1B-Instruct-Q4_K (約 700MB)。

4.2 資料庫 Schema 設計
由於你熟悉 Db2，這裡設計標準的 3NF 關聯表：

SQL

-- 消費主檔
CREATE TABLE receipts (
    uuid TEXT PRIMARY KEY,
    store_name TEXT NOT NULL,
    total_amount DECIMAL(10,2) NOT NULL,
    transaction_date DATE NOT NULL,
    category_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 消費明細
CREATE TABLE receipt_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    receipt_uuid TEXT,
    item_name TEXT,
    unit_price DECIMAL(10,2),
    quantity INTEGER,
    FOREIGN KEY(receipt_uuid) REFERENCES receipts(uuid)
);
5. UI/UX 設計與操作流程
5.1 畫面規劃
儀表板 (Dashboard)： 頂部顯示本月累積總額，中心為 S-Curve 圖表，下方為最近掃描紀錄。

掃描器 (Scanner)： 沉浸式相機介面，底部設有閃光燈開關。

驗證頁 (Review)： 分離式列表，左側顯示原始圖片，右側顯示 LLM 解析出的 JSON 編輯表單。

設定 (Settings)： 包含「模型管理」（下載/更新 Llama 模型）與「預算管理」。

6. 關鍵技術挑戰與解決方案 (Non-Functional Requirements)
效能優化： 模型冷啟動時間需控制在 3 秒內。解決方案：App 啟動時預加載模型至記憶體。

記憶體管理： iOS 會殺掉佔用超過 2GB 的 App。解決方案：使用 4-bit 量化模型，並在 LLM 推理時暫時關閉非必要 UI 渲染。

模型體積： 700MB 的模型不宜直接放入 App Store 包中。解決方案：首次執行時透過 HTTPS 自主下載模型文件至 FileSystem.documentDirectory。

7. 部署與分發方案 (For Self-Use)
打包工具： Expo EAS Build。
