import { describe, it, expect } from 'vitest';
import { YamahaPadModifier } from '../src/core/writer/pad-modifier';
import { YamahaWriter } from '../src/core/writer/yamaha-writer';
import { YamahaParser } from '../src/core/parser/yamaha-parser';
import { StyPlaybackEngine } from '../src/player/sty-playback-engine';
import type { YamahaFileParsed, MidiEvent } from '../src/core/models/types';

/**
 * 建構一份 480 PPQ、4/4 拍、含「曲中換音色」PAD 2 的測試 Multi Pad 專案
 * 模擬真實 5004-1_Xmas_PAD.PAD 的結構：
 * - PAD 1 (Track 1, CH 5): 單音色弦樂 (104-4-50)
 * - PAD 2 (Track 2, CH 7):
 *   - Bar 1 Beat 1 (tick 2):     U3 Upright (104-13-0) — 開頭標頭，0 音符
 *   - Bar 3 Beat 1 (tick 3840):  HeavenBell (104-0-100) — 第 4 小節 4 顆音符
 *   - Bar 8 Beat 1 (tick 13440): U3 Upright (104-13-0) — 第 8、12 小節 6 顆音符
 */
function createMidTrackVoicePad(): YamahaFileParsed {
  const ticksPerBar = 480 * 4; // 1920

  const track0Events: MidiEvent[] = [
    { delta: 0, type: 'meta', metaType: 1, text: 'CM0000' },
    { delta: 0, type: 'meta', metaType: 1, text: 'RP0000' },
    { delta: 0, type: 'meta', metaType: 1, text: 'N1Pad1' },
    { delta: 0, type: 'meta', metaType: 1, text: 'N2Pad2' },
    { delta: 0, type: 'meta', metaType: 1, text: 'N3Pad3' },
    { delta: 0, type: 'meta', metaType: 1, text: 'N4Pad4' },
    { delta: 0, type: 'meta', metaType: 1, text: 'I1S809' },
    { delta: 0, type: 'meta', metaType: 1, text: 'I2S809' },
    { delta: 0, type: 'meta', metaType: 1, text: 'I3S809' },
    { delta: 0, type: 'meta', metaType: 1, text: 'I4S809' },
    { delta: 0, type: 'meta', metaType: 0x58, metaData: new Uint8Array([4, 2, 24, 8]) },
    { delta: 0, type: 'meta', metaType: 0x51, metaData: new Uint8Array([0x07, 0xD7, 0x84]) },
    { delta: 0, type: 'meta', metaType: 0x2f, metaData: new Uint8Array(0) },
  ];

  // PAD 1: 單音色
  const pad1Events: MidiEvent[] = [
    { delta: 0, type: 'controlChange', channel: 5, controller: 0, value: 104 },
    { delta: 0, type: 'controlChange', channel: 5, controller: 32, value: 4 },
    { delta: 0, type: 'programChange', channel: 5, program: 49 },
    { delta: 0, type: 'controlChange', channel: 5, controller: 7, value: 80 },
    { delta: 0, type: 'noteOn', channel: 5, noteNumber: 60, velocity: 90 },
    { delta: 480, type: 'noteOff', channel: 5, noteNumber: 60, velocity: 0 },
    { delta: ticksPerBar * 3, type: 'meta', metaType: 0x2f, metaData: new Uint8Array(0) },
  ];

  // PAD 2: 3 次音色切換 (Bar 1 標頭 -> Bar 3 HeavenBell -> Bar 8 U3 Upright)
  const pad2Abs: Array<{ tick: number; ev: MidiEvent }> = [
    // Bar 1 Beat 1 (tick 2): U3 Upright (104-13-0, 面板碼 104-13-1)
    { tick: 2, ev: { delta: 0, type: 'controlChange', channel: 7, controller: 0, value: 104 } },
    { tick: 2, ev: { delta: 0, type: 'controlChange', channel: 7, controller: 32, value: 13 } },
    { tick: 2, ev: { delta: 0, type: 'programChange', channel: 7, program: 0 } },
    { tick: 2, ev: { delta: 0, type: 'controlChange', channel: 7, controller: 7, value: 80 } },

    // Bar 3 Beat 1 (tick 3840): HeavenBell (104-0-100, 面板碼 104-0-101)
    { tick: ticksPerBar * 2, ev: { delta: 0, type: 'controlChange', channel: 7, controller: 0, value: 104 } },
    { tick: ticksPerBar * 2, ev: { delta: 0, type: 'controlChange', channel: 7, controller: 32, value: 0 } },
    { tick: ticksPerBar * 2, ev: { delta: 0, type: 'programChange', channel: 7, program: 100 } },

    // Bar 4 (ticksPerBar * 3 = 5760): 4 顆鐘聲音符 F5-E5-D5-C5
    { tick: ticksPerBar * 3 + 0, ev: { delta: 0, type: 'noteOn', channel: 7, noteNumber: 77, velocity: 90 } },
    { tick: ticksPerBar * 3 + 400, ev: { delta: 0, type: 'noteOff', channel: 7, noteNumber: 77, velocity: 0 } },
    { tick: ticksPerBar * 3 + 480, ev: { delta: 0, type: 'noteOn', channel: 7, noteNumber: 76, velocity: 90 } },
    { tick: ticksPerBar * 3 + 880, ev: { delta: 0, type: 'noteOff', channel: 7, noteNumber: 76, velocity: 0 } },
    { tick: ticksPerBar * 3 + 960, ev: { delta: 0, type: 'noteOn', channel: 7, noteNumber: 74, velocity: 90 } },
    { tick: ticksPerBar * 3 + 1360, ev: { delta: 0, type: 'noteOff', channel: 7, noteNumber: 74, velocity: 0 } },
    { tick: ticksPerBar * 3 + 1440, ev: { delta: 0, type: 'noteOn', channel: 7, noteNumber: 72, velocity: 90 } },
    { tick: ticksPerBar * 3 + 1840, ev: { delta: 0, type: 'noteOff', channel: 7, noteNumber: 72, velocity: 0 } },

    // Bar 8 Beat 1 (ticksPerBar * 7 = 13440): 切回 U3 Upright (104-13-0) 且同 Tick 起音
    { tick: ticksPerBar * 7, ev: { delta: 0, type: 'controlChange', channel: 7, controller: 0, value: 104 } },
    { tick: ticksPerBar * 7, ev: { delta: 0, type: 'controlChange', channel: 7, controller: 32, value: 13 } },
    { tick: ticksPerBar * 7, ev: { delta: 0, type: 'programChange', channel: 7, program: 0 } },
    // Bar 8: 3 顆音符
    { tick: ticksPerBar * 7 + 0, ev: { delta: 0, type: 'noteOn', channel: 7, noteNumber: 60, velocity: 85 } },
    { tick: ticksPerBar * 7 + 400, ev: { delta: 0, type: 'noteOff', channel: 7, noteNumber: 60, velocity: 0 } },
    { tick: ticksPerBar * 7 + 480, ev: { delta: 0, type: 'noteOn', channel: 7, noteNumber: 64, velocity: 85 } },
    { tick: ticksPerBar * 7 + 880, ev: { delta: 0, type: 'noteOff', channel: 7, noteNumber: 64, velocity: 0 } },
    { tick: ticksPerBar * 7 + 960, ev: { delta: 0, type: 'noteOn', channel: 7, noteNumber: 67, velocity: 85 } },
    { tick: ticksPerBar * 7 + 1360, ev: { delta: 0, type: 'noteOff', channel: 7, noteNumber: 67, velocity: 0 } },
    // Bar 12 (ticksPerBar * 11 = 21120): 3 顆音符
    { tick: ticksPerBar * 11 + 0, ev: { delta: 0, type: 'noteOn', channel: 7, noteNumber: 55, velocity: 85 } },
    { tick: ticksPerBar * 11 + 400, ev: { delta: 0, type: 'noteOff', channel: 7, noteNumber: 55, velocity: 0 } },
    { tick: ticksPerBar * 11 + 480, ev: { delta: 0, type: 'noteOn', channel: 7, noteNumber: 59, velocity: 85 } },
    { tick: ticksPerBar * 11 + 880, ev: { delta: 0, type: 'noteOff', channel: 7, noteNumber: 59, velocity: 0 } },
    { tick: ticksPerBar * 11 + 960, ev: { delta: 0, type: 'noteOn', channel: 7, noteNumber: 62, velocity: 85 } },
    { tick: ticksPerBar * 11 + 1360, ev: { delta: 0, type: 'noteOff', channel: 7, noteNumber: 62, velocity: 0 } },
    { tick: ticksPerBar * 12, ev: { delta: 0, type: 'meta', metaType: 0x2f, metaData: new Uint8Array(0) } },
  ];

  let prevTick = 0;
  const pad2Events: MidiEvent[] = pad2Abs.map((item) => {
    const delta = Math.max(0, item.tick - prevTick);
    prevTick = item.tick;
    return { ...item.ev, delta };
  });

  const emptyTrackEvents: MidiEvent[] = [
    { delta: 0, type: 'meta', metaType: 0x2f, metaData: new Uint8Array(0) },
  ];

  const parsed: YamahaFileParsed = {
    format: 'PAD',
    midiFormat: 1,
    division: 480,
    tempo: 116,
    timeSignature: { numerator: 4, denominator: 4 },
    tracks: [
      { index: 0, events: track0Events, rawChunk: new Uint8Array(0) },
      { index: 1, events: pad1Events, rawChunk: new Uint8Array(0) },
      { index: 2, events: pad2Events, rawChunk: new Uint8Array(0) },
      { index: 3, events: [...emptyTrackEvents], rawChunk: new Uint8Array(0) },
      { index: 4, events: [...emptyTrackEvents], rawChunk: new Uint8Array(0) },
    ],
    sections: [],
    parts: [],
    customChunks: [],
    padConfig: {
      names: ['Pad1', 'Pad2', 'Pad3', 'Pad4'],
      icons: ['S809', 'S809', 'S809', 'S809'],
      repeatFlags: [false, false, false, false],
      chordMatchFlags: [false, false, false, false],
    },
  };

  for (const trk of parsed.tracks) {
    YamahaPadModifier.rebuildTrackRawChunk(trk);
  }
  return parsed;
}

