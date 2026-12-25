# 優化調整變更紀錄

每個階段一個 commit 加一個標籤。要看某階段改了什麼：`git show <標籤>`。

## 還原點總表

| 標籤 | 代表的狀態 |
| :--- | :--- |
| `backup-20261224-before-optimize` | 優化開始前（PAD 轉調使用正常） |
| `stage1-20261224-tests` | 第一階段完成（只改測試與文件） |
| `fix-20261224-slice-vibrato` | 修正切片遺失顫音 / 表情 / 踏板（**待實機驗收**） |
| `stage2-20261224-edit-safety` | 第二階段完成（清空 Pad 確認與復原、離開頁面提醒） |
| `stage3-20261224-escape-names` | 第三階段完成（檔案內的名稱顯示前先跳脫） |
| `stage4-20261224-docs` | 第四階段：清理清單與文件更正（未刪除任何檔案） |
| `stage5-20261224-cleanup` | 依清理清單移除舊程式、整理文件 |
| `fix-20261224-dist-samples` | 修正打包版兩個示範 PAD 按鈕找不到檔案 |
| `docs-20261224-claude-md` | 新增 `CLAUDE.md`，讓其他電腦的新對話讀得到進度與工作方式 |
| `docs-20261224-work-rules` | 工作約定寫進 `GEMINI.md` |
| `docs-20261224-slice-eval` | 記錄智慧切片評估 |
| `feat-20261224-only-sliced-sections` | 切片產生的伴奏只含切入段落（**待實機驗收**） |
| `fix-20261224-casm-sections` | 移除段落時同步清掉 CASM 名單（**待實機驗收**） |

另有 `docs-20261224-rgt-notes`：記錄 RGT 分析（只有文件變動，退回用 `git revert docs-20261224-rgt-notes`）。

另有 `docs-20261224-vibrato-accepted`：顫音修正實機驗收通過，更新舊規則（只有文件變動，退回用 `git revert docs-20261224-vibrato-accepted`）。上表與下文中該項的「待實機驗收」以此為準。

另有 `fix-20261224-sty-end-of-track` 與 `docs-20261224-sty-accepted`：「只含切入段落」、「清 CASM 名單」、「結束標記」三項已於 2026-12-24 實機驗收通過，以此為準。

回到某個版本（開新分支，不會動到現有版本）：

```powershell
git switch -c restore-test backup-20261224-before-optimize
```

