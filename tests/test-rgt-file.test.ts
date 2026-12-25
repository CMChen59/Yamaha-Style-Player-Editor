import { describe, it, expect } from 'vitest';
import { parseRgt, applyRgtEdits, extractRgtVoice } from '../src/core/rgt/rgt-file';

const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const u16 = (n: number) => [n >> 8, n & 255];
const gpm = (id: number, data: number[]) => [...ascii('GPm'), id, ...u16(data.length), ...data];
const bhd = (type: number, data: number[]) => [...ascii('BHd'), type, ...u16(data.length), ...data];

/** 合成的最小 RGT：兩個標頭區塊、兩組有聲部的記憶、一組空白記憶 */
function sample(msb = 0, path = 'D:/a.swv'): Uint8Array {
  const voice = [0x7f, msb, 113, 75, 16, 122, 115, 64, 0, 0, 68, 88, 68, 45, 0];
  const slot = () =>
    bhd(0, [
      ...gpm(0x01, ascii('New Regist')), ...gpm(0x09, [0, 0, ...ascii('I:/a.sty')]),
      ...gpm(0x0b, voice), ...gpm(0x0d, [msb, 1, 2]), ...gpm(0x42, [0, 0, ...ascii(path)]),
      ...gpm(0x0f, [0, ...voice.slice(1)]), ...gpm(0x11, [msb, 3, 4]), ...gpm(0x43, [0, 0, ...ascii(path)]),
    ]);
  const bytes = new Uint8Array([
    ...ascii('SpfF'), ...Array(12).fill(0), 0, 0, 0, 0,
    ...bhd(1, [0, 1, 0xff]),
    ...bhd(2, [0, 0]),
    ...slot(), ...slot(),
    ...bhd(0, gpm(0x01, ascii('Empty'))),
    ...ascii('FEnd'), 0, 0,
  ]);
  new DataView(bytes.buffer).setUint32(16, bytes.length);
  return bytes;
}

describe('RGT 讀寫', () => {
  it('讀出記憶、伴奏路徑與 Right1 設定', () => {
    const slots = parseRgt(sample());
    expect(slots.map((s) => s.button)).toEqual([1, 2, 3]);
    expect(slots[0].stylePath).toBe('I:/a.sty');
    expect(slots[0].parts[1]).toMatchObject({ msb: 0, lsb: 113, pc: 75, volume: 115, reverb: 45 });
    expect(slots[2].parts[1]).toBeNull();
  });

  it('只改指定記憶的指定欄位，其他位元組不變，原始資料不受影響', () => {
    const src = sample();
    const copy = src.slice();
    const out = applyRgtEdits(src, [{ button: 2, volume: 11 }]);
    expect(src).toEqual(copy);
    expect(out.length).toBe(src.length);
    expect(out.filter((b, i) => b !== src[i])).toHaveLength(1);
    expect(parseRgt(out)[1].parts[1]).toMatchObject({ volume: 11, reverb: 45 });
    expect(parseRgt(out)[0].parts[1]!.volume).toBe(115);
  });

  it('換音色時整組複製、保留原本音量與 Reverb，並更新長度欄位', () => {
    const donor = sample(104, 'D:/longer-voice-name.nlv');
    const src = applyRgtEdits(sample(), [{ button: 2, volume: 90 }]);
    const out = applyRgtEdits(src, [{ button: 2, voice: extractRgtVoice(donor, 1) }]);
    const slots = parseRgt(out);
    expect(slots[1].parts[1]).toMatchObject({ msb: 104, volume: 90, reverb: 45, voicePath: 'D:/longer-voice-name.nlv' });
    expect(slots[0].parts[1]).toMatchObject({ msb: 0, voicePath: 'D:/a.swv' });
    expect(slots).toHaveLength(3);
    expect(new DataView(out.buffer).getUint32(16)).toBe(out.length);
    // 換回原音色後應與換之前完全相同
    expect(applyRgtEdits(out, [{ button: 2, voice: extractRgtVoice(src, 1) }])).toEqual(src);
  });

  it('依音色庫換音色只寫編號並清空路徑', () => {
    const src = sample();
    const out = applyRgtEdits(src, [{ button: 2, voiceCode: { msb: 104, lsb: 21, pc: 0 } }]);
    const slots = parseRgt(out);
    expect(slots[1].parts[1]).toMatchObject({ msb: 104, lsb: 21, pc: 0, volume: 115, reverb: 45, voicePath: '' });
    expect(slots[0].parts[1]).toMatchObject({ msb: 0, voicePath: 'D:/a.swv' });
    expect(out.length).toBe(src.length - 'D:/a.swv'.length);
    expect(new DataView(out.buffer).getUint32(16)).toBe(out.length);
  });

  it('Right2 可單獨開關與修改，不影響 Right1', () => {
    const src = sample();
    const out = applyRgtEdits(src, [{ button: 1, part: 2, on: true, volume: 80, reverb: 30 }]);
    expect(out.filter((b, i) => b !== src[i])).toHaveLength(3);
    expect(parseRgt(out)[0].parts[2]).toMatchObject({ on: true, volume: 80, reverb: 30 });
    expect(parseRgt(out)[0].parts[1]).toEqual(parseRgt(src)[0].parts[1]);
    expect(parseRgt(out)[0].parts[3]).toBeNull();
    // 複製音色時保留目標原本的開關狀態
    const copied = applyRgtEdits(out, [{ button: 1, part: 2, voice: extractRgtVoice(sample(104), 1, 2) }]);
    expect(parseRgt(copied)[0].parts[2]).toMatchObject({ on: true, msb: 104, volume: 80 });
  });

  it('超出範圍、空白記憶或非 RGT 檔案時拒絕', () => {
    expect(() => applyRgtEdits(sample(), [{ button: 1, volume: 128 }])).toThrow();
    expect(() => applyRgtEdits(sample(), [{ button: 3, reverb: 10 }])).toThrow();
    expect(() => parseRgt(new Uint8Array([1, 2, 3, 4]))).toThrow();
  });
});
