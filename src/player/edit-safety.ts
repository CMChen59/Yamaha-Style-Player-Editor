// 防止編輯成果遺失：清空 Pad 的復原快照，以及「離開頁面前是否有未匯出變更」的判斷。
import type { YamahaFileParsed, MidiTrack } from '../core/models/types';

/** 記住每個專案「載入時 / 匯出後」的內容指紋，用來判斷是否有未匯出的變更 */
export class UnsavedTracker {
  private clean = new WeakMap<YamahaFileParsed, string>();

  private fingerprint(p: YamahaFileParsed): string {
    return JSON.stringify([p.tracks.map((t) => t.events), p.casmEntries, p.padConfig]);
  }

  public markClean(p: YamahaFileParsed): void {
    this.clean.set(p, this.fingerprint(p));
  }

  /** 沒有基準的專案 (切片或新建、尚未匯出) 一律視為有未匯出內容 */
  public isDirty(p: YamahaFileParsed): boolean {
    return this.clean.get(p) !== this.fingerprint(p);
  }
}

export interface PadSnapshot {
  track: MidiTrack;
  measureCount: number | undefined;
}

export function snapshotPad(parsed: YamahaFileParsed, padNum: number): PadSnapshot {
  return {
    track: structuredClone(parsed.tracks[padNum]),
    measureCount: parsed.sections?.[padNum - 1]?.measureCount,
  };
}

export function restorePad(parsed: YamahaFileParsed, padNum: number, snapshot: PadSnapshot): void {
  parsed.tracks[padNum] = structuredClone(snapshot.track);
  const section = parsed.sections?.[padNum - 1];
  if (section && snapshot.measureCount !== undefined) section.measureCount = snapshot.measureCount;
}
