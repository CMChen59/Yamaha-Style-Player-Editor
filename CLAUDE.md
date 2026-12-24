# Claude Code 工作說明

開始任何工作前，先讀這些檔案：

@GEMINI.md

- [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md)：目前進度與待辦（唯一依據）。
- [`docs/CHANGELOG.md`](docs/CHANGELOG.md)：各版本的還原點與退回方式。
- [`docs/實機驗收清單.md`](docs/實機驗收清單.md)：需要接 PSR-SX920 才能確認的項目。

## 工作方式

依 `GEMINI.md`「一、專案全域硬性禁令」與「三、上工與收工標準作業程序」。工作約定只寫在那裡，這裡不重複。

## 目前待確認（2026-12-24）

- 「切片只保留切入段落」與「移除段落時清 CASM 名單」**尚未在實機驗收**，步驟見實機驗收清單。
- 驗收用的 `MIDI/段落載入測試/` 沒有進 git，需另外帶到有琴的電腦。
