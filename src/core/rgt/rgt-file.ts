/**
 * Yamaha RGT (Registration Memory) 讀寫。結構見 docs/RGT分析筆記.md。
 * 音量 / Reverb 原地改位元組；換音色可只寫音色編號，或整塊複製琴上存好的聲部區塊。其他內容原封不動。
 */

export type RgtPartId = 1 | 2 | 3;
export const RGT_PARTS: readonly RgtPartId[] = [1, 2, 3];

/**
 * Right1～3 的區塊代號：聲部參數、聲部效果、音色檔路徑 (2026-12-25 PSR-SX920 實機驗證)。
 * 路徑清空 (只留 2 bytes 的 0) 後，琴只依音色編號載入。
 */
const BLOCKS: Record<RgtPartId, { params: number; effect: number; path: number }> = {
  1: { params: 0x0b, effect: 0x0d, path: 0x42 },
  2: { params: 0x0f, effect: 0x11, path: 0x43 },
  3: { params: 0x17, effect: 0x19, path: 0x45 },
};
/** 聲部參數區塊內的欄位位置 */
const OFFSET_ON = 0;
const OFFSET_VOLUME = 6;
const OFFSET_REVERB = 13;
const PART_ON = 0x7f;
/** 檔頭記錄整個檔案大小的位置 (4 bytes) */
const OFFSET_FILE_SIZE = 16;

export interface RgtPart {
  on: boolean;
  msb: number;
  lsb: number;
  pc: number;
  volume: number;
  reverb: number;
  /** 音色檔路徑，沒有時為空字串 */
  voicePath: string;
}

export interface RgtSlot {
  /** 琴上的記憶按鈕編號 (1 起算) */
  button: number;
  name: string;
  stylePath: string;
  /** 沒有聲部資料的空白記憶為 null */
  parts: Record<RgtPartId, RgtPart | null>;
}

/** 從某組記憶取出的整組音色設定 */
export interface RgtVoice {
  params: Uint8Array;
  effect: Uint8Array;
  path: Uint8Array;
}

export interface RgtEdit {
  button: number;
  /** 要改哪個聲部，預設 Right1 */
  part?: RgtPartId;
  on?: boolean;
  volume?: number;
  reverb?: number;
  /** 換音色；目標原本的開關、音量與 Reverb 會保留 */
  voice?: RgtVoice;
  /** 依內建音色庫換音色；只寫編號並清空路徑，聲部參數與效果沿用原本的 */
  voiceCode?: { msb: number; lsb: number; pc: number };
}

interface Span { start: number; length: number; }

/** 依序取出每組記憶內的區塊位置 */
function readSlotBlocks(bytes: Uint8Array): Array<Map<number, Span>> {
  const tag = (p: number, t: string) =>
    bytes[p] === t.charCodeAt(0) && bytes[p + 1] === t.charCodeAt(1) && bytes[p + 2] === t.charCodeAt(2);
  const u16 = (p: number) => (bytes[p] << 8) | bytes[p + 1];

  if (!tag(0, 'Spf')) throw new Error('這不是 Yamaha RGT 檔案');

  let p = 0;
  while (p < bytes.length && !tag(p, 'BHd')) p++;

  const slots: Array<Map<number, Span>> = [];
  // BHd + 1 byte 類型 + 2 bytes 長度；類型 0 是記憶內容
  while (tag(p, 'BHd')) {
    const type = bytes[p + 3];
    const end = p + 6 + u16(p + 4);
    if (end > bytes.length) throw new Error('RGT 檔案不完整');
    if (type === 0) {
      const blocks = new Map<number, Span>();
      let i = p + 6;
      while (i < end && !tag(i, 'GPm')) i++;
      while (i + 6 <= end && tag(i, 'GPm')) {
        const length = u16(i + 4);
        blocks.set(bytes[i + 3], { start: i + 6, length });
        i += 6 + length;
      }
      slots.push(blocks);
    }
    p = end;
  }
  if (slots.length === 0) throw new Error('RGT 檔案內找不到任何記憶');
  return slots;
}

function readText(bytes: Uint8Array, span: Span | undefined, skip = 0): string {
  if (!span) return '';
  const raw = bytes.subarray(span.start + skip, span.start + span.length);
  return new TextDecoder().decode(raw).replace(/\0/g, '').trim();
}