整包備份：`D:\Vibe Coding\Yamaha-Style-Player-Editor_backups\2026-12-24_優化前\`

---

## 2026-12-25　收工記錄：RGT 進度與新建 RGT 需求

**改了什麼**
- 只改文件：進度表、分析筆記、`GEMINI.md` 的 RGT 寫入鐵律、`CLAUDE.md` 待確認事項。

**退回**：`git revert docs-20261225-rgt-handoff`

---

## 2026-12-25　RGT 註冊記憶：加入 Right 2、3

**改了什麼**
- RGT 視窗以分頁切換 Right 1 / 2 / 3，各聲部可改開關、音色、音量、Reverb。

**驗證**
- 測試 576 通過、2 略過；建置通過。
- 網頁把 Right 2、3 開啟並設定數值，另存的檔案與已在 PSR-SX920 驗收的 `聲部F.rgt` 逐位元組相同。
- Right 2、3 的「換音色」已在 PSR-SX920 驗收 (2026-12-25)。

**退回**：`git revert feat-20261225-rgt-right23`

---

## 2026-12-25　RGT 註冊記憶：由內建音色庫挑選

**改了什麼**
- RGT 視窗可直接開內建音色庫挑 Right1 音色（寫入編號、清空音色路徑）；從其他 RGT 複製整組設定改為收合的選項。
- 表格的 PC 改為 1 起算，與音色庫一致。

**驗證**
- 測試 575 通過、2 略過；建置通過。
- 網頁挑 CFX 另存的檔案，與已在 PSR-SX920 驗收的 `編號D.rgt` 逐位元組相同。

**退回**：`git revert feat-20261225-rgt-voice-library`

---

## 2026-12-25　RGT 註冊記憶：Right1 換音色

**改了什麼**
- RGT 視窗可從目前檔案或另一個 RGT 的某組記憶取用 Right1 音色，套用到勾選的記憶；音量與 Reverb 保留。

**驗證**
- 測試 574 通過、2 略過；建置通過。
- 網頁用 `新不了情 3.rgt` 當來源換 8 組音色，另存的檔案與已在 PSR-SX920 驗收的 `換音色A.rgt` 逐位元組相同。

**退回**：`git revert feat-20261225-rgt-voice`

---

## 2026-12-25　RGT 註冊記憶：Right1 音量 / Reverb 編輯

**改了什麼**
- 新增 `src/core/rgt/rgt-file.ts`、`src/player/rgt-editor-modal.ts`；工作台列加「🎛️ RGT 註冊記憶」按鈕。
- 可逐組修改或批次套用到勾選的記憶；另存為 `原檔名_改.rgt`。

**驗證**
- 測試 573 通過、2 略過；建置通過；瀏覽器用 `新不了情.rgt` 操作確認只改到指定位元組。
- 欄位位置：手工產生的 `新不了情 改1.rgt` 已在 PSR-SX920 驗收。網頁另存的檔案尚未上琴。

**退回**：`git revert feat-20261225-rgt-volume-reverb`

---

## 2026-12-24　修正：切出的 STY 無法載入（結束標記留在音軌中途）

**現象**：琴上顯示 `Data has not been loaded properly.`。
**原因**：補建段落時，舊的音軌結束標記 (0x2F) 沒有移到最後，留在中途。已用 PSR-SX920 對照確認：只移除中途標記的檔案可以載入。

**改了什麼**
- `style-modifier.ts` 的 `createSection`：結束標記只保留一個，放在新段落的小節線上。
- 新增 1 項測試。

**驗證**：測試 570 通過、2 略過；建置通過。新程式產出的 `8_new_program.sty` **尚未上琴**。
**注意**：之前切出、無法載入的 STY 要從 MIDI 重新切片。

**退回**：`git revert fix-20261224-sty-end-of-track`

---

## 2026-12-24　移除段落時同步清掉 CASM 名單

**起因**：使用者曾遇過只保留部分段落的 STY 在琴上無法載入。比對發現上一版產出檔的 CASM 多列 11 個不存在的段落，正常樣本沒有這種情況。是否為當時的原因**尚未證實**。

**改了什麼**
- `casm-modifier.ts`：新增 `removeSectionFromCasm`；`style-modifier.ts` 的 `removeSection` 移除段落時一併呼叫。

**驗證**
- 型別檢查與建置通過；測試 567 通過、4 略過。
- 三種切入順序改前改後比對：各段落音符與控制器一致，CASM 不再有多餘名稱。
- 差異：先切其他段落、之後才補切的 Intro B / Ending B，CASM 規則由 13 列變為 8 列；保留的 8 列與原本相同，少掉的是沒有音符的來源聲部。
- 對照測試檔在 `MIDI/段落載入測試/`，步驟見 `實機驗收清單.md`。

**退回**：`git revert fix-20261224-casm-sections`

---

## 2026-12-24　切片產生的伴奏只含切入段落

**改了什麼**
- `midi-slice-assembler.ts`：由內建範本建立新伴奏時，沒切入的段落整段移除，之後切入再補建。載入既有 STY 再切入的情況不受影響。
- `player-app.ts`：一鍵自動組裝後，段落按鈕改為顯示新伴奏（原本停在舊的伴奏）；段落數不再把 `SFF` / `SInt` 設定區算進去。
- `GEMINI.md`：更新對應鐵律。

**驗證**
- 型別檢查與建置通過；測試 566 通過、4 略過（含新增 2 項）。
- 同一首歌切 4 段，改前改後比對：保留段落的音符、控制器與 CASM 完全一致。
- 瀏覽器一鍵組裝後只顯示 3 個段落，可匯出。
- CASM 區塊裡仍列有已移除段落的名稱（原本移除那 4 段時也是如此）。
- **尚未在 PSR-SX920 驗收**，項目見 `實機驗收清單.md`。

**退回**：`git revert feat-20261224-only-sliced-sections`

---

## 2026-12-24　記錄智慧切片評估

**改了什麼**
- `docs/智慧切片評估.md`（新增）與 `docs/PROJECT_STATUS.md`：記錄 2-4D 第二階段、4-2 的討論結論與切點填寫表。只有文件變動。

**退回**：`git revert docs-20261224-slice-eval`

---

## 2026-12-24　工作約定寫進 GEMINI.md

**改了什麼**
- `GEMINI.md`：新增可退回、推送前先問、保護 PAD 轉調、刪除前先給清單四條；收工步驟改為經同意才推送。
- `CLAUDE.md`：工作方式改為指向 `GEMINI.md`，不重複抄寫。

**退回**：`git revert docs-20261224-work-rules`

---

## 2026-12-24　新增 CLAUDE.md

**改了什麼**
- `CLAUDE.md`（新增）：列出開工要讀的文件、和使用者約定的工作方式、尚待實機驗收的事項。只有文件變動。

**退回**：`git revert docs-20261224-claude-md`

---

## 2026-12-24　修正打包版的示範 PAD 按鈕

**改了什麼**
- 把 `2010-1_PAD.PAD`、`2011-2_PAD.PAD` 複製到 `public/samples/`（`samples/` 原檔保留）。
- 新增 `tests/sample-buttons.test.ts`：首頁每個示範檔都要在 `public/samples/`。

**驗證**
- 測試 564 通過、4 略過；建置通過。
- 用打包版 (`vite preview`) 逐一點首頁 6 個示範按鈕，全部載入成功。

**退回**：`git revert fix-20261224-dist-samples`

---

## 2026-12-24　依清理清單移除舊程式

**改了什麼**
- 刪除網頁沒用到的 14 個程式檔（舊版創作器、舊版匯入與拼裝）與 `scratch/`。`src/creator/` 裡播放器在用的合成器與鼓組保留。
- 只測舊程式的測試檔刪除；碰到使用中程式的測試改寫保留（新增 `tests/fixtures/pop-groove.sty`、`tests/helpers/voice-presets.ts`）。
- `package.json` 移除指向不存在檔案的 `build:voices`。
- 3 份過時文件移到 `docs/archive/`；`GEMINI.md` 拿掉兩處已不存在檔案的敘述。
- 保留：OTS 編輯程式、所有樣本檔。

**驗證**
- 型別檢查與建置通過；測試 563 通過、4 略過（先前 648，減少的是舊程式的測試）。

**退回**：`git revert stage5-20261224-cleanup`

---

## 2026-12-24　第四階段：清理清單與文件更正

**改了什麼**
- `docs/清理清單.md`（新增）：沒用到的程式、腳本、樣本與過時文件，等勾選後才處理。
- `README.md`：修正失效的文件連結、移除重複的啟動指令。
- `docs/PROJECT_STATUS.md`：補上今天各項調整的狀態。
- 沒有刪除或搬移任何檔案，也沒有改程式。

**退回**：`git revert stage4-20261224-docs`

---

## 2026-12-24　第三階段：檔案內的名稱顯示前先跳脫

**改了什麼**
- `src/player/escape-html.ts`（新增）：把 `& < > " '` 轉成顯示用字元。
- `src/player/` 下各畫面與彈窗：Pad 名稱、音軌名稱、音色名稱、段落名稱、檔案名稱等放進 HTML 之前先跳脫。
- 只改畫面顯示；解析結果與匯出檔案內容沒有改動。

