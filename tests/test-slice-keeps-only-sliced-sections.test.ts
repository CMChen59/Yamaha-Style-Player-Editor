import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import { YamahaParser } from '../src/core/parser/yamaha-parser';
import { MidiSongAnalyzer } from '../src/core/parser/midi-song-analyzer';
import { MidiSliceAssembler } from '../src/core/writer/midi-slice-assembler';
import { MidiPartAssignMatrix } from '../src/core/writer/midi-part-assign-matrix';
import { YamahaStyleSynthesizer } from '../src/core/writer/style-synthesizer';
import type { YamahaFileParsed } from '../src/core/models/types';

describe('切片產生的伴奏只含切入過的段落', () => {
  const midi = YamahaParser.parse(new Uint8Array(fs.readFileSync('容易受伤的女人.mid')));
  const analysis = MidiSongAnalyzer.analyze(midi, '容易受伤的女人.mid');

  function slice(targetSection: string, startBar: number, endBar: number, baseStyleParsed?: YamahaFileParsed) {
    const mappingPlan = MidiPartAssignMatrix.createAutoMappingPlan(analysis, { startBar, endBar, targetSection, sourceParsed: midi });
    return MidiSliceAssembler.assembleSliceToSection({ sourceParsed: midi, analysis, startBar, endBar, targetSection, mappingPlan, baseStyleParsed }).styleParsed;
  }

  /** 匯出再讀回後的演奏段落名稱 */
  function exportedSections(parsed: YamahaFileParsed): string[] {
    const reparsed = YamahaParser.parse(YamahaStyleSynthesizer.serializeToStyleFile(parsed), 'STY');
    return reparsed.sections.map((s) => s.name).filter((n) => !['SFF1', 'SFF2', 'SInt'].includes(n)).sort();
  }

  it('只切一個段落時，匯出檔只有那一段', () => {
    expect(exportedSections(slice('Intro A', 1, 5))).toEqual(['Intro A']);
  });

  it('陸續切入的段落會累積，沒切的段落不會出現', () => {
    let style = slice('Intro A', 1, 5);
    style = slice('Main A', 6, 13, style);
    style = slice('Main B', 14, 21, style);
    style = slice('Ending B', 67, 72, style);
    expect(exportedSections(style)).toEqual(['Ending B', 'Intro A', 'Main A', 'Main B']);
  });

  /** 匯出檔 CASM 各 Sdec 列出的段落名稱 */
  function casmSections(bytes: Uint8Array): string[] {
    const buf = Buffer.from(bytes);
    const names: string[] = [];
    for (let i = buf.indexOf('Sdec'); i >= 0; i = buf.indexOf('Sdec', i + 4)) {
      names.push(...buf.toString('latin1', i + 8, i + 8 + buf.readUInt32BE(i + 4)).split(','));
    }
    return names.sort();
  }

  it('音軌結束標記只有一個，且落在最後一段的小節線上 (否則琴端無法載入)', () => {
    let style = slice('Intro A', 1, 5);
    style = slice('Main A', 6, 13, style);
    style = slice('Main B', 14, 21, style);
    style = slice('Ending B', 67, 72, style);

    const reparsed = YamahaParser.parse(YamahaStyleSynthesizer.serializeToStyleFile(style), 'STY');
    let tick = 0;
    const endTicks: number[] = [];
    let lastTick = 0;
    for (const ev of reparsed.tracks[0].events) {
      tick += ev.delta;
      if (ev.type === 'meta' && ev.metaType === 0x2f) endTicks.push(tick);
      lastTick = tick;
    }
    expect(endTicks).toEqual([lastTick]);
    expect(lastTick % (reparsed.division * 4)).toBe(0);
  });

  it('CASM 只列出實際存在的段落 (多列可能造成琴端無法載入)', () => {
    let style = slice('Intro A', 1, 5);
    expect(casmSections(YamahaStyleSynthesizer.serializeToStyleFile(style))).toEqual(['Intro A']);
    style = slice('Main A', 6, 13, style);
    style = slice('Intro B', 26, 33, style);
    expect(casmSections(YamahaStyleSynthesizer.serializeToStyleFile(style))).toEqual(['Intro A', 'Intro B', 'Main A']);
  });
});
