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
});