**驗證**
- 型別檢查與建置通過；測試 648 通過、4 略過（含新增 `tests/escape-html.test.ts`）。
- 瀏覽器用名稱含 `"><img …>` 的 PAD / MIDI / STY 檢查：Pad 卡片、音軌清單、存入 Pad 彈窗、自動偵測段落、切片視窗、新增段落視窗都只顯示文字，沒有產生標籤。
- 段落複製與跨檔移植視窗沒有用瀏覽器實際點過（已套用同一個跳脫函式）。

**退回**：`git revert stage3-20261224-escape-names`

---

## 2026-12-24　第二階段：防止編輯成果遺失

**改了什麼**
- `src/player/edit-safety.ts`（新增）：清空前的 Pad 快照、未匯出變更偵測。
- `src/player/player-app.ts`：清空有音符的 Pad 前先確認；卡片出現「↩ 復原」；有未匯出變更時，重新整理或關閉分頁前先提醒。
- 轉調計算、匯出內容都沒有改動。

**使用上要知道**
- 復原只保留到重新整理頁面為止；每個 Pad 只記最近一次清空。
- 清空後若調性位移改變，「復原」會先要求調回原調性，避免復原出不同調的音符。
- 只提醒「重新整理 / 關閉分頁」。在頁面內載入另一個檔案仍會直接取代，不會提醒。

