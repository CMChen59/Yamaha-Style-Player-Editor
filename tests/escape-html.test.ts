import { describe, it, expect } from 'vitest';
import { escapeHtml } from '../src/player/escape-html';

describe('escapeHtml', () => {
  it('跳脫可跳出屬性值或插入標籤的字元', () => {
    expect(escapeHtml('"><img src=x>\'&')).toBe('&quot;&gt;&lt;img src=x&gt;&#39;&amp;');
  });

  it('一般名稱 (含中文) 原樣保留', () => {
    expect(escapeHtml('容易受傷的女人 Intro A #1')).toBe('容易受傷的女人 Intro A #1');
  });

  it('空值轉為空字串、數字轉為文字', () => {
    expect(escapeHtml(undefined)).toBe('');
    expect(escapeHtml(null)).toBe('');
    expect(escapeHtml(0)).toBe('0');
  });
});