describe('【任務 4-1D 階段一】Multi Pad 曲中換音色解析與單段安全替換', () => {
  it('能完整解析 PAD 2 三次音色切換（含 0 音符開頭標頭與各段音符數），且單音色 PAD 1 不誤判', () => {
    const parsed = createMidTrackVoicePad();
    const diag = YamahaPadModifier.analyzePadProject(parsed);

    const pad1 = diag.tracks.find(t => t.padNum === 1)!;
    expect(pad1.hasMidTrackVoiceChanges).toBe(false);
    expect(pad1.distinctVoiceCount).toBe(1);
    expect(pad1.voiceChanges?.length).toBe(1);

    const pad2 = diag.tracks.find(t => t.padNum === 2)!;
    expect(pad2.hasMidTrackVoiceChanges).toBe(true);
    expect(pad2.distinctVoiceCount).toBe(2);
    expect(pad2.voiceChanges).toBeDefined();
    expect(pad2.voiceChanges!.length).toBe(3);

    const [vc0, vc1, vc2] = pad2.voiceChanges!;
    // #1: Bar 1 Beat 1 開頭標頭 (0 音符)
    expect(vc0.bar).toBe(1);
    expect(vc0.beat).toBe(1);
    expect(vc0.panelCode).toBe('104-13-1');
    expect(vc0.noteCountInSegment).toBe(0);
    expect(vc0.isHeaderOnly).toBe(true);

    // #2: Bar 3 Beat 1 HeavenBell (第 4 小節 4 顆音符)
    expect(vc1.bar).toBe(3);
    expect(vc1.beat).toBe(1);
    expect(vc1.panelCode).toBe('104-0-101');
    expect(vc1.noteCountInSegment).toBe(4);
    expect(vc1.activeBarRangeLabel).toBe('第 4 節');
    expect(vc1.isHeaderOnly).toBe(false);

    // #3: Bar 8 Beat 1 U3 Upright (第 8~12 節 6 顆音符)
    expect(vc2.bar).toBe(8);
    expect(vc2.beat).toBe(1);
    expect(vc2.panelCode).toBe('104-13-1');
    expect(vc2.noteCountInSegment).toBe(6);
    expect(vc2.activeBarRangeLabel).toBe('第 8~12 節');
    expect(vc2.isHeaderOnly).toBe(false);

    // 小卡主音色應指向實際發聲音符最多的 U3 Upright
    expect(pad2.voiceInfo.panelCode).toBe('104-13-1');
  });

  it('replacePadVoiceChangeAtIndex 僅替換指定區段音色，不污染其他切換點且維持 Delta-Time 守恆與二進位 Round-Trip', () => {
    const parsed = createMidTrackVoicePad();
    const notesBefore = YamahaPadModifier.extractTrackNotes(parsed.tracks[2]);

    // 僅將第 2 個切換點（Bar 3 的 HeavenBell 104-0-101）更換為 104-1-12 (msb=104, lsb=1, pc=11)
    const ok = YamahaPadModifier.replacePadVoiceChangeAtIndex(parsed, 2, 1, {
      msb: 104,
      lsb: 1,
      pc: 11,
    });
    expect(ok).toBe(true);

    // 執行完整二進位匯出再解析 Round-Trip
    const exportedBytes = YamahaWriter.write(parsed);
    const reparsed = YamahaParser.parse(exportedBytes);
    const diagAfter = YamahaPadModifier.analyzePadProject(reparsed);
    const pad2After = diagAfter.tracks.find(t => t.padNum === 2)!;

    expect(pad2After.voiceChanges!.length).toBe(3);
    // Bar 1 與 Bar 8 必須絲毫未動
    expect(pad2After.voiceChanges![0].panelCode).toBe('104-13-1');
    expect(pad2After.voiceChanges![2].panelCode).toBe('104-13-1');
    // Bar 3 已成功更新為 104-1-12
    expect(pad2After.voiceChanges![1].msb).toBe(104);
    expect(pad2After.voiceChanges![1].lsb).toBe(1);
    expect(pad2After.voiceChanges![1].pc).toBe(11);
    expect(pad2After.voiceChanges![1].panelCode).toBe('104-1-12');

    // 驗證所有音符的時間軸與音高 100% 守恆（0 偏移）
    const notesAfter = YamahaPadModifier.extractTrackNotes(reparsed.tracks[2]);
    expect(notesAfter).toEqual(notesBefore);
  });

  it('替換與 NoteOn 同 Tick 的切換點（Bar 8）時，CC0 -> CC32 -> PC 嚴格排在同 Tick 之 NoteOn 之前', () => {
    const parsed = createMidTrackVoicePad();
    const ok = YamahaPadModifier.replacePadVoiceChangeAtIndex(parsed, 2, 2, {
      msb: 104,
      lsb: 21,
      pc: 0,
    });
    expect(ok).toBe(true);

    const track2 = parsed.tracks[2];
    const targetTick = 480 * 4 * 7; // Bar 8 Beat 1 = 13440
    let curTick = 0;
    const eventsAtTarget: MidiEvent[] = [];
    for (const ev of track2.events) {
      curTick += ev.delta;
      if (curTick === targetTick) {
        eventsAtTarget.push(ev);
      }
    }

    const idxCC0 = eventsAtTarget.findIndex(e => e.type === 'controlChange' && e.controller === 0);
    const idxCC32 = eventsAtTarget.findIndex(e => e.type === 'controlChange' && e.controller === 32);
    const idxPC = eventsAtTarget.findIndex(e => e.type === 'programChange');
    const idxNoteOn = eventsAtTarget.findIndex(e => e.type === 'noteOn');

    expect(idxCC0).toBeGreaterThanOrEqual(0);
    expect(idxCC32).toBeGreaterThan(idxCC0);
    expect(idxPC).toBeGreaterThan(idxCC32);
    expect(idxNoteOn).toBeGreaterThan(idxPC);
  });
});

