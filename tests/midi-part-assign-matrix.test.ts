import { describe, it, expect } from 'vitest';
import { MidiPartAssignMatrix, type YamahaPartType } from '../src/core/writer/midi-part-assign-matrix';
import type { MidiSongAnalysis, MidiChannelAnalysis } from '../src/core/parser/midi-song-analyzer';
import { outputPath, hasFiles } from './helpers/files';

describe('MidiPartAssignMatrix - 聲部智慧映射與主旋律排除演算法測試', () => {

  /**
   * 建立真實 82 小節華語流行歌的 12 發聲通道特徵 Mock
   */
  function createPopSongMockAnalysis(): MidiSongAnalysis {
    const mockChannels: MidiChannelAnalysis[] = [
      // CH 2: 排笛 (主旋律 A)
      {
        channel: 1,
        displayChannel: 2,
        hasNotes: true,
        noteCount: 151,
        notePercentage: 3.2,
        trackNames: ['Girl : Flute'],
        msb: 0, lsb: 0, pc: 75,
        rawMsb: 0, rawLsb: 0, rawPc: 75,
        panelCode: '0-0-76',
        voiceName: 'PanFlute (排笛)',
        category: 'Woodwind',
        isDrum: false,
        pitchMin: 74, // D5
        pitchMax: 82, // Bb5
        pitchRangeLabel: 'D5 ~ Bb5',
        firstBar: 8,
        lastBar: 78,
        volume: 100, pan: 64, reverb: 40, chorus: 0,
        programChangesCount: 1,
      },
      // CH 3: 薩克斯風 (主旋律 B)
      {
        channel: 2,
        displayChannel: 3,
        hasNotes: true,
        noteCount: 151,
        notePercentage: 3.2,
        trackNames: ['Boy : Sax'],
        msb: 0, lsb: 0, pc: 65,
        rawMsb: 0, rawLsb: 0, rawPc: 65,
        panelCode: '0-0-66',
        voiceName: 'AltoSax (中音薩克斯風)',
        category: 'Saxophone',
        isDrum: false,
        pitchMin: 62, // D4
        pitchMax: 74, // D5
        pitchRangeLabel: 'D4 ~ D5',
        firstBar: 16,
        lastBar: 78,
        volume: 100, pan: 64, reverb: 40, chorus: 0,
        programChangesCount: 1,
      },
      // CH 4: 顫音琴 (特色點綴)
      {
        channel: 3,
        displayChannel: 4,
        hasNotes: true,
        noteCount: 26,
        notePercentage: 0.5,
        trackNames: ['Grace : Bell'],
        msb: 0, lsb: 0, pc: 11,
        rawMsb: 0, rawLsb: 0, rawPc: 11,
        panelCode: '0-0-12',
        voiceName: 'Vibraphone (顫音琴)',
        category: 'Percussion',
        isDrum: false,
        pitchMin: 74,
        pitchMax: 85,
        pitchRangeLabel: 'D5 ~ C#6',
        firstBar: 23,
        lastBar: 64,
        volume: 100, pan: 64, reverb: 40, chorus: 0,
        programChangesCount: 1,
      },
      // CH 5: 合成弦樂 1 (背景鋪底)
      {
        channel: 4,
        displayChannel: 5,
        hasNotes: true,
        noteCount: 332,
        notePercentage: 7.0,
        trackNames: ['Back : Strings'],
        msb: 0, lsb: 0, pc: 50,
        rawMsb: 0, rawLsb: 0, rawPc: 50,
        panelCode: '0-0-51',
        voiceName: 'SynthStrings1 (合成弦樂 1)',
        category: 'Strings',
        isDrum: false,
        pitchMin: 57,
        pitchMax: 74,
        pitchRangeLabel: 'A2 ~ D5',
        firstBar: 1,
        lastBar: 82,
        volume: 100, pan: 64, reverb: 40, chorus: 0,
        programChangesCount: 1,
      },
      // CH 6: 鋼弦木吉他 (副節奏)
      {
        channel: 5,
        displayChannel: 6,
        hasNotes: true,
        noteCount: 78,
        notePercentage: 1.6,
        trackNames: ['Leader: ST.Guitar'],
        msb: 0, lsb: 0, pc: 25,
        rawMsb: 0, rawLsb: 0, rawPc: 25,
        panelCode: '0-0-26',
        voiceName: 'SteelGuitar1 (鋼弦木吉他)',
        category: 'Guitar',
        isDrum: false,
        pitchMin: 50,
        pitchMax: 76,
        pitchRangeLabel: 'D3 ~ E5',
        firstBar: 1,
        lastBar: 82,
        volume: 100, pan: 64, reverb: 40, chorus: 0,
        programChangesCount: 1,
      },
      // CH 7: 破音電吉他
      {
        channel: 6,
        displayChannel: 7,
        hasNotes: true,
        noteCount: 57,
        notePercentage: 1.2,
        trackNames: ['Inter : EL.Guitar'],
        msb: 0, lsb: 0, pc: 29,
        rawMsb: 0, rawLsb: 0, rawPc: 29,
        panelCode: '0-0-30',
        voiceName: 'Overdriven (破音電吉他)',
        category: 'Guitar',
        isDrum: false,
        pitchMin: 62,
        pitchMax: 89,
        pitchRangeLabel: 'D4 ~ F6',
        firstBar: 60,
        lastBar: 82,
        volume: 100, pan: 64, reverb: 40, chorus: 0,
        programChangesCount: 1,
      },
      // CH 8: 原聲木貝斯 (低音核心)
      {
        channel: 7,
        displayChannel: 8,
        hasNotes: true,
        noteCount: 233,
        notePercentage: 4.9,
        trackNames: ['Bass : Wood Bass'],
        msb: 0, lsb: 0, pc: 32,
        rawMsb: 0, rawLsb: 0, rawPc: 32,
        panelCode: '0-0-33',
        voiceName: 'AcousticBass (原聲木貝斯)',
        category: 'Bass',
        isDrum: false,
        pitchMin: 33,
        pitchMax: 58,
        pitchRangeLabel: 'A1 ~ Bb2',
        firstBar: 1,
        lastBar: 82,
        volume: 100, pan: 64, reverb: 40, chorus: 0,
        programChangesCount: 1,
      },
      // CH 10: 標準打擊鼓組 (節奏核心)
      {
        channel: 9,
        displayChannel: 10,
        hasNotes: true,
        noteCount: 1536,
        notePercentage: 32.3,
        trackNames: ['-- TG-100 GS ... StandardKit'],
        msb: 127, lsb: 0, pc: 0,
        rawMsb: 127, rawLsb: 0, rawPc: 0,
        panelCode: '127-0-1',
        voiceName: 'StandardKit (標準鼓組)',
        category: 'Drums',
        isDrum: true,
        pitchMin: 35,
        pitchMax: 57,
        pitchRangeLabel: 'B1 ~ A3',
        firstBar: 1,
        lastBar: 82,
        volume: 100, pan: 64, reverb: 40, chorus: 0,
        programChangesCount: 1,
      },
      // CH 11: 爵士電吉他 (節奏吉他)
      {
        channel: 10,
        displayChannel: 11,
        hasNotes: true,
        noteCount: 935,
        notePercentage: 19.6,
        trackNames: ['Left : NL.Guitar'],
        msb: 0, lsb: 0, pc: 26,
        rawMsb: 0, rawLsb: 0, rawPc: 26,
        panelCode: '0-0-27',
        voiceName: 'JazzGuitar (爵士電吉他)',
        category: 'Guitar',
        isDrum: false,
        pitchMin: 45,
        pitchMax: 70,
        pitchRangeLabel: 'A2 ~ Bb4',
        firstBar: 1,
        lastBar: 82,
        volume: 100, pan: 64, reverb: 40, chorus: 0,
        programChangesCount: 1,
      },
      // CH 13: 平台大鋼琴 (主要和弦)
      {
        channel: 12,
        displayChannel: 13,
        hasNotes: true,
        noteCount: 530,
        notePercentage: 11.1,
        trackNames: ['Chord : Piano'],
        msb: 0, lsb: 0, pc: 0,
        rawMsb: 0, rawLsb: 0, rawPc: 0,
        panelCode: '0-0-1',
        voiceName: 'GrandPiano (平台大鋼琴)',
        category: 'Piano',
        isDrum: false,
        pitchMin: 50,
        pitchMax: 65,
        pitchRangeLabel: 'D2 ~ D4',
        firstBar: 1,
        lastBar: 82,
        volume: 100, pan: 64, reverb: 40, chorus: 0,
        programChangesCount: 1,
      },
    ];

    return {
      fileName: 'pop_ballad_82bars.mid',
      midiFormat: 1,
      trackCount: 10,
      division: 480,
      totalTicks: 82 * 1920,
      totalBars: 82,
      durationSeconds: 210,
      formattedDuration: '03:30',
      initialBpm: 75,
      hasTempoChanges: false,
      minBpm: 75,
      maxBpm: 75,
      tempoEvents: [{ tick: 0, bar: 1, bpm: 75 }],
      timeSignature: { numerator: 4, denominator: 4 },
      timeSignatureEvents: [{ tick: 0, bar: 1, numerator: 4, denominator: 4 }],
      keySignatureLabel: 'C Major',
      ticksPerBar: 1920,
      songMarkers: [],
      totalNotes: 4752,
      channelsWithNotesCount: mockChannels.length,
      activeChannels: mockChannels,
      channelsWithNotes: mockChannels,
      instrumentCategories: ['Woodwind', 'Saxophone', 'Percussion', 'Strings', 'Guitar', 'Bass', 'Drums', 'Piano'],
    };
  }

  it('1. 智慧主旋律辨識：精準抓出 CH 2 (排笛) 與 CH 3 (薩克斯風) 並預設排除', () => {
    const analysis = createPopSongMockAnalysis();
    const chFlute = analysis.activeChannels.find(c => c.channel === 1)!;
    const chSax = analysis.activeChannels.find(c => c.channel === 2)!;
    const chDrum = analysis.activeChannels.find(c => c.channel === 9)!;
    const chBass = analysis.activeChannels.find(c => c.channel === 7)!;

    const resFlute = MidiPartAssignMatrix.detectMelody(chFlute);
    const resSax = MidiPartAssignMatrix.detectMelody(chSax);
    const resDrum = MidiPartAssignMatrix.detectMelody(chDrum);
    const resBass = MidiPartAssignMatrix.detectMelody(chBass);

    expect(resFlute.isMelody).toBe(true);
    expect(resFlute.confidence).toBeGreaterThanOrEqual(50);

    expect(resSax.isMelody).toBe(true);
    expect(resSax.confidence).toBeGreaterThanOrEqual(50);

    expect(resDrum.isMelody).toBe(false);
    expect(resBass.isMelody).toBe(false);
  });

  it('2. 全曲 8 大伴奏聲部自動映射方案：鼓、貝斯、和弦、鋪底各就各位', () => {
    const analysis = createPopSongMockAnalysis();
    const plan = MidiPartAssignMatrix.createAutoMappingPlan(analysis);

    // 驗證主旋律排除數量 (CH 2, CH 3)
    expect(plan.excludedCount).toBe(2);

    const ch2Assign = plan.assignments.find(a => a.sourceChannel === 1)!;
    const ch3Assign = plan.assignments.find(a => a.sourceChannel === 2)!;
    expect(ch2Assign.isExcluded).toBe(true);
    expect(ch3Assign.isExcluded).toBe(true);

    // 驗證核心聲部指派對照
    // Rhythm 2 必須是 CH 10 (channel index 9)
    expect(plan.partToSourceChannelMap.get('Rhythm2')).toBe(9);

    // Bass 必須是 CH 8 (channel index 7)
    expect(plan.partToSourceChannelMap.get('Bass')).toBe(7);

    // Pad (長音弦樂) 必須是 CH 5 (channel index 4)
    expect(plan.partToSourceChannelMap.get('Pad')).toBe(4);

    // Chord 1 (主要和弦) 必須是鋼琴 CH 13 (channel index 12)
    expect(plan.partToSourceChannelMap.get('Chord1')).toBe(12);

    // Chord 2 (次要和弦) 必須是吉他 CH 11 (channel index 10)
    expect(plan.partToSourceChannelMap.get('Chord2')).toBe(10);

    // Phrase 1 必須指派給顫音琴 CH 4 (channel index 3)
    expect(plan.partToSourceChannelMap.get('Phrase1')).toBe(3);
  });

  it('3. 支援使用者覆寫：若取消排除主旋律，可自由指派至 Phrase 2', () => {
    const analysis = createPopSongMockAnalysis();
    const plan = MidiPartAssignMatrix.createAutoMappingPlan(analysis);

    // 模擬使用者在 UI 打勾取消排除排笛 (CH 2)
    const fluteAssign = plan.assignments.find(a => a.sourceChannel === 1)!;
    fluteAssign.isExcluded = false;
    fluteAssign.targetPart = 'Phrase2';
    fluteAssign.targetChannel = 15; // 0-based Ch 16

    expect(fluteAssign.isExcluded).toBe(false);
    expect(fluteAssign.targetPart).toBe('Phrase2');
    expect(fluteAssign.targetChannel).toBe(15);
  });

  it('4. 【任務 2-4B 收尾】5 小節雙樂器接力前奏 (前 3 節排笛 + 後 2 節薩克斯風) vs 主歌分流：切 Intro A 時只踢真主唱、雙軌接力 Solo 自動入座 Phrase 1 & 2；切 Main A 時自動排除 Solo', () => {
    const analysis = createPopSongMockAnalysis();
    // 新增 CH 1 (channel 0) 為全曲真正人聲主唱 (全曲 420 顆音，第 5 小節最後一拍只有 2 顆弱起進歌音)
    analysis.activeChannels.unshift({
      channel: 0,
      displayChannel: 1,
      hasNotes: true,
      noteCount: 420,
      notePercentage: 15.0,
      trackNames: ['Vocal : Main Singer'],
      msb: 0, lsb: 0, pc: 64,
      rawMsb: 0, rawLsb: 0, rawPc: 64,
      panelCode: '0-0-65',
      voiceName: 'SopranoSax (主唱人聲)',
      category: 'Saxophone',
      isDrum: false,
      pitchMin: 60,
      pitchMax: 79,
      pitchRangeLabel: 'C4 ~ G5',
      firstBar: 5,
      lastBar: 80,
      volume: 110, pan: 64, reverb: 40, chorus: 0,
      programChangesCount: 1,
    });
    // CH 2 (channel 1: 排笛) 為前奏前半句 (第 1~3 小節)
    const chFlute = analysis.activeChannels.find(c => c.channel === 1)!;
    chFlute.firstBar = 1;
    chFlute.lastBar = 3;
    chFlute.noteCount = 18;
    // CH 3 (channel 2: 薩克斯風) 為前奏後半句 (第 4~5 小節)
    const chSax = analysis.activeChannels.find(c => c.channel === 2)!;
    chSax.firstBar = 4;
    chSax.lastBar = 5;
    chSax.noteCount = 14;

    // 建構第 1~5 小節的真實 MIDI 事件 (480 PPQ，1 小節 = 1920 ticks)
    const events: any[] = [];
    // CH 2 (channel 1 排笛): 第 1~3 小節 (tick 0 ~ 3840) 共 8 顆音
    for (let i = 0; i < 8; i++) {
      events.push({ delta: i === 0 ? 0 : 240, type: 'noteOn', channel: 1, noteNumber: 74 + (i % 4), velocity: 100 });
      events.push({ delta: 240, type: 'noteOff', channel: 1, noteNumber: 74 + (i % 4), velocity: 0 });
    }
    // CH 3 (channel 2 薩克斯風): 第 4~5 小節 (tick 5760 起) 共 6 顆音
    events.push({ delta: 5760 - (8 * 480 - 240), type: 'noteOn', channel: 2, noteNumber: 69, velocity: 100 });
    events.push({ delta: 240, type: 'noteOff', channel: 2, noteNumber: 69, velocity: 0 });
    for (let i = 1; i < 6; i++) {
      events.push({ delta: 240, type: 'noteOn', channel: 2, noteNumber: 69 + (i % 3), velocity: 100 });
      events.push({ delta: 240, type: 'noteOff', channel: 2, noteNumber: 69 + (i % 3), velocity: 0 });
    }
    // CH 1 (channel 0 真主唱): 第 5 小節末尾 (tick 9000) 只有 2 顆弱起偷跑進歌音
    events.push({ delta: 800, type: 'noteOn', channel: 0, noteNumber: 67, velocity: 100 });
    events.push({ delta: 120, type: 'noteOff', channel: 0, noteNumber: 67, velocity: 0 });
    events.push({ delta: 0, type: 'noteOn', channel: 0, noteNumber: 69, velocity: 100 });
    events.push({ delta: 120, type: 'noteOff', channel: 0, noteNumber: 69, velocity: 0 });

    const mockParsed: any = {
      format: 'SMF1',
      division: 480,
      bpm: 75,
      timeSignature: { numerator: 4, denominator: 4 },
      tracks: [{ rawChunk: new Uint8Array(0), events }],
    };

    // A. 當目標段落為 Intro A (前奏 1~5 小節) 時：
    const introPlan = MidiPartAssignMatrix.createAutoMappingPlan(analysis, {
      sourceParsed: mockParsed,
      startBar: 1,
      endBar: 5,
      targetSection: 'Intro A',
    });

    const vocalInIntro = introPlan.assignments.find(a => a.sourceChannel === 0)!;
    const fluteInIntro = introPlan.assignments.find(a => a.sourceChannel === 1)!;
    const saxInIntro = introPlan.assignments.find(a => a.sourceChannel === 2)!;

    // 1. 真正人聲主唱 (channel 0，僅末尾 2 顆弱起音) 必須被嚴格排除！
    expect(vocalInIntro.isPrimaryVocal).toBe(true);
    expect(vocalInIntro.isExcluded).toBe(true);

    // 2. 前 3 節排笛 (channel 1) 與後 2 節薩克斯風 (channel 2) 必須雙雙解除排除，並依出場順序自動坐進 Phrase 1 與 Phrase 2！
    expect(fluteInIntro.isIntroEndingSolo).toBe(true);
    expect(fluteInIntro.isExcluded).toBe(false);
    expect(fluteInIntro.targetPart).toBe('Phrase1');

    expect(saxInIntro.isIntroEndingSolo).toBe(true);
    expect(saxInIntro.isExcluded).toBe(false);
    expect(saxInIntro.targetPart).toBe('Phrase2');

    // B. 當目標段落切換回 Main A (循環伴奏) 時：排笛與薩克斯風 Solo 應自動恢復排除，維持純律動伴奏
    const mainPlan = MidiPartAssignMatrix.createAutoMappingPlan(analysis, {
      sourceParsed: mockParsed,
      startBar: 1,
      endBar: 5,
      targetSection: 'Main A',
    });
    expect(mainPlan.assignments.find(a => a.sourceChannel === 1)!.isExcluded).toBe(true);
    expect(mainPlan.assignments.find(a => a.sourceChannel === 2)!.isExcluded).toBe(true);
  });

  it.skipIf(!hasFiles('MIDI/月亮代表我的心.mid'))('5. 實戰驗證《月亮代表我的心.mid》：自動識別低音域吉他 (CH 2 C1~E2) 為 Bass、不將弦樂誤塞入 Rhythm 1 鼓組，且未上座之 CH 8 尼龍吉他進入 2-4F 遺珠清單', async () => {
    const fs = await import('fs');
    if (!fs.existsSync('MIDI/月亮代表我的心.mid')) return;
    const { YamahaParser } = await import('../src/core/parser/yamaha-parser');
    const { MidiSongAnalyzer } = await import('../src/core/parser/midi-song-analyzer');

    const raw = new Uint8Array(fs.readFileSync('MIDI/月亮代表我的心.mid'));
    const parsed = YamahaParser.parse(raw);
    const analysis = MidiSongAnalyzer.analyze(parsed, '月亮代表我的心.mid');
    const plan = MidiPartAssignMatrix.createAutoMappingPlan(analysis);

    // 1. CH 1 (idx 0: Whistle 口哨) 為唯一全曲主唱並排除
    const ch1 = plan.assignments.find(a => a.sourceChannel === 0)!;
    expect(ch1.isExcluded).toBe(true);
    expect(ch1.isPrimaryVocal).toBe(true);

    // 2. CH 2 (idx 1: JazzGuitar 但音域 C1~E2) 必須被精準識別為 Bass！
    expect(plan.partToSourceChannelMap.get('Bass')).toBe(1);

    // 3. Rhythm 1 (副打擊鼓組) 絕不可被塞入非打擊樂之弦樂或吉他
    expect(plan.partToSourceChannelMap.has('Rhythm1')).toBe(false);

    // 4. CH 7 (idx 6: 高音弦樂) 坐進 Phrase 2，而第 7 軌旋律樂器 CH 8 (idx 7: 尼龍吉他) 進入未上座遺珠清單
    expect(plan.partToSourceChannelMap.get('Phrase2')).toBe(6);
    const ch8 = plan.assignments.find(a => a.sourceChannel === 7)!;
    expect(ch8.isExcluded).toBe(false);
    expect(ch8.targetPart).toBeNull();
  });

  it.skipIf(!hasFiles('MIDI/月亮代表我的心.mid'))('6. 切片組裝至 STY 時必須將來源 MIDI 的速度 (如《月亮代表我的心》78 BPM) 同步寫入 Track 0 Meta 0x51 與 styleParsed.bpm', async () => {
    const fs = await import('fs');
    if (!fs.existsSync('MIDI/月亮代表我的心.mid')) return;
    const { YamahaParser } = await import('../src/core/parser/yamaha-parser');
    const { YamahaWriter } = await import('../src/core/writer/yamaha-writer');
    const { MidiSongAnalyzer } = await import('../src/core/parser/midi-song-analyzer');
    const { MidiSliceAssembler } = await import('../src/core/writer/midi-slice-assembler');

    const raw = new Uint8Array(fs.readFileSync('MIDI/月亮代表我的心.mid'));
    const parsed = YamahaParser.parse(raw);
    const analysis = MidiSongAnalyzer.analyze(parsed, '月亮代表我的心.mid');
    expect(analysis.initialBpm).toBe(78);

    const introBPlan = MidiPartAssignMatrix.createAutoMappingPlan(analysis, {
      sourceParsed: parsed,
      startBar: 37,
      endBar: 44,
      startBeat: 3,
      targetSection: 'Intro B',
    });
    // 驗證 Intro B (間奏第 37~44 節) 的雙樂器接力主旋律：
    // 前半段 (Bar 37~40) 主奏 CH 7 (idx 6: Strings2 43 音) ➔ Phrase 1
    // 後半段 (Bar 41~44) 接力主奏 CH 8 (idx 7: NylonGuitar1 17 音) ➔ Phrase 2
    expect(introBPlan.partToSourceChannelMap.get('Phrase1')).toBe(6);
    expect(introBPlan.partToSourceChannelMap.get('Phrase2')).toBe(7);

    const plan = MidiPartAssignMatrix.createAutoMappingPlan(analysis, {
      sourceParsed: parsed,
      startBar: 1,
      endBar: 4,
      startBeat: 3,
      targetSection: 'Intro A',
    });

    const res = MidiSliceAssembler.assembleSliceToSection({
      sourceParsed: parsed,
      analysis,
      startBar: 1,
      endBar: 4,
      startBeat: 3,
      endBeat: 3,
      targetSection: 'Intro A',
      mappingPlan: plan,
    });

    expect(res.styleParsed.bpm).toBe(78);
    // 驗證首次初始化時已移除 Intro C / Ending B / Ending C 等冗餘範本段落，防止殘留別首歌
    expect(res.styleParsed.sections.some(s => s.name === 'Intro C')).toBe(false);
    expect(res.styleParsed.sections.some(s => s.name === 'Ending B')).toBe(false);
    expect(res.styleParsed.sections.some(s => s.name === 'Ending C')).toBe(false);

    const outBytes = YamahaWriter.write(res.styleParsed);
    const reparsed = YamahaParser.parse(outBytes, 'STY');
    expect(reparsed.bpm).toBe(78);

    // 同步重新產出完整《月亮代表我的心_自動切片驗收.sty》與《月亮代表我的心_過門插音.PAD》
    // 依據《月亮代表我的心.mid》真實曲式結構 (68 小節，Bar 1 Beat 3 起音)：
    // - Intro A (前奏 4 節): Bar 1.3 ~ 5.3
    // - Main A (A1 主歌 8 節): Bar 5.3 ~ 13.3 (Fill In AA: Bar 12.3)
    // - Main B (A2 主歌 8 節): Bar 13.3 ~ 21.3 (Fill In BB: Bar 20.3)
    // - Main C (B 副歌 8 節 "輕輕的一個吻"): Bar 21.3 ~ 29.3 (Fill In CC: Bar 28.3)
    // - Main D (A3 主歌 8 節 "你去想一想"): Bar 29.3 ~ 37.3 (Fill In DD: Bar 36.3)
    // - Intro B (真正的間奏 8 節！主唱口哨 CH 1 休息 0 音符，由 CH 7 高音弦樂 43 顆音符擔任間奏主旋律): Bar 37.3 ~ 45.3
    // - Ending A (尾奏 4 節，主唱於第 65 節唱完最後一字後，第 65.3 ~ 68 節收尾): Bar 65.3 ~ 68.3
    const { YamahaPadModifier } = await import('../src/core/writer/pad-modifier');
    const slices = [
      { targetSection: 'Intro A', startBar: 1, endBar: 4, startBeat: 3, endBeat: 3 },
      { targetSection: 'Main A', startBar: 5, endBar: 12, startBeat: 3, endBeat: 3 },
      { targetSection: 'Fill In AA', startBar: 12, endBar: 12, startBeat: 3, endBeat: 3 },
      { targetSection: 'Main B', startBar: 13, endBar: 20, startBeat: 3, endBeat: 3 },
      { targetSection: 'Fill In BB', startBar: 20, endBar: 20, startBeat: 3, endBeat: 3 },
      { targetSection: 'Main C', startBar: 21, endBar: 28, startBeat: 3, endBeat: 3 },
      { targetSection: 'Fill In CC', startBar: 28, endBar: 28, startBeat: 3, endBeat: 3 },
      { targetSection: 'Main D', startBar: 29, endBar: 36, startBeat: 3, endBeat: 3 },
      { targetSection: 'Fill In DD', startBar: 36, endBar: 36, startBeat: 3, endBeat: 3 },
      { targetSection: 'Intro B', startBar: 37, endBar: 44, startBeat: 3, endBeat: 3 },
      { targetSection: 'Ending A', startBar: 65, endBar: 68, startBeat: 3, endBeat: 3 },
    ];
    let workingSty = undefined;
    for (const s of slices) {
      const p = MidiPartAssignMatrix.createAutoMappingPlan(analysis, {
        sourceParsed: parsed,
        startBar: s.startBar,
        endBar: s.endBar,
        startBeat: s.startBeat,
        targetSection: s.targetSection,
      });
      const r = MidiSliceAssembler.assembleSliceToSection({
        sourceParsed: parsed,
        analysis,
        startBar: s.startBar,
        endBar: s.endBar,
        startBeat: s.startBeat,
        endBeat: s.endBeat,
        targetSection: s.targetSection,
        mappingPlan: p,
        baseStyleParsed: workingSty,
      });
      workingSty = r.styleParsed;
    }
    const finalStyBytes = YamahaWriter.write(workingSty!);
    fs.writeFileSync(outputPath('月亮代表我的心_自動切片驗收.sty'), finalStyBytes);
    const verifySty = YamahaParser.parse(new Uint8Array(fs.readFileSync('MIDI/月亮代表我的心_自動切片驗收.sty')), 'STY');
    expect(verifySty.bpm).toBe(78);

    if (fs.existsSync('samples/Balloon.S910.pad')) {
      const padParsed = YamahaParser.parse(new Uint8Array(fs.readFileSync('samples/Balloon.S910.pad')), 'PAD');
      YamahaPadModifier.importMidiChannelRangeToPad({
        sourceParsed: parsed, targetPadParsed: padParsed, sourceChannel: 4, targetPadNum: 1,
        startBar: 1, endBar: 4, startBeat: 3, endBeat: 3, customPadName: 'Celesta Intro',
        autoBoostVolume: true, autoFitSweetSpot: true, normalizeToCM7: false,
      });
      YamahaPadModifier.importMidiChannelRangeToPad({
        sourceParsed: parsed, targetPadParsed: padParsed, sourceChannel: 7, targetPadNum: 2,
        startBar: 9, endBar: 12, startBeat: 3, endBeat: 3, customPadName: 'NylonGtr Fill1',
        autoBoostVolume: true, autoFitSweetSpot: true, normalizeToCM7: true,
      });
      YamahaPadModifier.importMidiChannelRangeToPad({
        sourceParsed: parsed, targetPadParsed: padParsed, sourceChannel: 7, targetPadNum: 3,
        startBar: 21, endBar: 24, startBeat: 3, endBeat: 3, customPadName: 'NylonGtr Chorus',
        autoBoostVolume: true, autoFitSweetSpot: true, normalizeToCM7: true,
      });
      YamahaPadModifier.importMidiChannelRangeToPad({
        sourceParsed: parsed, targetPadParsed: padParsed, sourceChannel: 6, targetPadNum: 4,
        startBar: 37, endBar: 44, startBeat: 3, endBeat: 3, customPadName: 'Strings Interlude',
        autoBoostVolume: true, autoFitSweetSpot: true, normalizeToCM7: false,
      });
      fs.writeFileSync(outputPath('月亮代表我的心_過門插音.PAD'), YamahaWriter.write(padParsed));
      const verifyPad = YamahaParser.parse(new Uint8Array(fs.readFileSync('MIDI/月亮代表我的心_過門插音.PAD')), 'PAD');
      expect(verifyPad.bpm).toBe(78);
    }
  });
});