export function parseRgt(bytes: Uint8Array): RgtSlot[] {
  return readSlotBlocks(bytes).map((blocks, index) => {
    const part = (id: RgtPartId): RgtPart | null => {
      const span = blocks.get(BLOCKS[id].params);
      if (!span || span.length <= OFFSET_REVERB) return null;
      return {
        on: bytes[span.start + OFFSET_ON] === PART_ON,
        msb: bytes[span.start + 1],
        lsb: bytes[span.start + 2],
        pc: bytes[span.start + 3],
        volume: bytes[span.start + OFFSET_VOLUME],
        reverb: bytes[span.start + OFFSET_REVERB],
        voicePath: readText(bytes, blocks.get(BLOCKS[id].path), 2),
      };
    };
    return {
      button: index + 1,
      name: readText(bytes, blocks.get(0x01)),
      stylePath: readText(bytes, blocks.get(0x09), 2),
      parts: { 1: part(1), 2: part(2), 3: part(3) },
    };
  });
}

export function extractRgtVoice(bytes: Uint8Array, button: number, part: RgtPartId = 1): RgtVoice {
  const slot = readSlotBlocks(bytes)[button - 1];
  const copy = (id: number) => {
    const span = slot?.get(id);
    if (!span) throw new Error(`記憶 ${button} 的 Right ${part} 沒有完整的音色資料`);
    return bytes.slice(span.start, span.start + span.length);
  };
  const ids = BLOCKS[part];
  return { params: copy(ids.params), effect: copy(ids.effect), path: copy(ids.path) };
}

/** 換掉一個區塊，並更新所屬記憶與整個檔案的長度 */
function replaceBlock(bytes: Uint8Array, button: number, id: number, data: Uint8Array): Uint8Array {
  const span = readSlotBlocks(bytes)[button - 1]?.get(id);
  if (!span) throw new Error(`記憶 ${button} 沒有完整的音色資料`);

  const delta = data.length - span.length;
  const out = new Uint8Array(bytes.length + delta);
  out.set(bytes.subarray(0, span.start));
  out.set(data, span.start);
  out.set(bytes.subarray(span.start + span.length), span.start + data.length);
  if (delta === 0) return out;

  const view = new DataView(out.buffer);
  if (view.getUint32(OFFSET_FILE_SIZE) !== bytes.length) throw new Error('檔頭的檔案大小不符，無法換音色');
  view.setUint32(OFFSET_FILE_SIZE, out.length);
  view.setUint16(span.start - 2, data.length);

  // 往前找到這個區塊所屬的 BHd，更新其長度
  let p = span.start;
  while (!(out[p] === 0x42 && out[p + 1] === 0x48 && out[p + 2] === 0x64)) p--;
  view.setUint16(p + 4, view.getUint16(p + 4) + delta);
  return out;
}

/** 回傳改好的新內容，不會動到傳入的原始位元組 */
export function applyRgtEdits(bytes: Uint8Array, edits: RgtEdit[]): Uint8Array {
  let out: Uint8Array = bytes.slice();
  for (const edit of edits) {
    const part = edit.part ?? 1;
    const ids = BLOCKS[part];
    const spanOf = (id: number) => readSlotBlocks(out)[edit.button - 1]?.get(id);
    let span = spanOf(ids.params);
    if (!span || span.length <= OFFSET_REVERB) throw new Error(`記憶 ${edit.button} 沒有可修改的聲部資料`);

    const on = edit.on === undefined ? out[span.start + OFFSET_ON] : edit.on ? PART_ON : 0;
    const volume = edit.volume ?? out[span.start + OFFSET_VOLUME];
    const reverb = edit.reverb ?? out[span.start + OFFSET_REVERB];
    for (const [value, label] of [[volume, '音量'], [reverb, 'Reverb']] as const) {
      if (!Number.isInteger(value) || value < 0 || value > 127) throw new Error(`${label}必須是 0～127 的整數`);
    }

    if (edit.voice) {
      out = replaceBlock(out, edit.button, ids.params, edit.voice.params);
      out = replaceBlock(out, edit.button, ids.effect, edit.voice.effect);
      out = replaceBlock(out, edit.button, ids.path, edit.voice.path);
    }
    if (edit.voiceCode) {
      const { msb, lsb, pc } = edit.voiceCode;
      if (![msb, lsb, pc].every((v) => Number.isInteger(v) && v >= 0 && v <= 127)) throw new Error('音色編號不正確');
      if (spanOf(ids.path)) out = replaceBlock(out, edit.button, ids.path, new Uint8Array(2));
      out.set([msb, lsb, pc], spanOf(ids.params)!.start + 1);
    }
    span = spanOf(ids.params)!;
    out[span.start + OFFSET_ON] = on;
    out[span.start + OFFSET_VOLUME] = volume;
    out[span.start + OFFSET_REVERB] = reverb;
  }
  return out;
}