describe('【任務 4-1D 階段二】StyPlaybackEngine 曲中動態換音色排程與即時刷新', () => {
  it('loadSongMode 正確萃取 PAD 2 三次音色切換點，且任意時間點查詢皆命中正確樂器', () => {
    const parsed = createMidTrackVoicePad();
    const engine = new StyPlaybackEngine();
    engine.loadParsed(parsed);
    const loaded = engine.loadSongMode(1);
    expect(loaded).toBe(true);

    const ch7Changes = engine.getSectionVoiceChangeEvents().filter(vc => vc.channel === 7);
    expect(ch7Changes.length).toBe(3);
    expect(ch7Changes[0]).toMatchObject({ relTick: 2, msb: 104, lsb: 13, pc: 0 });
    expect(ch7Changes[1]).toMatchObject({ relTick: 3840, msb: 104, lsb: 0, pc: 100 });
    expect(ch7Changes[2]).toMatchObject({ relTick: 13440, msb: 104, lsb: 13, pc: 0 });

    // Bar 1 (tick 2) -> U3 Upright
    const atBar1 = engine.getEffectiveVoiceChangeAtTick(7, 2);
    expect(atBar1?.msb).toBe(104);
    expect(atBar1?.lsb).toBe(13);
    expect(atBar1?.pc).toBe(0);

    // Bar 4 (tick 5760) -> HeavenBell
    const atBar4 = engine.getEffectiveVoiceChangeAtTick(7, 5760);
    expect(atBar4?.msb).toBe(104);
    expect(atBar4?.lsb).toBe(0);
    expect(atBar4?.pc).toBe(100);

    // Bar 8 (tick 13440) -> 切回 U3 Upright
    const atBar8 = engine.getEffectiveVoiceChangeAtTick(7, 13440);
    expect(atBar8?.msb).toBe(104);
    expect(atBar8?.lsb).toBe(13);
    expect(atBar8?.pc).toBe(0);
  });

  it('單段替換後呼叫 refreshSongVoiceChanges 立即更新播放引擎排程，且不影響其他區段', () => {
    const parsed = createMidTrackVoicePad();
    const engine = new StyPlaybackEngine();
    engine.loadParsed(parsed);
    engine.loadSongMode(1);

    // 單獨將 Bar 3 的 HeavenBell 換成 104-1-12 (msb=104, lsb=1, pc=11)
    const ok = YamahaPadModifier.replacePadVoiceChangeAtIndex(parsed, 2, 1, {
      msb: 104,
      lsb: 1,
      pc: 11,
    });
    expect(ok).toBe(true);

    engine.refreshSongVoiceChanges(7);

    // Bar 4 當下生效音色應立即更新為 104-1-12
    const atBar4 = engine.getEffectiveVoiceChangeAtTick(7, 5760);
    expect(atBar4).toMatchObject({ msb: 104, lsb: 1, pc: 11 });

    // Bar 1 與 Bar 8 維持原 U3 Upright
    expect(engine.getEffectiveVoiceChangeAtTick(7, 2)).toMatchObject({ msb: 104, lsb: 13, pc: 0 });
    expect(engine.getEffectiveVoiceChangeAtTick(7, 13440)).toMatchObject({ msb: 104, lsb: 13, pc: 0 });
  });
});

