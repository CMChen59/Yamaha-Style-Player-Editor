import { parseRgt, applyRgtEdits, extractRgtVoice, RGT_PARTS, type RgtSlot, type RgtPart, type RgtPartId, type RgtEdit } from '../core/rgt/rgt-file';
import { findYamahaVoice } from '../core/data/yamaha-voices';
import type { VoicePickerModal } from './voice-picker-modal';
import { escapeHtml } from './escape-html';

const baseName = (path: string) => path.split('/').pop() ?? '';

function voiceLabel(part: RgtPart): string {
  // PC 依琴面板習慣顯示 1 起算，與音色庫一致
  const code = `${part.msb}-${part.lsb}-${part.pc + 1}`;
  // 有檔案路徑時以檔名為準，否則查內建音色庫
  const name = baseName(part.voicePath) || findYamahaVoice(part.msb, part.lsb, part.pc)?.name || '未知音色';
  return `${name} (${code})`;
}

/** 畫面上某組記憶某個聲部目前的值；音量與 Reverb 保留輸入框原字串 */
interface Draft {
  on: boolean;
  volume: string;
  reverb: string;
  change?: Pick<RgtEdit, 'voice' | 'voiceCode'>;
  label: string;
}

const draftKey = (part: RgtPartId, button: number) => `${part}-${button}`;

