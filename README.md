# AskU 匿名提問箱

訪客不用登入就能匿名發問；箱主用 Google 登入後台回覆、封存，並把問答做成 IG 限動或貼文圖片。
多人結構、名單制：只有 `allowlist` 名單上的帳號能開提問箱，每個提問箱的網址是 `/<代號>`。

全部跑在 Firebase 免費的 Spark 方案上：Hosting + Authentication + Firestore，沒有 Cloud Functions 與 Cloud Storage。

## 本機開發

需要 Node.js 22 以上、[Firebase CLI](https://firebase.google.com/docs/cli)，以及 Java 25 以上（最新版 Firebase CLI 的模擬器需要）。

```sh
npm install
npm run emulators   # 終端機一：啟動 Auth 與 Firestore 模擬器
npm run dev         # 終端機二：啟動網站 http://localhost:5173
```

沒有 `.env.local` 時，網站會自動連到模擬器的 `demo-asku` 專案，不需要真的 Firebase 專案。

模擬器的名單一開始是空的。開啟 http://127.0.0.1:4000/firestore ，新增集合 `allowlist`，文件 ID 填你要用來登入的信箱（內容留空即可），再到 `/admin` 登入並建立提問箱。

## 測試

```sh
npm test             # 來源分類與風格清單，可離線執行
npm run test:rules   # Firestore 安全規則，會自動啟動模擬器
```

## 第一次部署

1. 在 [Firebase Console](https://console.firebase.google.com/) 建立專案（維持 Spark 方案），並新增一個「網頁應用程式」。
2. Authentication → 登入方式：啟用 Google。
3. Firestore Database：建立資料庫（正式模式，地區建議 `asia-east1`）。
4. 把 `.env.example` 複製成 `.env.local`，填入網頁應用程式的設定值。
5. 連結專案並部署：

   ```sh
   firebase login
   firebase use --add      # 選擇剛建立的專案
   npm run deploy          # 建置並部署 Hosting、安全規則與索引
   ```

6. 在 Firestore 新增集合 `allowlist`，文件 ID 填你的 Google 信箱（全小寫），內容留空。之後要邀請朋友，同樣新增一份文件即可。
7. 開啟 `/admin` 登入，選一個代號建立提問箱。

## 用 GitHub Actions 自動部署

`.github/workflows/deploy.yml` 會在每次 PR 跑測試，推上 `main` 時測試通過後自動部署 Hosting、安全規則與索引。第一次仍需先完成上面的步驟 1–3 建好專案，接著在 GitHub 儲存庫設定：

1. Google Cloud Console → IAM → 服務帳戶：建立一個部署用帳戶，授予「Firebase Hosting 管理員」「Firebase 規則管理員」「Cloud Datastore 索引管理員」「服務使用情形消費者」，再建立 JSON 金鑰。
2. Settings → Secrets and variables → Actions → **Secrets**：新增 `FIREBASE_SERVICE_ACCOUNT`，內容貼上整份 JSON 金鑰。
3. 同一頁的 **Variables**：新增 `VITE_FIREBASE_API_KEY`、`VITE_FIREBASE_AUTH_DOMAIN`、`VITE_FIREBASE_PROJECT_ID`、`VITE_FIREBASE_APP_ID`，以及選填的 `VITE_RECAPTCHA_SITE_KEY`。
4. Settings → Environments：workflow 使用名為 `production` 的環境，第一次執行時會自動建立；想在部署前加人工核准，可在這裡設定。

JSON 金鑰等同專案的部署權限，不要放進儲存庫。

## 自訂網域

1. Hosting → 新增自訂網域，輸入網域後依指示到 DNS 服務商新增記錄。若 DNS 在 Cloudflare，該記錄要設成「僅 DNS」。
2. Authentication → 設定 → 已授權網域：加入同一個網域，否則登入會被擋。

## App Check（建議開啟）

沒有後端就無法依 IP 限流，App Check 是主要的防灌水手段。

1. 到 [reCAPTCHA 管理後台](https://www.google.com/recaptcha/admin) 建立 v3 金鑰，網域填正式網域。
2. Firebase Console → App Check：為網頁應用程式註冊 reCAPTCHA v3，填入密鑰。
3. 把網站金鑰填進 `.env.local` 的 `VITE_RECAPTCHA_SITE_KEY`，重新部署。
4. 確認 App Check 的請求數據正常後，再對 Firestore 按「強制執行」。

## 開放所有人註冊

把 `firestore.rules` 裡的 `allowed()` 改成直接回傳 `signedIn()`，並調整 `src/views/Admin.vue` 中查詢名單的那一行，重新部署即可。

## 專案結構

| 路徑 | 用途 |
| --- | --- |
| `src/views/Ask.vue` | 提問頁 `/<代號>` |
| `src/views/Admin.vue` | 後台 `/admin` |
| `src/lib/sources.js` | 來源分類（`?src=` → 跳轉來源 → Instagram App 線索） |
| `src/lib/card.js` | 以 canvas 繪製問答圖片 |
| `src/lib/themes.js` | 風格配色與背景圖案；新增風格時要同步加進 `firestore.rules` 的 `validStyle` |
| `src/components/Backdrop.vue` | 循環捲動的背景圖案 |
| `firestore.rules` | 安全規則，所有權限都在這裡把關 |
| `tests/` | 來源分類與安全規則測試 |
