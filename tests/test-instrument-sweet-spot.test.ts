import { describe, it, expect } from 'vitest';
import {
  getSweetSpotProfile,
  decideOctaveRoute,
  evaluateShiftRoute,
  type SweetSpotTrackInput,
} from '../src/core/data/instrument-sweet-spot';
import { YamahaPadModifier } from '../src/core/writer/pad-modifier';

const mk = (padNum: number, category: string, min: number, max: number, avg: number): SweetSpotTrackInput =>
  ({ padNum, category, pitchMin: min, pitchMax: max, avgPitch: avg });

describe('任務 4-1C 模組一：樂器黃金音域與八度路線決策', () => {
  it('16 大分類黃金音域數值正確，Drums 不適用', () => {
    expect(getSweetSpotProfile('Guitar')!.sweetMax).toBe(81);
    expect(getSweetSpotProfile('Saxophone')!.sweetMax).toBe(86);
    expect(getSweetSpotProfile('Strings')!.sweetMax).toBe(88);
    expect(getSweetSpotProfile('Woodwind')!.sweetMax).toBe(91);
    expect(getSweetSpotProfile('Piano')!.sweetMax).toBe(96);
    expect(getSweetSpotProfile('Drums')).toBeNull();
    expect(getSweetSpotProfile('Unknown')!.sweetMax).toBe(96);
  });

  it('薩克斯風最高音 81：Am→Em (+7) 會衝到 88 超過 D6，改走低八度 (-5)；調性不變', () => {
    const d = decideOctaveRoute([mk(1, 'Saxophone', 64, 81, 72)], 7);
    expect(d.chosen).toBe('down');
    expect(d.semitones).toBe(-5);
    expect((d.semitones + 12) % 12).toBe(7); // 同一目標調性
  });

  it('鋼琴最高音 81：+7 → 88 仍在甜區，維持高八度', () => {
    const d = decideOctaveRoute([mk(1, 'Piano', 64, 81, 72)], 7);
    expect(d.chosen).toBe('up');
    expect(d.semitones).toBe(7);
  });

  it('多軌共用同一路線：任一軌超標則全體改走低八度', () => {
    const d = decideOctaveRoute(
      [mk(1, 'Piano', 60, 76, 68), mk(2, 'Guitar', 64, 79, 70)],
      7
    );
    expect(d.chosen).toBe('down'); // 吉他 79+7=86 > 81
    expect(d.semitones).toBe(-5);
  });

  it('向下路線會過低時維持高八度', () => {
    const d = decideOctaveRoute([mk(1, 'Woodwind', 60, 70, 65)], 7);
    // down: 55 < 60 低於下限 5；up: 77 在甜區 → 維持 up
    expect(d.chosen).toBe('up');
  });

  it('同調性 (0 半音) 不位移', () => {
    const d = decideOctaveRoute([mk(1, 'Guitar', 60, 90, 75)], 0);
    expect(d.semitones).toBe(0);
  });

  it('evaluateShiftRoute 正確計算超高與重心距離', () => {
    const r = evaluateShiftRoute([mk(1, 'Guitar', 60, 80, 70)], 5);
    expect(r.tracks[0].overflow).toBe(4); // 85-81
    expect(r.tracks[0].centerDistance).toBe(7); // |75-68|
  });

  it('recommendSemitoneShift 尊重使用者強制方向', () => {
    const diag: any = {
      tracks: [{
        padNum: 1, musicalType: 'MELODY_INTRO', pitchMin: 64, pitchMax: 81, avgPitch: 72,
        voiceInfo: { category: 'Saxophone' },
      }],
    };
    expect(YamahaPadModifier.recommendSemitoneShift(diag, 'Am', 'Em', 'auto').semitones).toBe(-5);
    expect(YamahaPadModifier.recommendSemitoneShift(diag, 'Am', 'Em', 'up').semitones).toBe(7);
    expect(YamahaPadModifier.recommendSemitoneShift(diag, 'Am', 'Em', 'down').semitones).toBe(-5);
  });

  it('transposePadKey：useSweetSpot 預設關閉維持舊黃金範本 (+7)，開啟後依甜區改走 -5', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const { YamahaParser } = await import('../src/core/parser/yamaha-parser');
    const file = path.resolve(__dirname, '../samples/2010-1_PAD.PAD');
    const load = () => YamahaParser.parse(new Uint8Array(fs.readFileSync(file)), 'PAD');
    const legacy = YamahaPadModifier.transposePadKey(load(), { sourceKey: 'Am', targetKey: 'Em' });
    expect(legacy.baseSemitoneShift).toBe(7);
    const smart = YamahaPadModifier.transposePadKey(load(), { sourceKey: 'Am', targetKey: 'Em', useSweetSpot: true });
    expect(smart.baseSemitoneShift).toBe(-5);
    expect(YamahaPadModifier.transposePadKey(load(), { sourceKey: 'Am', targetKey: 'Em', useSweetSpot: true, direction: 'up' }).baseSemitoneShift).toBe(7);
  });

  it('豎琴/揚琴/古箏/卡林巴/高音撥弦/短笛等寬音域與高音樂器，依音色名稱正確套用放寬上限', () => {
    expect(getSweetSpotProfile('Strings', 'OrchestralHarp')!.sweetMax).toBe(96);
    expect(getSweetSpotProfile('Strings', '豎琴')!.sweetMax).toBe(96);
    expect(getSweetSpotProfile('Strings', 'YangQin')!.sweetMax).toBe(96);
    expect(getSweetSpotProfile('Strings', 'PizzicatoGlocken')!.sweetMax).toBe(96);
    expect(getSweetSpotProfile('Strings', 'Live! Strings')!.sweetMax).toBe(88);

    expect(getSweetSpotProfile('Guitar', 'Koto')!.sweetMax).toBe(96);
    expect(getSweetSpotProfile('Guitar', 'TaishoKoto')!.sweetMax).toBe(96);
    expect(getSweetSpotProfile('Guitar', 'Kalimba')!.sweetMax).toBe(96);
    expect(getSweetSpotProfile('Guitar', 'Mandolin')!.sweetMax).toBe(88);
    expect(getSweetSpotProfile('Guitar', 'Ukulele')!.sweetMax).toBe(88);
    expect(getSweetSpotProfile('Guitar', 'PiPa')!.sweetMax).toBe(88);
    expect(getSweetSpotProfile('Guitar', 'Banjo1')!.sweetMax).toBe(88);
    expect(getSweetSpotProfile('Guitar', 'SteelGuitar')!.sweetMax).toBe(81);

    expect(getSweetSpotProfile('Woodwind', 'Piccolo')!.sweetMax).toBe(96);
    expect(getSweetSpotProfile('Woodwind', 'Flute')!.sweetMax).toBe(91);

    // C -> F (+5)：豎琴最高音 C6(84) -> F6(89) 仍在 C7(96) 內，應維持 +5 而不拉低至 -7
    const d = decideOctaveRoute(
      [
        { padNum: 2, category: 'Piano', pitchMin: 47, pitchMax: 77, avgPitch: 60 },
        { padNum: 4, category: 'Strings', voiceName: 'OrchestralHarp', pitchMin: 65, pitchMax: 84, avgPitch: 75 },
      ],
      5
    );
    expect(d.chosen).toBe('up');
    expect(d.semitones).toBe(5);
  });

  it('近距離向上移調 (如 C→F +5 vs -7) 若僅輕微超標 1~2 半音，優先維持向上避免低音部過度下沉', () => {
    // Strings 上限 88：84 + 5 = 89 (僅超標 1 半音)，不應為了 1 半音把全組拖去走 -7
    const d1 = decideOctaveRoute(
      [
        mk(2, 'Piano', 47, 77, 60),
        mk(4, 'Strings', 65, 84, 75),
      ],
      5
    );
    expect(d1.chosen).toBe('up');
    expect(d1.semitones).toBe(5);

    // 但若向上 +5 超標達 4 半音 (如 Guitar 80+5=85 > 81)，則仍應改走低八度 -7
    const d2 = decideOctaveRoute([mk(1, 'Guitar', 60, 80, 70)], 5);
    expect(d2.chosen).toBe('down');
    expect(d2.semitones).toBe(-7);
  });
});
