import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import { YamahaParser } from '../src/core/parser/yamaha-parser';
import { YamahaStyleModifier } from '../src/core/writer/style-modifier';
import { MidiSongAnalyzer } from '../src/core/parser/midi-song-analyzer';
import { MidiSliceAssembler } from '../src/core/writer/midi-slice-assembler';
import { MidiPartAssignMatrix } from '../src/core/writer/midi-part-assign-matrix';
import type { YamahaFileParsed } from '../src/core/models/midi-types';

describe('切片後控制器保留', () => {
  const midi = YamahaParser.parse(new Uint8Array(fs.readFileSync('容易受伤的女人.mid')));
  const analysis = MidiSongAnalyzer.analyze(midi, '容易受伤的女人.mid');

  function slice(targetSection: string, startBar: number, endBar: number, baseStyleParsed?: YamahaFileParsed) {
    const mappingPlan = MidiPartAssignMatrix.createAutoMappingPlan(analysis, { startBar, endBar, targetSection, sourceParsed: midi });
    return MidiSliceAssembler.assembleSliceToSection({ sourceParsed: midi, analysis, startBar, endBar, targetSection, mappingPlan, baseStyleParsed }).styleParsed;
  }

  function controllers(parsed: YamahaFileParsed, sectionName: string): string[] {
    const sec = parsed.sections.find(s => s.name === sectionName)!;
    let tick = 0;
    const found: string[] = [];
    for (const ev of parsed.tracks[0].events) {
      tick += ev.delta;
      if (tick >= sec.startTick && tick < sec.endTick! && ev.type === 'controlChange' && [1, 11, 64].includes(ev.controller!)) {
        found.push(`${tick - sec.startTick}:${ev.channel}:${ev.controller}=${ev.value}`);
      }
    }
    return found;
  }

  it('切下一個段落時，先前段落的顫音與手繪曲線不會被清掉', () => {
    const first = slice('Intro B', 26, 33);
    const intro = first.sections.find(s => s.name === 'Intro B')!;
    // 模擬使用者在單軌編輯器手動畫的表情曲線
    let tick = 0;
    const at = first.tracks[0].events.findIndex(ev => (tick += ev.delta) > intro.startTick + 1920);
    const next = first.tracks[0].events[at];
    const gap = tick - (intro.startTick + 1920);
    first.tracks[0].events.splice(at, 0, { delta: next.delta - gap, type: 'controlChange', channel: 10, controller: 11, value: 77 });
    next.delta = gap;
    YamahaStyleModifier.sanitizeAllSectionsEventOrderAndControllers(first);

    const before = controllers(first, 'Intro B');
    expect(before).toContain('1920:10:11=77');

    const second = slice('Main A', 6, 13, first);
    expect(controllers(second, 'Intro B')).toEqual(before);
  });
});
