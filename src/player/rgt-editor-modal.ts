import { parseRgt, applyRgtEdits, type RgtSlot, type RgtEdit } from '../core/rgt/rgt-file';
import { findYamahaVoice } from '../core/data/yamaha-voices';
import { escapeHtml } from './escape-html';

const baseName = (path: string) => path.split('/').pop() ?? '';

function voiceLabel(right1: NonNullable<RgtSlot['right1']>): string {
  const code = `${right1.msb}-${right1.lsb}-${right1.pc}`;
  // 有檔案路徑的是使用者 / 擴充音色，內建音色庫查不到
  const name = baseName(right1.voicePath) || findYamahaVoice(right1.msb, right1.lsb, right1.pc)?.name || '未知音色';
  return `${name} (${code})`;
}

/** RGT 註冊記憶編輯視窗：Right1 音量 / Reverb，可逐組修改或批次套用 */
export function openRgtEditorModal(): void {
  if (document.getElementById('rgt-editor-backdrop')) return;

  const backdrop = document.createElement('div');
  backdrop.id = 'rgt-editor-backdrop';
  backdrop.style.cssText =
    'position:fixed;inset:0;background:rgba(2,6,23,0.75);z-index:10000;display:flex;align-items:center;justify-content:center;padding:16px;';
  const btn = 'border:1px solid rgba(167,139,250,0.5);background:rgba(139,92,246,0.2);color:#ddd6fe;border-radius:6px;padding:6px 12px;cursor:pointer;';
  const num = 'width:64px;background:#0f172a;border:1px solid #475569;color:#f1f5f9;border-radius:6px;padding:4px 6px;';
  backdrop.innerHTML = `
    <div role="dialog" aria-label="RGT 註冊記憶編輯" style="background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:12px;width:min(820px,100%);max-height:90vh;display:flex;flex-direction:column;font-size:0.83rem;">
      <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid #334155;">
        <strong>🎛️ RGT 註冊記憶（Right1 音量 / Reverb）</strong>
        <button type="button" id="rgt-close" style="${btn}">關閉</button>
      </div>
      <div style="padding:12px 16px;overflow:auto;">
        <input type="file" id="rgt-file" accept=".rgt,.RGT">
        <div id="rgt-message" role="status" style="margin-top:8px;color:#fbbf24;"></div>
        <div id="rgt-body" style="display:none;">
          <table style="width:100%;border-collapse:collapse;margin-top:8px;">
            <thead><tr style="text-align:left;color:#94a3b8;">
              <th><label><input type="checkbox" id="rgt-check-all" checked> 記憶</label></th>
              <th>伴奏</th><th>Right1 音色</th><th>音量</th><th>Reverb</th>
            </tr></thead>
            <tbody id="rgt-rows"></tbody>
          </table>
          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:12px;padding-top:12px;border-top:1px solid #334155;">
            <span>套用到勾選的記憶：</span>
            <label>音量 <input type="number" id="rgt-bulk-volume" min="0" max="127" style="${num}" placeholder="不變"></label>
            <label>Reverb <input type="number" id="rgt-bulk-reverb" min="0" max="127" style="${num}" placeholder="不變"></label>
            <button type="button" id="rgt-apply" style="${btn}">套用</button>
            <button type="button" id="rgt-save" style="${btn}margin-left:auto;">💾 另存新 RGT</button>
          </div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(backdrop);

  const $ = <T extends HTMLElement>(sel: string) => backdrop.querySelector(sel) as T;
  const message = $<HTMLDivElement>('#rgt-message');
  const rows = $<HTMLTableSectionElement>('#rgt-rows');
  let source: Uint8Array | null = null;
  let fileName = '';
  let slots: RgtSlot[] = [];
  let dirty = false;

  const inputs = () => Array.from(rows.querySelectorAll<HTMLInputElement>('input[type="number"]'));
  const checks = () => Array.from(rows.querySelectorAll<HTMLInputElement>('input[type="checkbox"]:not(:disabled)'));

  const close = () => {
    if (dirty && !confirm('修改尚未另存，確定要關閉嗎？')) return;
    window.removeEventListener('beforeunload', warn);
    backdrop.remove();
  };
  const warn = (e: BeforeUnloadEvent) => {
    if (dirty) e.preventDefault();
  };
  window.addEventListener('beforeunload', warn);
  $('#rgt-close').addEventListener('click', close);

  $<HTMLInputElement>('#rgt-file').addEventListener('change', async (e) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    if (dirty && !confirm('目前的修改尚未另存，確定要載入另一個檔案嗎？')) {
      input.value = '';
      return;
    }
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      slots = parseRgt(bytes);
      source = bytes;
      fileName = file.name;
      dirty = false;
      message.textContent = '';
      rows.innerHTML = slots
        .map((s) => {
          const r = s.right1;
          const field = (key: 'volume' | 'reverb') =>
            r ? `<input type="number" min="0" max="127" data-button="${s.button}" data-key="${key}" value="${r[key]}" style="${num}">` : '—';
          return `<tr style="border-top:1px solid #334155;">
            <td style="padding:6px 4px;"><label><input type="checkbox" value="${s.button}" ${r ? 'checked' : 'disabled'}> ${s.button}</label></td>
            <td>${escapeHtml(baseName(s.stylePath) || '—')}</td>
            <td>${r ? escapeHtml(voiceLabel(r)) : '（空白記憶）'}</td>
            <td>${field('volume')}</td><td>${field('reverb')}</td>
          </tr>`;
        })
        .join('');
      $('#rgt-body').style.display = 'block';
    } catch (err) {
      source = null;
      dirty = false;
      $('#rgt-body').style.display = 'none';
      message.textContent = `無法讀取：${(err as Error).message}`;
    }
  });

  rows.addEventListener('input', () => { dirty = true; });

  $<HTMLInputElement>('#rgt-check-all').addEventListener('change', (e) => {
    const on = (e.target as HTMLInputElement).checked;
    checks().forEach((c) => (c.checked = on));
  });

  $('#rgt-apply').addEventListener('click', () => {
    const selected = new Set(checks().filter((c) => c.checked).map((c) => c.value));
    const bulk = {
      volume: $<HTMLInputElement>('#rgt-bulk-volume').value,
      reverb: $<HTMLInputElement>('#rgt-bulk-reverb').value,
    };
    let count = 0;
    for (const input of inputs()) {
      const value = bulk[input.dataset.key as 'volume' | 'reverb'];
      if (value === '' || !selected.has(input.dataset.button!)) continue;
      input.value = value;
      count++;
    }
    if (count) dirty = true;
    message.textContent = count ? `已套用 ${count} 個欄位，尚未另存。` : '沒有可套用的項目：請勾選記憶並填入數值。';
  });

  $('#rgt-save').addEventListener('click', () => {
    if (!source) return;
    // 只寫入與原檔不同的值
    const edits: RgtEdit[] = [];
    for (const input of inputs()) {
      const button = Number(input.dataset.button);
      const key = input.dataset.key as 'volume' | 'reverb';
      const value = input.value.trim() === '' ? NaN : Number(input.value);
      if (value !== slots[button - 1].right1![key]) edits.push({ button, [key]: value });
    }
    try {
      const out = applyRgtEdits(source, edits);
      const url = URL.createObjectURL(new Blob([out as BlobPart], { type: 'application/octet-stream' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName.replace(/\.rgt$/i, '') + '_改.rgt';
      a.click();
      URL.revokeObjectURL(url);
      dirty = false;
      message.textContent = `已另存 ${a.download}（變更 ${edits.length} 個欄位）。原檔沒有改動。`;
    } catch (err) {
      message.textContent = `無法另存：${(err as Error).message}`;
    }
  });
}
