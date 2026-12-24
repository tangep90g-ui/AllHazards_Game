# AllHazards v2.0：大新竹大量傷病患 3D 應變模擬系統

[![Version](https://img.shields.io/badge/Version-2.0.0-06b6d4?style=for-the-badge)](https://github.com/tangep90g-ui/AllHazards_Game/releases)
[![Vite](https://img.shields.io/badge/Vite-B73BFE?style=for-the-badge&logo=vite&logoColor=FFD62E)](https://vitejs.dev/)
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://reactjs.org/)
[![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)

## 專案簡介

**AllHazards v2.0** 是一款結合 **Three.js 360° 真 3D 災害現場**、**ICS 事故指揮系統四大專精角色**與**「專業戰術版 ↔ 民眾白話版」即時雙介面切換**的大量傷病患（MCI）應變訓練平台，並完整導入大新竹地區（新竹市 10 大分隊 `91/92` 雙車、新竹縣與苗栗縣跨轄支援、大新竹 5 家急救責任醫院）真實編制。

- **標準作業程序手冊 (PDF)**：`docs/AllHazards_MCI_SOP_v2.pdf`

### v2.0 核心特色
1. **Three.js 真 3D 自由視角路口舞台**：支援手指／滑鼠 360° 旋轉俯仰與縮放、日夜光影切換、冒煙起火事故熱區、立體四色檢傷地墊、動態急救救護員與閃燈進出集結格的 3D 台灣 119 救護車。
2. **四大 ICS 角色專精玩法（AI 隊友即時協作）**：開局可選擇扮演 **檢傷官、處置官、後送官、現場指揮官**，消除繁瑣分頁切換，並支援結算後「同一場事故換角色重玩」。
3. **START 暨 10s TST 臨床擬真**：微血管充填時間（CRT 實際秒數）與大出血觀察、無呼吸先暢通呼吸道分支、止血帶救命處置（LSI）、潛伏內出血休克惡化與重行檢傷（Re-Triage）。
4. **「車走人也走」連動與大新竹五院分流**：派車離場同步帶走 2 名現場照護救護員；內建派車後果預覽、黃＋綠／綠×3 共乘、黑傷白布覆蓋，串聯新竹臺大、新竹馬偕、新竹國泰、南門醫院、竹北東元／頭份為恭。
5. **多學員演練履歷與五維能力成長檢討分頁**：記錄個人與全體學員歷次成績，繪製 0–100 綜合應變指數進步折線圖、五角能力雷達圖、弱點訓練處方箋與 CSV 訓練報表匯出。

---

## 本機開發與啟動

```bash
git clone https://github.com/tangep90g-ui/AllHazards_Game.git
cd AllHazards_Game
npm install
npm run dev
```

選用雲端排行榜環境變數（`.env`）：
```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

---

## GitHub 分支架構與進版 SOP（Semantic Versioning）

- **`master`**：正式上線主分支（對應 Vercel 正式主網址，目前為 `v2.0.0`）。
- **`v1-legacy`**（Tag `v1.0.0`）：初版 2D 戰術指揮中心永久封存分支（Vercel 自動保留獨立分支預覽網址供歷史對照）。
- **`v2-hsinchu-3d`**：v2 大新竹 3D 系列開發整合分支。

### 日後新增功能的標準進版步驟
```bash
# 1. 開啟新功能分支（不影響線上正式版）
git checkout -b feat/新功能名稱

# 2. 提交並推上 GitHub（Vercel 會自動產生獨立測試預覽網址）
git add .
git commit -m "feat: 簡述新功能內容"
git push -u origin feat/新功能名稱

# 3. 測試無誤後合併回 master 並打上新版號標籤（例如 v2.1.0）
git checkout master
git merge feat/新功能名稱
git tag -a v2.1.0 -m "v2.1.0: 版本更新摘要"
git push origin master --tags
```
