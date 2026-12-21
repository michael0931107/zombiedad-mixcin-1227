# 喪屍老爸 × MIXCIN 見面會｜KPOP 隨播即跳報名網站

- 前端：純靜態網頁，放在 GitHub Pages（免費）
- 後台：Google 試算表 + Google Apps Script（免費），負責名額控管、防重複報名、查詢序號

```
index.html              網站本體
assets/                 MIXCIN Logo（紅色 / 白色透明底）
backend/Code.gs         報名後台程式（貼到 Apps Script）
```

---

## 步驟 1｜建立報名後台（約 5 分鐘）

1. 到 Google 雲端硬碟新增一份 **Google 試算表**，命名例如「MIXCIN 隨播即跳報名」。
2. 試算表上方選單 **擴充功能 → Apps Script**。
3. 把預設的 `Code.gs` 內容全部刪掉，貼上本專案 `backend/Code.gs` 的內容，按儲存。
4. 上方函式選單選 `setup` → 按「執行」，第一次會要求授權，依指示允許。
   完成後試算表會多出「報名名單」工作表。
5. 右上角 **部署 → 新增部署作業**
   - 類型：**網頁應用程式**
   - 執行身分：**我**
   - 誰可以存取：**所有人**
6. 部署後複製「網頁應用程式網址」（`https://script.google.com/macros/s/.../exec`）。

## 步驟 2｜把網址填進網站

打開 `index.html`，搜尋 `API_URL`，貼上剛剛的網址：

```js
const CONFIG = {
  API_URL: 'https://script.google.com/macros/s/xxxxxxxx/exec',
  CAPACITY: 50
};
```

> `API_URL` 留空時，網站是「示範模式」，資料只存在瀏覽器，方便預覽。

## 步驟 3｜上架到 GitHub Pages

1. 在 GitHub 建立新的 **Public** repository，例如 `mixcin-1227`。
2. 把 `index.html` 和 `assets/` 資料夾上傳（`backend/`、`README.md` 可一起上傳，不影響網站）。
3. Repository → **Settings → Pages** → Source 選 `Deploy from a branch`，Branch 選 `main` / `(root)` → Save。
4. 約 1 分鐘後網址會是：`https://<你的帳號>.github.io/mixcin-1227/`

---

## 報名規則（程式已實作）

| 規則 | 說明 |
|---|---|
| 每場 50 人 | 兩場各自計算，額滿該場自動關閉；不設截止，額滿為止 |
| 不可重複報名 | **姓名＋出生年月日＋手機號碼**三項皆相同視為同一人（姓名忽略空白與大小寫），兩場合計只能報一場 |
| 序號 | `P1-001`、`P2-014`… 依報名順序產生 |

場次：

| 代碼 | 場次 | 時間 | 報到截止 |
|---|---|---|---|
| P1 | KPOP 隨播即跳 P1 | 13:30–13:40 | 12:30 |
| P2 | KPOP 隨播即跳 P2 | 14:20–14:30 | 13:20 |

## 當天現場怎麼用

- 試算表「報名名單」就是報到表：用「序號」、「姓名」或「手機」搜尋，可再核對出生年月日，在 **報到** 欄打勾或填 ✓。
- 有人取消要釋出名額：把該列 **狀態** 改成 `取消`，名額會立刻回到網站。
- 未報到視同放棄、開放現場補人：可直接在試算表新增一列，狀態填 `現場補位`。

## 修改後台程式後

Apps Script 每次改程式都要 **部署 → 管理部署作業 → 編輯（鉛筆）→ 版本選「新版本」→ 部署**，網址不變。
