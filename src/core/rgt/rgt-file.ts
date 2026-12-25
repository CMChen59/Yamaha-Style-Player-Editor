/**
 * Yamaha RGT (Registration Memory) 讀寫。結構見 docs/RGT分析筆記.md。
 * 只做「同長度、原地改位元組」，其他內容一律原封不動。
 */

/** Right1 聲部區塊代號與欄位位置 (2026-12-24 PSR-SX920 實機驗證) */
const RIGHT1_BLOCK = 0x0b;
const OFFSET_VOLUME = 6;
const OFFSET_REVERB = 13;

export interface RgtSlot {
  /** 琴上的記憶按鈕編號 (1 起算) */
  button: number;
  name: string;
  stylePath: string;
  /** 沒有聲部資料的空白記憶為 null */
  right1: null | {
    msb: number;
    lsb: number;
    pc: number;
    volume: number;
    reverb: number;
    /** 使用者 / 擴充音色的檔案路徑，沒有時為空字串 */
    voicePath: string;
  };
}

export interface RgtEdit {
  button: number;
  volume?: number;
  reverb?: number;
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
    const voice = blocks.get(RIGHT1_BLOCK);
    return {
      button: index + 1,
      name: readText(bytes, blocks.get(0x01)),
      stylePath: readText(bytes, blocks.get(0x09), 2),
      right1: voice && voice.length > OFFSET_REVERB
        ? {
            msb: bytes[voice.start + 1],
            lsb: bytes[voice.start + 2],
            pc: bytes[voice.start + 3],
            volume: bytes[voice.start + OFFSET_VOLUME],
            reverb: bytes[voice.start + OFFSET_REVERB],
            voicePath: readText(bytes, blocks.get(0x42), 2),
          }
        : null,
    };
  });
}

/** 回傳改好的新內容，不會動到傳入的原始位元組 */
export function applyRgtEdits(bytes: Uint8Array, edits: RgtEdit[]): Uint8Array {
  const slots = readSlotBlocks(bytes);
  const out = bytes.slice();
  for (const edit of edits) {
    const voice = slots[edit.button - 1]?.get(RIGHT1_BLOCK);
    if (!voice || voice.length <= OFFSET_REVERB) throw new Error(`記憶 ${edit.button} 沒有可修改的聲部資料`);
    for (const [value, offset, label] of [
      [edit.volume, OFFSET_VOLUME, '音量'],
      [edit.reverb, OFFSET_REVERB, 'Reverb'],
    ] as const) {
      if (value === undefined) continue;
      if (!Number.isInteger(value) || value < 0 || value > 127) throw new Error(`${label}必須是 0～127 的整數`);
      out[voice.start + offset] = value;
    }
  }
  return out;
}
