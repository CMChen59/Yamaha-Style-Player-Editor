/** 把來自檔案或使用者輸入的文字轉成可安全放進 HTML 內容與屬性值的形式 (只用於顯示，不改資料本身) */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
