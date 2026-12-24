import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '../..');
const outputDir = path.join(os.tmpdir(), 'yamaha-style-editor-tests');

/** 測試產出一律寫到系統暫存資料夾，絕不覆寫專案內或使用者的檔案 */
export function outputPath(name: string): string {
  fs.mkdirSync(outputDir, { recursive: true });
  return path.join(outputDir, name);
}

/**
 * 依序尋找測試素材（原始外部路徑 → 專案內同名備援），回傳第一個存在者。
 * 全部不存在時回傳第一個路徑，請搭配 it.skipIf(!hasFiles(...)) 明確標示略過。
 */
export function findFile(...candidates: string[]): string {
  const resolved = candidates.map((c) => path.resolve(repoRoot, c));
  return resolved.find((c) => fs.existsSync(c)) ?? resolved[0];
}

export function hasFiles(...files: string[]): boolean {
  return files.every((f) => fs.existsSync(f));
}
