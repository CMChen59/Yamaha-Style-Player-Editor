import { describe, it, expect } from 'vitest';
import { parseRgt, applyRgtEdits } from '../src/core/rgt/rgt-file';

const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
const u16 = (n: number) => [n >> 8, n & 255];
const gpm = (id: number, data: number[]) => [...ascii('GPm'), id, ...u16(data.length), ...data];
const bhd = (type: number, data: number[]) => [...ascii('BHd'), type, ...u16(data.length), ...data];

/** 合成的最小 RGT：兩個標頭區塊、兩組有聲部的記憶、一組空白記憶 */
function sample(): Uint8Array {
  const voice = [0x7f, 0, 113, 75, 16, 122, 115, 64, 0, 0, 68, 88, 68, 45, 0];
  const slot = () =>
    bhd(0, [...gpm(0x01, ascii('New Regist')), ...gpm(0x09, [0, 0, ...ascii('I:/a.sty')]), ...gpm(0x0b, voice)]);
  return new Uint8Array([
    ...ascii('SpfF'), 0, 0,
    ...bhd(1, [0, 1, 0xff]),
    ...bhd(2, [0, 0]),
    ...slot(), ...slot(),
    ...bhd(0, gpm(0x01, ascii('Empty'))),
    ...ascii('FEnd'), 0, 0,
  ]);
}

describe('RGT 讀寫', () => {
  it('讀出記憶、伴奏路徑與 Right1 設定', () => {
    const slots = parseRgt(sample());
    expect(slots.map((s) => s.button)).toEqual([1, 2, 3]);
    expect(slots[0].stylePath).toBe('I:/a.sty');
    expect(slots[0].right1).toMatchObject({ msb: 0, lsb: 113, pc: 75, volume: 115, reverb: 45 });
    expect(slots[2].right1).toBeNull();
  });

  it('只改指定記憶的指定欄位，其他位元組不變，原始資料不受影響', () => {
    const src = sample();
    const copy = src.slice();
    const out = applyRgtEdits(src, [{ button: 2, volume: 11 }]);
    expect(src).toEqual(copy);
    expect(out.length).toBe(src.length);
    expect(out.filter((b, i) => b !== src[i])).toHaveLength(1);
    expect(parseRgt(out)[1].right1).toMatchObject({ volume: 11, reverb: 45 });
    expect(parseRgt(out)[0].right1!.volume).toBe(115);
  });

  it('超出範圍、空白記憶或非 RGT 檔案時拒絕', () => {
    expect(() => applyRgtEdits(sample(), [{ button: 1, volume: 128 }])).toThrow();
    expect(() => applyRgtEdits(sample(), [{ button: 3, reverb: 10 }])).toThrow();
    expect(() => parseRgt(new Uint8Array([1, 2, 3, 4]))).toThrow();
  });
});