describe('【任務 4-1D 階段三】新增 / 臨時客串 / 刪除曲中換音色與休止空檔檢查', () => {
  it('單音色 PAD 1 插入「臨時客串（第 2~2 節 HeavenBell）」自動於第 3 節切回原弦樂，且二進位 Round-Trip 音符 0 偏移', () => {
    const parsed = createMidTrackVoicePad();
    const notesBefore = YamahaPadModifier.extractTrackNotes(parsed.tracks[1]);

    const res = YamahaPadModifier.insertPadVoiceChange(parsed, 1, {
      bar: 2,
      beat: 1,
      voice: { msb: 104, lsb: 0, pc: 100 }, // HeavenBell
      mode: 'temporary',
      endBar: 2,
    });
    expect(res.success).toBe(true);
    expect(res.insertedTick).toBe(1920);
    expect(res.restoreTick).toBe(3840);

    const exported = YamahaWriter.write(parsed);
    const reparsed = YamahaParser.parse(exported);
    const diag = YamahaPadModifier.analyzePadProject(reparsed);
    const pad1 = diag.tracks.find(t => t.padNum === 1)!;

    expect(pad1.hasMidTrackVoiceChanges).toBe(true);
    expect(pad1.voiceChanges!.length).toBe(3);
    // #1 Bar 1: 原弦樂 104-4-50
    expect(pad1.voiceChanges![0]).toMatchObject({ bar: 1, msb: 104, lsb: 4, pc: 49 });
    // #2 Bar 2: 臨時客串 HeavenBell 104-0-101
    expect(pad1.voiceChanges![1]).toMatchObject({ bar: 2, msb: 104, lsb: 0, pc: 100 });
    // #3 Bar 3: 自動切回原弦樂 104-4-50
    expect(pad1.voiceChanges![2]).toMatchObject({ bar: 3, msb: 104, lsb: 4, pc: 49 });

    // 音符時間軸 100% 守恆
    expect(YamahaPadModifier.extractTrackNotes(reparsed.tracks[1])).toEqual(notesBefore);
  });

  it('checkVoiceSwitchRestGap 能正確偵測切換點落在音符持續期間或休止空檔過短並回傳警示', () => {
    const parsed = createMidTrackVoicePad();
    // PAD 1 第 1 節有顆音符 tick 0 ~ 480
    const overlap = YamahaPadModifier.checkVoiceSwitchRestGap(parsed, 1, 240);
    expect(overlap.hasWarning).toBe(true);
    expect(overlap.warningZh).toContain('切斷前音尾音');

    const tightGap = YamahaPadModifier.checkVoiceSwitchRestGap(parsed, 1, 520); // 距離 480 僅 40 ticks < 120
    expect(tightGap.hasWarning).toBe(true);
    expect(tightGap.warningZh).toContain('休止空檔');

    const safeGap = YamahaPadModifier.checkVoiceSwitchRestGap(parsed, 1, 1920);
    expect(safeGap.hasWarning).toBe(false);
  });

  it('removePadVoiceChangeAtIndex 可安全刪除指定切換點，且保留最後 1 筆初始音色防呆不可刪除', () => {
    const parsed = createMidTrackVoicePad();
    const notesBefore = YamahaPadModifier.extractTrackNotes(parsed.tracks[2]);

    // 刪除 PAD 2 的 #2 (Bar 3 HeavenBell)
    expect(YamahaPadModifier.removePadVoiceChangeAtIndex(parsed, 2, 1)).toBe(true);
    let diag = YamahaPadModifier.analyzePadProject(parsed);
    let pad2 = diag.tracks.find(t => t.padNum === 2)!;
    expect(pad2.voiceChanges!.length).toBe(2);
    expect(pad2.hasMidTrackVoiceChanges).toBe(false); // 剩下 2 筆都是 U3 Upright

    // 再刪掉第 2 筆 -> 剩最後 1 筆
    expect(YamahaPadModifier.removePadVoiceChangeAtIndex(parsed, 2, 1)).toBe(true);
    diag = YamahaPadModifier.analyzePadProject(parsed);
    pad2 = diag.tracks.find(t => t.padNum === 2)!;
    expect(pad2.voiceChanges!.length).toBe(1);

    // 最後 1 筆防呆不可刪
    expect(YamahaPadModifier.removePadVoiceChangeAtIndex(parsed, 2, 0)).toBe(false);
    // 所有音符 100% 守恆
    expect(YamahaPadModifier.extractTrackNotes(parsed.tracks[2])).toEqual(notesBefore);
  });
});
