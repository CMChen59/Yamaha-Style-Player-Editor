# Claude Code 工作說明

開始任何工作前，先讀這些檔案：

@GEMINI.md

- [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md)：目前進度與待辦（唯一依據）。
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md)：各版本的還原點與退回方式。
- [`docs/實機驗收清單.md`](docs/實機驗收清單.md)：需要接 PSR-SX920 才能確認的項目。

## 工作方式

依 `GEMINI.md`「一、專案全域硬性禁令」與「三、上工與收工標準作業程序」。工作約定只寫在那裡，這裡不重複。

## 目前待確認（2026-12-24）

- 切片保留顫音、表情與踏板的修正，**尚未在實機驗收**。使用者確認「顫音驗收通過」後，才把 `GEMINI.md` 裡「切片時清除 CC11 / CC1 / CC64」的舊規則改掉；在那之前不要照舊規則把修正改回去。
- 驗收用的 `MIDI/顫音修正驗收/` 沒有進 git，需另外帶到有琴的電腦。