/** RGT 註冊記憶編輯視窗：Right1～3 的開關 / 音色 / 音量 / Reverb，可逐組修改或批次套用 */
export function openRgtEditorModal(voicePicker: VoicePickerModal): void {
  if (document.getElementById('rgt-editor-backdrop')) return;

  const backdrop = document.createElement('div');
  backdrop.id = 'rgt-editor-backdrop';
  backdrop.style.cssText =
    'position:fixed;inset:0;background:rgba(2,6,23,0.75);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
  const btn = 'border:1px solid rgba(167,139,250,0.5);background:rgba(139,92,246,0.2);color:#ddd6fe;border-radius:6px;padding:6px 12px;cursor:pointer;';
  const num = 'width:64px;background:#0f172a;border:1px solid #475569;color:#f1f5f9;border-radius:6px;padding:4px 6px;';
  const bar = 'display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:12px;padding-top:12px;border-top:1px solid #334155;';
  backdrop.innerHTML = `
    <div role="dialog" aria-label="RGT 註冊記憶編輯" style="background:#1e293b;color:#e2e8f0;border:1px solid #475569;border-radius:12px;width:min(820px,100%);max-height:90vh;display:flex;flex-direction:column;font-size:0.83rem;">
      <div style="display:flex;justify-content:space-between;align-items:center;padding:12px 16px;border-bottom:1px solid #334155;">
        <strong>🎛️ RGT 註冊記憶（Right 1～3）</strong>
        <button type="button" id="rgt-close" style="${btn}">關閉</button>
      </div>
      <div style="padding:12px 16px;overflow:auto;">
        <input type="file" id="rgt-file" accept=".rgt,.RGT">
        <div id="rgt-message" role="status" style="margin-top:8px;color:#fbbf24;"></div>
        <div id="rgt-body" style="display:none;">
          <div role="tablist" style="display:flex;gap:6px;margin-top:8px;">
            ${RGT_PARTS.map((p) => `<button type="button" role="tab" data-part="${p}" style="${btn}">Right ${p}</button>`).join('')}
          </div>
          <table style="width:100%;border-collapse:collapse;margin-top:8px;">
            <thead><tr style="text-align:left;color:#94a3b8;">
              <th><label><input type="checkbox" id="rgt-check-all" checked> 記憶</label></th>
              <th>伴奏</th><th>開啟</th><th id="rgt-voice-head">音色</th><th>音量</th><th>Reverb</th>
            </tr></thead>
            <tbody id="rgt-rows"></tbody>
          </table>
          <div style="${bar}">
            <span>套用到勾選的記憶：</span>
            <label>開關 <select id="rgt-bulk-on" style="${num}width:auto;"><option value="">不變</option><option value="1">開</option><option value="0">關</option></select></label>
            <label>音量 <input type="number" id="rgt-bulk-volume" min="0" max="127" style="${num}" placeholder="不變"></label>
            <label>Reverb <input type="number" id="rgt-bulk-reverb" min="0" max="127" style="${num}" placeholder="不變"></label>
            <button type="button" id="rgt-apply" style="${btn}">套用</button>
            <button type="button" id="rgt-save" style="${btn}margin-left:auto;">💾 另存新 RGT</button>
          </div>
          <div style="${bar}">
            <span>換音色（套用到勾選的記憶）：</span>
            <button type="button" id="rgt-pick-voice" style="${btn}">🎹 從內建音色庫挑選</button>
            <div style="width:100%;color:#94a3b8;">開關、音量、Reverb 與其他聲部設定沿用原本的。</div>
          </div>
          <details style="margin-top:10px;">
            <summary style="cursor:pointer;color:#94a3b8;">或從 RGT 複製整組音色設定（含琴上調好的效果）</summary>
            <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:8px;">
              <label>來源檔 <input type="file" id="rgt-donor" accept=".rgt,.RGT"></label>
              <select id="rgt-donor-slot" aria-label="音色來源記憶" style="${num}width:auto;max-width:100%;"></select>
              <button type="button" id="rgt-apply-voice" style="${btn}">套用音色</button>
              <div style="width:100%;color:#94a3b8;">未選來源檔時，使用目前這個檔案。只列出同一個聲部的音色。</div>
            </div>
          </details>
        </div>
      </div>
    </div>`;
  document.body.appendChild(backdrop);

  const $ = <T extends HTMLElement>(sel: string) => backdrop.querySelector(sel) as T;
  const message = $<HTMLDivElement>('#rgt-message');
  const rows = $<HTMLTableSectionElement>('#rgt-rows');
  const donorSelect = $<HTMLSelectElement>('#rgt-donor-slot');
  const checkAll = $<HTMLInputElement>('#rgt-check-all');
  const tabs = Array.from(backdrop.querySelectorAll<HTMLButtonElement>('[role="tab"]'));

  let source: Uint8Array | null = null;
  let donor: Uint8Array | null = null;
  let fileName = '';
  let slots: RgtSlot[] = [];
  let part: RgtPartId = 1;
  let dirty = false;
  const drafts = new Map<string, Draft>();
  /** 勾選的記憶，切換聲部分頁時保留 */
  const checked = new Set<number>();

  const selected = () => [...checked].sort((a, b) => a - b).filter((b) => drafts.has(draftKey(part, b)));

  const listDonorVoices = (list: RgtSlot[]) => {
    donorSelect.innerHTML = list
      .filter((s) => s.parts[part])
      .map((s) => `<option value="${s.button}">記憶 ${s.button}：${escapeHtml(voiceLabel(s.parts[part]!))}</option>`)
      .join('');
  };

  const render = () => {
    tabs.forEach((t) => {
      const active = Number(t.dataset.part) === part;
      t.setAttribute('aria-selected', String(active));
      t.style.background = active ? '#7c3aed' : 'rgba(139,92,246,0.2)';
    });
    $('#rgt-voice-head').textContent = `Right ${part} 音色`;
    rows.innerHTML = slots
      .map((s) => {
        const d = drafts.get(draftKey(part, s.button));
        const field = (key: 'volume' | 'reverb') =>
          d ? `<input type="number" min="0" max="127" data-button="${s.button}" data-key="${key}" value="${escapeHtml(d[key])}" style="${num}">` : '—';
        return `<tr style="border-top:1px solid #334155;">
          <td style="padding:6px 4px;"><label><input type="checkbox" data-select="${s.button}" ${d ? '' : 'disabled'} ${d && checked.has(s.button) ? 'checked' : ''}> ${s.button}</label></td>
          <td>${escapeHtml(baseName(s.stylePath) || '—')}</td>
          <td>${d ? `<input type="checkbox" aria-label="記憶 ${s.button} 開啟 Right ${part}" data-button="${s.button}" data-key="on" ${d.on ? 'checked' : ''}>` : '—'}</td>
          <td>${d ? escapeHtml(d.label) : '（沒有資料）'}</td>
          <td>${field('volume')}</td><td>${field('reverb')}</td>
        </tr>`;
      })
      .join('');
  };

  const switchPart = (next: RgtPartId) => {
    part = next;
    donor = null;
    $<HTMLInputElement>('#rgt-donor').value = '';
    listDonorVoices(slots);
    message.textContent = '';
    render();
  };
  tabs.forEach((t) => t.addEventListener('click', () => switchPart(Number(t.dataset.part) as RgtPartId)));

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
      drafts.clear();
      checked.clear();
      for (const s of slots) {
        for (const p of RGT_PARTS) {
          const v = s.parts[p];
          if (!v) continue;
          drafts.set(draftKey(p, s.button), { on: v.on, volume: String(v.volume), reverb: String(v.reverb), label: voiceLabel(v) });
          checked.add(s.button);
        }
      }
      checkAll.checked = true;
      switchPart(1);
      $('#rgt-body').style.display = 'block';
    } catch (err) {
      source = null;
      dirty = false;
      $('#rgt-body').style.display = 'none';
      message.textContent = `無法讀取：${(err as Error).message}`;
    }
  });

  rows.addEventListener('input', (e) => {
    const input = e.target as HTMLInputElement;
    if (input.dataset.select) {
      const button = Number(input.dataset.select);
      if (input.checked) checked.add(button);
      else checked.delete(button);
      return;
    }
    const draft = drafts.get(draftKey(part, Number(input.dataset.button)));
    if (!draft) return;
    if (input.dataset.key === 'on') draft.on = input.checked;
    else draft[input.dataset.key as 'volume' | 'reverb'] = input.value;
    dirty = true;
  });

  checkAll.addEventListener('change', () => {
    for (const s of slots) {
      if (checkAll.checked) checked.add(s.button);
      else checked.delete(s.button);
    }
    render();
  });

  $('#rgt-apply').addEventListener('click', () => {
    const on = $<HTMLSelectElement>('#rgt-bulk-on').value;
    const volume = $<HTMLInputElement>('#rgt-bulk-volume').value;
    const reverb = $<HTMLInputElement>('#rgt-bulk-reverb').value;
    const buttons = selected();
    if (buttons.length === 0 || (on === '' && volume === '' && reverb === '')) {
      message.textContent = '沒有可套用的項目：請勾選記憶並選擇開關或填入數值。';
      return;
    }
    for (const button of buttons) {
      const draft = drafts.get(draftKey(part, button))!;
      if (on !== '') draft.on = on === '1';
      if (volume !== '') draft.volume = volume;
      if (reverb !== '') draft.reverb = reverb;
    }
    dirty = true;
    render();
    message.textContent = `已套用到 ${buttons.length} 組記憶的 Right ${part}，尚未另存。`;
  });

  // target 是開始挑選時的聲部，避免讀取期間切換分頁而套錯
  const assignVoice = (target: RgtPartId, buttons: number[], change: Draft['change'], label: string) => {
    for (const button of buttons) {
      Object.assign(drafts.get(draftKey(target, button))!, { change, label: `➜ ${label}` });
    }
    dirty = true;
    render();
    message.textContent = `已替 ${buttons.length} 組記憶指定 Right ${target} 音色，尚未另存。`;
  };

  $('#rgt-pick-voice').addEventListener('click', () => {
    const target = part;
    const buttons = selected();
    if (buttons.length === 0) {
      message.textContent = '請先勾選要換音色的記憶。';
      return;
    }
    const first = slots[buttons[0] - 1].parts[target]!;
    voicePicker.open(
      0,
      `Right ${target}`,
      { channel: 0, msb: first.msb, lsb: first.lsb, pc: first.pc, voiceName: '', category: '' },
      (_channel, v) =>
        assignVoice(target, buttons, { voiceCode: { msb: v.msb, lsb: v.lsb, pc: v.pc } }, `${v.name} (${v.msb}-${v.lsb}-${v.pc + 1})`),
      `RGT Right ${target}：記憶 ${buttons.join('、')}`,
    );
  });

  $<HTMLInputElement>('#rgt-donor').addEventListener('change', async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    try {
      const bytes = file ? new Uint8Array(await file.arrayBuffer()) : null;
      listDonorVoices(bytes ? parseRgt(bytes) : slots);
      donor = bytes;
      message.textContent = '';
    } catch (err) {
      donor = null;
      listDonorVoices(slots);
      message.textContent = `無法讀取音色來源：${(err as Error).message}`;
    }
  });

  $('#rgt-apply-voice').addEventListener('click', () => {
    const buttons = selected();
    const from = donor ?? source;
    if (!from || !donorSelect.value || buttons.length === 0) {
      message.textContent = '請勾選記憶並選擇音色來源。';
      return;
    }
    try {
      const voice = extractRgtVoice(from, Number(donorSelect.value), part);
      assignVoice(part, buttons, { voice }, donorSelect.selectedOptions[0].textContent!.replace(/^記憶 \d+：/, ''));
    } catch (err) {
      message.textContent = `無法套用音色：${(err as Error).message}`;
    }
  });

  $('#rgt-save').addEventListener('click', () => {
    if (!source) return;
    // 只寫入與原檔不同的值
    const edits: RgtEdit[] = [];
    let voiceCount = 0;
    for (const s of slots) {
      for (const p of RGT_PARTS) {
        const original = s.parts[p];
        const draft = drafts.get(draftKey(p, s.button));
        if (!original || !draft) continue;
        const edit: RgtEdit = { button: s.button, part: p, ...draft.change };
        if (draft.on !== original.on) edit.on = draft.on;
        for (const key of ['volume', 'reverb'] as const) {
          const value = draft[key].trim() === '' ? NaN : Number(draft[key]);
          if (value !== original[key]) edit[key] = value;
        }
        if (draft.change) voiceCount++;
        if (Object.keys(edit).length > 2) edits.push(edit);
      }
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
      message.textContent = `已另存 ${a.download}（修改 ${edits.length} 個聲部設定，其中換音色 ${voiceCount} 個）。原檔沒有改動。`;
    } catch (err) {
      message.textContent = `無法另存：${(err as Error).message}`;
    }
  });
}
