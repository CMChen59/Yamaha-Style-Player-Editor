import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

describe('首頁示範檔按鈕', () => {
  const html = fs.readFileSync(path.resolve(__dirname, '../index.html'), 'utf-8');
  const files = [...html.matchAll(/data-file="([^"]+)"/g)].map((m) => m[1]);

  it('每個示範檔都放在 public/samples (打包版只帶這個資料夾)', () => {
    expect(files.length).toBeGreaterThan(0);
    const missing = files.filter((f) => !fs.existsSync(path.resolve(__dirname, '../public/samples', f)));
    expect(missing).toEqual([]);
  });
});
