import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import { YamahaParser } from '../src/core/parser/yamaha-parser';
import { YamahaWriter } from '../src/core/writer/yamaha-writer';
import { YamahaPadModifier } from '../src/core/writer/pad-modifier';
import { UnsavedTracker, snapshotPad, restorePad } from '../src/player/edit-safety';

const load = () => YamahaParser.parse(new Uint8Array(fs.readFileSync('samples/4006-1_PAD.PAD')), 'PAD');

describe('清空 Pad 復原與未匯出偵測', () => {
  it('清空後復原，匯出的二進位與清空前完全相同', () => {
    const pad = load();
    const before = YamahaWriter.write(pad);
    const snapshot = snapshotPad(pad, 1);
    YamahaPadModifier.clearPadTrackNotes(pad, 1);
    expect(YamahaPadModifier.extractTrackNotes(pad.tracks[1])).toHaveLength(0);
    restorePad(pad, 1, snapshot);
    expect(YamahaWriter.write(pad)).toEqual(before);
  });

  it('載入後為乾淨，修改後為有變更，復原或匯出後回到乾淨', () => {
    const pad = load();
    const tracker = new UnsavedTracker();
    expect(tracker.isDirty(pad)).toBe(true); // 尚無基準的新專案
    tracker.markClean(pad);
    expect(tracker.isDirty(pad)).toBe(false);

    const snapshot = snapshotPad(pad, 1);
    YamahaPadModifier.clearPadTrackNotes(pad, 1);
    expect(tracker.isDirty(pad)).toBe(true);
    restorePad(pad, 1, snapshot);
    expect(tracker.isDirty(pad)).toBe(false);

    YamahaPadModifier.setPadMixing(pad, 1, { volume: 33 });
    expect(tracker.isDirty(pad)).toBe(true);
    tracker.markClean(pad);
    expect(tracker.isDirty(pad)).toBe(false);
  });
});