**驗證**：測試 645 通過 / 4 略過、型別檢查通過；在內建瀏覽器實際操作過清空、取消、復原、調性改變時擋下、匯出後不再提醒。不需要用琴驗收。

**退回**：`git revert stage2-20261224-edit-safety`

---

## 2026-12-24　修正：MIDI 切片遺失顫音、表情與踏板

**改了什麼**
- `src/core/writer/style-modifier.ts`：切片最後一步 `sanitizeAllSectionsEventOrderAndControllers` 改為只排序事件，不再刪除 CC1 / CC11 / CC64。
- `src/core/writer/midi-slice-assembler.ts`：段落結尾時顫音或踏板若仍開著，補送歸零。

**驗證**
- 測試 643 通過 / 0 失敗 / 4 略過；型別檢查與建置通過。
- 三首 MIDI 的切片輸出與修改前比對：只多出 CC1 / CC11 / CC64，沒有任何事件消失，CASM 相同。
- PAD 相關程式未改動。
- **尚未在 PSR-SX920 實機聽過。** 驗收檔：`MIDI/顫音修正驗收/`（修正前、修正後各一，未納入版控）。

**行為改變**
- 來源 MIDI 的表情與踏板現在會保留，部分段落的音量起伏與延音會和以前不同。
- 載入既有 STY 再切片時，只清理「這次切的段落」，其他段落原樣保留。前一版切出的 STY 本來就已清過淡出曲線，不受影響；只有 11/22 以前的舊輸出或其他來源的 STY 可能還帶著殘留曲線。
- 前一版切出的 STY 已經失去顫音、表情與踏板，要找回來需從 MIDI 重新切片。

**退回**：`git revert fix-20261224-slice-vibrato`

---

## 2026-12-24　第一階段：修好測試

**範圍**：只改 `tests/` 與本紀錄。`src/`、`index.html`、`public/`、`samples/` 沒有任何變更。

**結果**：調整前 579 通過 / 62 失敗 → 調整後 641 通過 / 1 失敗 / 4 略過（共 646）。

**改動內容**
- 新增 `tests/helpers/files.ts`：測試產出一律寫到系統暫存資料夾；外部素材改為可用專案內同名檔案備援。
- 原本會覆寫 `public/samples/`、`tests/`、`samples/`、`MIDI/` 或寫到外部磁碟的測試，改寫到暫存資料夾。
- 假 DOM 補上 `setAttribute` / `getAttribute` 與濾波器方法（原本 48 個編輯器測試因此失敗）。
- 缺少素材的測試改為明確標示「略過」，不再默默算通過。
- 更新過時的預期值：緊急消音訊息數（含 Pitch Bend 歸中）、Bank 104-3 PC 0 的原廠音色名稱、低音提琴分類。
- 修正「零簡體字」檢查：移除繁簡同形的「幻」「翔」。

**本機略過的 4 個測試**：需要 `Balloon.S910.pad`、`D:\Keyboard\節奏檔\月亮代表我的心\` 的 PAD，或 `D:\Downloads\Yamaha\` 的伴奏檔。

**當時的已知問題（已於上方修正）**
- `tests/e2e-slice-intro-b-fixed.test.ts`：MIDI 切片後，來源的 CC1 顫音全部遺失（應有 152 個，實得 0）。
- 原因：`YamahaStyleModifier.sanitizeAllSectionsEventOrderAndControllers`（`src/core/writer/style-modifier.ts`）會刪除所有段落中途的 CC1 / CC11 / CC64，連剛從來源 MIDI 複製進去的也一起刪掉。停用該步驟後測試即通過。
- 影響：CC64 延音踏板與 CC11 表情同樣會被刪；其他段落手動畫的控制曲線在下次切片時也可能被清掉（依程式判讀，未另行實測）。
- 不影響 PAD 轉調。
