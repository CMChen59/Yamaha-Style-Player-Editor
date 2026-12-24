/**
 * MIDI 小節切片指派至 Yamaha 伴奏段落確認彈窗 (Midi Slice Assign Modal)
 * 允許使用者選定目前播放區間 (如第 1~4 小節)，自訂目標伴奏段落 (如 Main A, Intro A, Fill In 等)，
 * 並一覽 8 大伴奏聲部的樂器配置與排除的主旋律，確認後即可交由後續切片裝配引擎執行裁切與段落封裝。
 */

import {
  MidiPartAssignMatrix,
  YAMAHA_ARRANGER_PARTS,
  type SongPartMappingPlan,
  type YamahaPartType
} from '../core/writer/midi-part-assign-matrix';
import type { MidiSongAnalysis } from '../core/parser/midi-song-analyzer';
import type { YamahaFileParsed } from '../core/models/types';
import { ALL_STANDARD_SECTIONS } from '../core/models/style-types';
import { MidiSliceAssembler, type SliceChordMode, type BarChordInfo } from '../core/writer/midi-slice-assembler';
import { escapeHtml } from './escape-html';

export interface MidiSliceAssignConfig {
  startBar: number;
  endBar: number;
  startBeat?: number;
  endBeat?: number;
  totalBars: number;
  targetSection: string;       // e.g. 'Main A', 'Intro A'
  mappingPlan: SongPartMappingPlan;
  chordMode: SliceChordMode;
  normalizeChordsToC: boolean;
  /** 【任務 2-4E】使用者手動指定鎖定為固定音高直通 (Root Fixed + Bypass) 的伴奏目標通道 (8~15) */
  fixedBypassChannels?: number[];
}

export class MidiSliceAssignModal {
  private backdropEl!: HTMLElement;
  private selectSectionEl!: HTMLSelectElement;
  private rangeBadgeEl!: HTMLElement;
  private selectStartBeatEl!: HTMLSelectElement;
  private beatOffsetHintEl!: HTMLElement;
  private gridContainerEl!: HTMLElement;
  private unassignedBoxEl!: HTMLElement;
  private melodyBoxEl!: HTMLElement;
  private btnConfirm!: HTMLButtonElement;
  private btnCancel!: HTMLButtonElement;
  private btnCloseHeader!: HTMLButtonElement;
  private btnAuditionAccomp!: HTMLButtonElement;
  private radioMinorEl!: HTMLInputElement;
  private radioMajorEl!: HTMLInputElement;
  private radioPassThroughEl!: HTMLInputElement;
  private chordHintBadgeEl!: HTMLElement;
  private normDescEl!: HTMLElement;

  private currentAnalysis: MidiSongAnalysis | null = null;
  private currentPlan: SongPartMappingPlan | null = null;
  private currentStartBar: number = 1;
  private currentEndBar: number = 4;
  private currentStartBeat: number = 1;
  private currentSourceParsed?: YamahaFileParsed;
  private fixedBypassChannels: Set<number> = new Set();
  private savedToPadStatusMap: Map<number, string> = new Map();
  private hasExternalLockedPlan: boolean = false;
  private onConfirmCallback: ((config: MidiSliceAssignConfig) => void) | null = null;
  private onSaveToPadCallback: ((sourceChannel: number, targetPadNum: number, startBar: number, endBar: number) => { padName: string } | null) | null = null;

  public getCurrentSourceParsed(): YamahaFileParsed | undefined {
    return this.currentSourceParsed;
  }
  private onAuditionCallback: ((isSoloAccomp: boolean, excludedChannels: number[]) => void) | null = null;
  private isAuditioningAccomp: boolean = false;

  constructor() {
    this.createDOM();
    this.bindEvents();
  }

  private createDOM() {
    const wrap = document.createElement('div');
    wrap.id = 'midi-slice-modal-backdrop';
    wrap.className = 'add-section-backdrop';
    wrap.style.display = 'none';

    wrap.innerHTML = `
      <div class="add-section-modal" style="max-width: 820px;" role="dialog" aria-modal="true" aria-labelledby="ms-modal-title">
        <!-- 頂部標題列 -->
        <div class="as-modal-header">
          <div class="as-header-left">
            <span class="as-header-icon">✂️</span>
            <div>
              <div id="ms-modal-title" class="as-header-title">MIDI 小節切片指派至伴奏段落 (Slice to Section)</div>
              <div class="as-header-sub">將選定小節裁切提取，過濾主旋律並組裝為 Yamaha 原廠伴奏段落</div>
            </div>
          </div>
          <button type="button" id="btn-close-ms-modal" class="as-btn-close" aria-label="關閉視窗">✕</button>
        </div>

        <!-- 彈窗內容本體 -->
        <div class="as-modal-body" style="gap: 14px; max-height: calc(85vh - 130px); overflow-y: auto;">
          <!-- 區間與目標段落設定列 -->
          <div style="background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(56, 189, 248, 0.25); border-radius: 8px; padding: 12px 14px; display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap;">
            <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
              <span style="font-size: 0.85rem; font-weight: 700; color: #38bdf8;">🎯 當前選定小節：</span>
              <span id="ms-range-badge" style="font-size: 0.88rem; font-weight: 700; color: #f8fafc; background: rgba(56, 189, 248, 0.15); border: 1px solid rgba(56, 189, 248, 0.35); padding: 3px 10px; border-radius: 6px;">第 1 ~ 4 小節 (共 4 小節)</span>
              <!-- 拍級精準起音控制 -->
              <div style="display: inline-flex; align-items: center; gap: 6px; margin-left: 4px;">
                <label for="ms-select-start-beat" style="font-size: 0.82rem; color: #94a3b8; font-weight: 600;">起始拍：</label>
                <select id="ms-select-start-beat" style="background: rgba(30, 41, 59, 0.9); border: 1px solid rgba(56, 189, 248, 0.4); color: #38bdf8; font-weight: 700; font-size: 0.82rem; border-radius: 4px; padding: 2px 6px; cursor: pointer;">
                  <option value="1">第 1 拍 (預設)</option>
                  <option value="2">第 2 拍</option>
                  <option value="3">第 3 拍</option>
                  <option value="4">第 4 拍</option>
                </select>
                <span id="ms-beat-offset-hint" style="font-size: 0.72rem; color: #fbbf24; background: rgba(251, 191, 36, 0.12); border: 1px solid rgba(251, 191, 36, 0.3); padding: 2px 6px; border-radius: 4px; display: none;"></span>
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 10px;">
              <label for="ms-select-section" style="font-size: 0.85rem; font-weight: 700; color: #fbbf24;">指派至 Yamaha 段落：</label>
              <select id="ms-select-section" class="as-select-section" style="min-width: 170px;">
                <!-- 動態注入 Yamaha 16 大標準段落 -->
              </select>
            </div>
          </div>

          <!-- 和弦基準模式控制列 (三合一：小調 Cm 基準 / 大調 CM7 基準 / 原曲直通) -->
          <div style="background: rgba(15, 23, 42, 0.7); border: 1px solid rgba(139, 92, 246, 0.3); border-radius: 8px; padding: 12px 14px; display: flex; flex-direction: column; gap: 10px;">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 1.1rem;">🎼</span>
                <span style="font-size: 0.85rem; font-weight: 700; color: #c4b5fd;">和弦基準模式 (Harmonic Normalization Mode)：</span>
              </div>
              <!-- 智慧分析推薦徽章 -->
              <div id="ms-chord-hint-badge" style="font-size: 0.75rem; color: #38bdf8; background: rgba(56, 189, 248, 0.12); border: 1px solid rgba(56, 189, 248, 0.3); padding: 2px 8px; border-radius: 4px;">
                💡 智慧分析中...
              </div>
            </div>

            <!-- 三合一 Radio 選擇器 -->
            <div style="display: flex; gap: 14px; flex-wrap: wrap; background: rgba(30, 41, 59, 0.6); padding: 8px 12px; border-radius: 6px; border: 1px solid rgba(148, 163, 184, 0.15);">
              <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; user-select: none;">
                <input type="radio" name="ms-chord-mode" value="CM_MINOR" id="ms-radio-minor" style="accent-color: #38bdf8;">
                <span style="font-size: 0.8rem; font-weight: 700; color: #38bdf8;">Cm 小調基準 (Yamaha SFF2 標準)</span>
              </label>
              <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; user-select: none;">
                <input type="radio" name="ms-chord-mode" value="CM7_MAJOR" id="ms-radio-major" style="accent-color: #a78bfa;">
                <span style="font-size: 0.8rem; font-weight: 700; color: #a78bfa;">CM7 大調基準 (Yamaha 原廠標準)</span>
              </label>
              <label style="display: flex; align-items: center; gap: 6px; cursor: pointer; user-select: none;">
                <input type="radio" name="ms-chord-mode" value="ORIGINAL_PASS_THROUGH" id="ms-radio-passthrough" style="accent-color: #34d399;">
                <span style="font-size: 0.8rem; font-weight: 700; color: #34d399;">原曲和弦直通 (NTT = Bypass)</span>
              </label>
            </div>

            <div id="ms-norm-desc" style="font-size: 0.74rem; color: #94a3b8; line-height: 1.4;">
              <!-- 動態說明文字 -->
            </div>
          </div>

          <!-- 伴奏 8 聲部對照卡網格 (樂器為主、原曲 Ch 為輔) -->
          <div>
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px;">
              <span style="font-size: 0.82rem; font-weight: 700; color: #e2e8f0;">🎼 Yamaha 8 大伴奏聲部映射配置 (已智慧挑選最佳樂器)：</span>
              <button type="button" id="btn-ms-audition-accomp" class="midi-locator-btn" style="background: rgba(16, 185, 129, 0.15); border-color: #10b981; color: #6ee7b7; display: inline-flex; align-items: center; justify-content: center; min-width: 190px; gap: 6px; white-space: nowrap; box-sizing: border-box;" title="排他試聽：只聽即將切入伴奏的樂器，確認無主唱聲音">
                <span>🎧 試聽純伴奏 (排除主旋律)</span>
              </button>
            </div>
            <div id="ms-parts-grid" class="part-matrix-grid" style="margin-top: 0;"></div>
          </div>

          <!-- 任務 2-4F：因 8 軌上限未納入伴奏之額外發聲通道清單 (遺珠清單) -->
          <div id="ms-unassigned-box" class="melody-excluded-box" style="margin-top: 4px; display: none; border-color: rgba(245, 158, 11, 0.4); background: rgba(245, 158, 11, 0.07);"></div>

          <!-- 排除主旋律區域 -->
          <div id="ms-melody-box" class="melody-excluded-box" style="margin-top: 4px;"></div>
        </div>

        <!-- 底部確認按鈕列 -->
        <div class="as-modal-footer">
          <div style="font-size: 0.74rem; color: #94a3b8;">💡 點擊「確定切片生成」後將自動提取這幾小節並裝配至選定段落中</div>
          <div class="as-footer-actions">
            <button type="button" id="btn-cancel-ms-modal" class="as-btn-cancel">取消</button>
            <button type="button" id="btn-confirm-ms-modal" class="as-btn-confirm">確定切片生成段落</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(wrap);
    this.backdropEl = wrap;

    this.selectSectionEl = wrap.querySelector('#ms-select-section') as HTMLSelectElement;
    this.rangeBadgeEl = wrap.querySelector('#ms-range-badge') as HTMLElement;
    this.selectStartBeatEl = wrap.querySelector('#ms-select-start-beat') as HTMLSelectElement;
    this.beatOffsetHintEl = wrap.querySelector('#ms-beat-offset-hint') as HTMLElement;
    this.gridContainerEl = wrap.querySelector('#ms-parts-grid') as HTMLElement;
    this.unassignedBoxEl = wrap.querySelector('#ms-unassigned-box') as HTMLElement;
    this.melodyBoxEl = wrap.querySelector('#ms-melody-box') as HTMLElement;
    this.btnConfirm = wrap.querySelector('#btn-confirm-ms-modal') as HTMLButtonElement;
    this.btnCancel = wrap.querySelector('#btn-cancel-ms-modal') as HTMLButtonElement;
    this.btnCloseHeader = wrap.querySelector('#btn-close-ms-modal') as HTMLButtonElement;
    this.btnAuditionAccomp = wrap.querySelector('#btn-ms-audition-accomp') as HTMLButtonElement;
    this.radioMinorEl = wrap.querySelector('#ms-radio-minor') as HTMLInputElement;
    this.radioMajorEl = wrap.querySelector('#ms-radio-major') as HTMLInputElement;
    this.radioPassThroughEl = wrap.querySelector('#ms-radio-passthrough') as HTMLInputElement;
    this.chordHintBadgeEl = wrap.querySelector('#ms-chord-hint-badge') as HTMLElement;
    this.normDescEl = wrap.querySelector('#ms-norm-desc') as HTMLElement;
  }

  private bindEvents() {
    this.btnCancel.addEventListener('click', () => this.close());
    this.btnCloseHeader.addEventListener('click', () => this.close());
    this.backdropEl.addEventListener('click', (e) => {
      if (e.target === this.backdropEl) this.close();
    });

    this.btnAuditionAccomp.addEventListener('click', () => {
      this.toggleAccompAudition();
    });

    this.selectSectionEl.addEventListener('change', () => {
      this.updateNormalizeModeBySection(true);
      this.refreshPlanForTargetSection();
    });

    const onRadioChange = () => this.updateNormDescription();
    this.radioMinorEl.addEventListener('change', onRadioChange);
    this.radioMajorEl.addEventListener('change', onRadioChange);
    this.radioPassThroughEl.addEventListener('change', onRadioChange);

    this.selectStartBeatEl.addEventListener('change', () => {
      this.currentStartBeat = parseInt(this.selectStartBeatEl.value, 10) || 1;
      this.updateRangeBadge();
      this.updateNormalizeModeBySection(false);
      this.refreshPlanForTargetSection();
    });

    this.btnConfirm.addEventListener('click', () => {
      if (!this.currentPlan) return;
      const totalBars = Math.max(1, (this.currentEndBar - this.currentStartBar) + 1);
      const selectedMode = (this.backdropEl.querySelector('input[name="ms-chord-mode"]:checked') as HTMLInputElement)?.value as SliceChordMode || 'CM7_MAJOR';
      const config: MidiSliceAssignConfig = {
        startBar: this.currentStartBar,
        endBar: this.currentEndBar,
        startBeat: this.currentStartBeat,
        endBeat: this.currentStartBeat,
        totalBars,
        targetSection: this.selectSectionEl.value || 'Main A',
        mappingPlan: this.currentPlan,
        chordMode: selectedMode,
        normalizeChordsToC: selectedMode !== 'ORIGINAL_PASS_THROUGH',
        fixedBypassChannels: Array.from(this.fixedBypassChannels),
      };

      if (this.onConfirmCallback) {
        this.onConfirmCallback(config);
      }
      this.close();
    });
  }

  private updateNormalizeModeBySection(autoSelect: boolean = true) {
    const sec = this.selectSectionEl.value || 'Main A';
    const isIntroOrEnding = /^(intro|ending)/i.test(sec.trim());

    // 取得切片代表性和弦與起始小節和弦 (支援弱起前奏向後嗅探 Lookahead Fallback)
    let repChord: (BarChordInfo & { effectiveBar: number }) | null = null;
    let startChord: BarChordInfo | null = null;

    if (this.currentSourceParsed) {
      const srcPpq = this.currentSourceParsed.division || 480;
      const timeSig = this.currentSourceParsed.timeSignature || { numerator: 4, denominator: 4 };
      const beats = timeSig.numerator * (4 / timeSig.denominator);
      const ticksPerBar = Math.round(srcPpq * beats);
      const bassAssign = this.currentPlan?.assignments.find(a => a.targetPart === 'Bass' && !a.isExcluded);

      if (this.currentStartBeat === 1) {
        repChord = MidiSliceAssembler.detectRepresentativeChord(
          this.currentSourceParsed,
          this.currentStartBar,
          this.currentEndBar,
          ticksPerBar,
          bassAssign?.sourceChannel
        );
        startChord = MidiSliceAssembler.detectBarChord(
          this.currentSourceParsed,
          this.currentStartBar,
          ticksPerBar,
          bassAssign?.sourceChannel
        );
      } else {
        const ticksPerBeat = Math.round(srcPpq * (4 / timeSig.denominator));
        const startTick = (this.currentStartBar - 1) * ticksPerBar + (this.currentStartBeat - 1) * ticksPerBeat;
        const c1 = MidiSliceAssembler.detectTickRangeChord(
          this.currentSourceParsed,
          startTick,
          startTick + (timeSig.numerator === 4 ? Math.round(ticksPerBar / 2) : ticksPerBar),
          bassAssign?.sourceChannel,
          this.currentStartBar
        );
        repChord = { ...c1, effectiveBar: this.currentStartBar };
        startChord = c1;
      }
    }

    // 切片起點和弦與調性屬性 (以代表性和弦為首要依據)
    const effectiveChord = repChord || startChord;
    const isSliceMinor = effectiveChord?.isMinor ?? false;
    const chordName = effectiveChord?.chordName || (isSliceMinor ? 'Am' : 'C');
    const effectiveBarNumber = repChord?.effectiveBar ?? startChord?.bar ?? this.currentStartBar;

    if (autoSelect) {
      if (isIntroOrEnding) {
        // 前奏 / 尾奏：標準原廠實踐一律推薦「原曲和弦直通」(保留樂隊齊奏/前奏木吉他/Solo 原汁原味編曲)
        this.radioPassThroughEl.checked = true;
      } else {
        // 循環伴奏 Main / Fill：切片起點為小調選 Cm，起點為大調選 CM7
        if (isSliceMinor) {
          this.radioMinorEl.checked = true;
        } else {
          this.radioMajorEl.checked = true;
        }
      }
    }

    // 更新推薦徽章
    if (this.chordHintBadgeEl) {
      let detailHint = '';
      let recMode = '';
      const beatStr = this.currentStartBeat > 1 ? `第 ${this.currentStartBeat} 拍 ` : '';

      if (isIntroOrEnding) {
        recMode = '原曲和弦直通 (NTT = Bypass)';
        detailHint = `段落屬性：<strong>${sec} (固定編曲樂句)</strong> · 起點 [${chordName}]`;
      } else {
        if (isSliceMinor) {
          recMode = 'Cm 小調基準 (Yamaha SFF2 標準)';
          detailHint = `切片起點：第 ${effectiveBarNumber} 節 ${beatStr}<strong>[${chordName}] (小調)</strong>`;
        } else {
          recMode = 'CM7 大調基準 (Yamaha 原廠標準)';
          detailHint = `切片起點：第 ${effectiveBarNumber} 節 ${beatStr}<strong>[${chordName}] (大調)</strong>`;
        }
      }

      this.chordHintBadgeEl.innerHTML = `💡 偵測調性：${detailHint} ➔ 系統推薦：<strong>${recMode}</strong>`;
    }

    this.updateNormDescription();
  }

  private updateRangeBadge() {
    const span = Math.max(1, (this.currentEndBar - this.currentStartBar) + 1);
    const beatText = this.currentStartBeat > 1 ? ` (第 ${this.currentStartBeat} 拍起)` : '';
    this.rangeBadgeEl.textContent = `第 ${this.currentStartBar} ~ ${this.currentEndBar} 小節${beatText} (共 ${span} 小節)`;
  }

  private updateNormDescription() {
    if (this.radioMinorEl.checked) {
      this.normDescEl.innerHTML = '<span style="color: #38bdf8; font-weight: 700;">【Cm 小調基準 (Yamaha SFF2 標準)】</span>：將全段樂句移調至 Cm (保留小三度 Eb 與小調和聲，CASM 標記 Source Chord = Cm)。在 PSR-SX920 琴端左手彈奏 Am、Dm、Em、Gm 等小和弦時，琴端執行純剛體平行移調，<strong>零音階吸附失真</strong>！';
    } else if (this.radioMajorEl.checked) {
      this.normDescEl.innerHTML = '<span style="color: #a78bfa; font-weight: 700;">【CM7 大調基準 (Yamaha 原廠標準)】</span>：將各小節和弦歸一化為純淨 C-E-G-B 四音母體 (CASM 標記 Source Chord = CM7)。適用於大調曲目之 Main / Fill 循環伴奏，琴端左手換大和弦時 100% 精準跟隨。';
    } else {
      this.normDescEl.innerHTML = '<span style="color: #34d399; font-weight: 700;">【原曲和弦直通 (NTT = Bypass)】</span>：維持原曲原始音高與跨小節和弦進行，CASM 配置 NTT = Bypass。在琴端單按根音 C 即可原汁原味直通播放原曲前奏/尾奏編曲。';
    }
  }

  /**
   * 開啟切片彈窗
   */
  public open(
    analysis: MidiSongAnalysis,
    startBar: number,
    endBar: number,
    plan: SongPartMappingPlan | null,
    onConfirm: (config: MidiSliceAssignConfig) => void,
    onAudition?: (isSoloAccomp: boolean, excludedChannels: number[]) => void,
    sourceParsed?: YamahaFileParsed,
    presetTargetSection?: string
  ) {
    this.currentAnalysis = analysis;
    this.currentStartBar = startBar;
    this.currentEndBar = endBar;
    this.currentSourceParsed = sourceParsed;
    this.hasExternalLockedPlan = !!plan;
    this.savedToPadStatusMap.clear();
    this.populateSectionOptions();
    if (presetTargetSection) {
      this.selectSectionEl.value = presetTargetSection;
    }
    // 智慧起音自動吸附 (First Note Offset Snapping)
    const beatsPerBar = analysis.timeSignature?.numerator || 4;
    const offsetBeats = analysis.leadInOffsetBeats || 0;
    const defaultBeat = (offsetBeats % beatsPerBar) + 1;

    if (offsetBeats > 0) {
      this.currentStartBeat = defaultBeat;
      this.selectStartBeatEl.value = String(defaultBeat);
      this.beatOffsetHintEl.style.display = 'inline-block';
      this.beatOffsetHintEl.textContent = `💡 首音自第 ${analysis.firstNoteBeat || defaultBeat} 拍進場，自動吸附對齊！`;
    } else {
      this.currentStartBeat = 1;
      this.selectStartBeatEl.value = '1';
      this.beatOffsetHintEl.style.display = 'none';
    }

    const initialSection = this.selectSectionEl.value || 'Main A';
    this.currentPlan = plan ? plan : MidiPartAssignMatrix.createAutoMappingPlan(
      analysis,
      sourceParsed ? { sourceParsed, startBar, endBar, startBeat: this.currentStartBeat, targetSection: initialSection } : undefined
    );
    this.onConfirmCallback = onConfirm;
    this.onAuditionCallback = onAudition || null;
    this.isAuditioningAccomp = false;
    this.updateAuditionButtonUI();

    this.updateRangeBadge();

    this.updateNormalizeModeBySection();
    this.renderPartsGrid();
    this.renderUnassignedBox();
    this.renderMelodyBox();

    this.backdropEl.style.display = 'flex';
  }

  /**
   * 【任務 2-4B】當切換目標伴奏段落 (如 Main A ⇄ Intro A / Ending A) 時，
   * 自動重新分流「Intro/Ending 副奏與多軌接力 Solo 自動納入 Phrase 1/2」vs「Main/Fill 純律動伴奏」
   */
  public refreshPlanForTargetSection() {
    if (this.hasExternalLockedPlan || !this.currentAnalysis) return;
    const targetSec = this.selectSectionEl.value || 'Main A';
    this.currentPlan = MidiPartAssignMatrix.createAutoMappingPlan(
      this.currentAnalysis,
      this.currentSourceParsed
        ? {
            sourceParsed: this.currentSourceParsed,
            startBar: this.currentStartBar,
            endBar: this.currentEndBar,
            startBeat: this.currentStartBeat,
            targetSection: targetSec,
          }
        : undefined
    );
    this.renderPartsGrid();
    this.renderUnassignedBox();
    this.renderMelodyBox();
  }

  public close() {
    this.backdropEl.style.display = 'none';
    if (this.isAuditioningAccomp) {
      this.isAuditioningAccomp = false;
      this.updateAuditionButtonUI();
      if (this.onAuditionCallback) {
        this.onAuditionCallback(false, []);
      }
    }
  }

  /**
   * 當底層播放引擎自動播畢停止或外部停止時，重置試聽按鈕至初始狀態
   */
  public resetAuditionState() {
    if (this.isAuditioningAccomp) {
      this.isAuditioningAccomp = false;
      this.updateAuditionButtonUI();
    }
  }

  public getIsAuditioningAccomp(): boolean {
    return this.isAuditioningAccomp;
  }

  public setOnConfirm(cb: (config: MidiSliceAssignConfig) => void) {
    this.onConfirmCallback = cb;
  }

  public setOnAudition(cb: (isSoloAccomp: boolean, excludedChannels: number[]) => void) {
    this.onAuditionCallback = cb;
  }

  public setOnSaveToPad(cb: (sourceChannel: number, targetPadNum: number, startBar: number, endBar: number) => { padName: string } | null) {
    this.onSaveToPadCallback = cb;
  }

  private populateSectionOptions() {
    this.selectSectionEl.innerHTML = '';
    const grouped: Record<string, typeof ALL_STANDARD_SECTIONS> = {
      'Main (主歌/副歌)': ALL_STANDARD_SECTIONS.filter(s => s.category === 'Main'),
      'Intro (前奏)': ALL_STANDARD_SECTIONS.filter(s => s.category === 'Intro'),
      'Fill In (加花/過門)': ALL_STANDARD_SECTIONS.filter(s => s.category === 'Fill In'),
      'Ending (尾奏)': ALL_STANDARD_SECTIONS.filter(s => s.category === 'Ending'),
    };

    for (const [groupName, list] of Object.entries(grouped)) {
      const optGroup = document.createElement('optgroup');
      optGroup.label = groupName;
      for (const item of list) {
        const opt = document.createElement('option');
        opt.value = item.name;
        opt.textContent = `${item.label} (${item.name})`;
        if (item.name === 'Main A') opt.selected = true;
        optGroup.appendChild(opt);
      }
      this.selectSectionEl.appendChild(optGroup);
    }
  }

  private renderPartsGrid() {
    if (!this.currentPlan || !this.currentAnalysis) return;
    const plan = this.currentPlan;
    const availableChannels = this.currentAnalysis.activeChannels.filter(c => c.hasNotes && c.noteCount > 0);

    this.gridContainerEl.innerHTML = YAMAHA_ARRANGER_PARTS.map((pDef) => {
      const currentSrcCh = plan.partToSourceChannelMap.get(pDef.part);
      const matchedAssignment = currentSrcCh !== undefined
        ? plan.assignments.find(a => a.sourceChannel === currentSrcCh)
        : null;

      const voiceDisplay = matchedAssignment ? matchedAssignment.voiceName : '未指派 (此伴奏聲部靜音)';
      const trackDisplay = matchedAssignment && matchedAssignment.trackNames.length > 0
        ? matchedAssignment.trackNames.join(' / ')
        : (matchedAssignment ? '原曲音軌' : '無');
      const catIcon = pDef.part.includes('Rhythm') ? '🥁' : (pDef.part === 'Bass' ? '🎸' : (pDef.part.includes('Chord') ? '🎹' : (pDef.part === 'Pad' ? '🎻' : '🎷')));

      const optionsHtml = [
        `<option value="-1" ${currentSrcCh === undefined ? 'selected' : ''}>-- 靜音此聲部 (未指派) --</option>`,
        ...availableChannels.map((ch) => {
          const isSelected = currentSrcCh === ch.channel;
          const trkLabel = ch.trackNames[0] ? ` · ${ch.trackNames[0]}` : '';
          return `<option value="${ch.channel}" ${isSelected ? 'selected' : ''}>${escapeHtml(ch.voiceName)} (${ch.displayChannel}軌${escapeHtml(trkLabel)}) [${ch.noteCount}音符]</option>`;
        })
      ].join('');

      const isDrumPart = pDef.channel === 8 || pDef.channel === 9;
      const isFixedBypass = this.fixedBypassChannels.has(pDef.channel);

      return `
        <div class="part-assign-card" style="--part-accent: ${this.getPartColor(pDef.channel)};">
          <div class="part-assign-top" style="display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap;">
            <span class="part-target-label">${catIcon} ${pDef.nameZh}</span>
            ${!isDrumPart ? `
              <label style="display: inline-flex; align-items: center; gap: 3px; font-size: 0.7rem; color: #fcd34d; background: rgba(245, 158, 11, 0.14); border: 1px solid rgba(245, 158, 11, 0.4); padding: 1px 6px; border-radius: 4px; cursor: pointer;"
                     title="【任務 2-4E】勾選後，此聲部強制鎖定為 NTR = Root Fixed + NTT = Bypass (音符保持原音高不改成 CM7，左手頻繁換和弦時右手絕不變音)">
                <input type="checkbox" class="chk-slice-part-fixed-bypass" data-target-ch="${pDef.channel}" ${isFixedBypass ? 'checked' : ''} style="accent-color: #f59e0b;" />
                <span>🔒固定音高直通</span>
              </label>
            ` : `<span class="part-role-desc">${pDef.defaultRole}</span>`}
          </div>

          <div class="part-source-box">
            <div class="part-source-voice" title="${escapeHtml(voiceDisplay)}">
              <span>${escapeHtml(voiceDisplay)}</span>
            </div>
            <div class="part-source-meta">
              <span>來源軌道: <strong style="color: #cbd5e1;">${escapeHtml(trackDisplay)}</strong></span>
              <span style="color: #64748b;">${matchedAssignment ? `(原曲 CH ${matchedAssignment.displaySourceChannel} · ${matchedAssignment.noteCount}音符)` : ''}</span>
            </div>
          </div>

          <select class="part-source-select" data-target-part="${pDef.part}" title="變更此伴奏聲部的樂器來源">
            ${optionsHtml}
          </select>
        </div>
      `;
    }).join('');

    // 綁定固定音高直通鎖定勾選框
    this.gridContainerEl.querySelectorAll('.chk-slice-part-fixed-bypass').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        const el = e.target as HTMLInputElement;
        const ch = parseInt(el.getAttribute('data-target-ch') || '14', 10);
        if (el.checked) {
          this.fixedBypassChannels.add(ch);
        } else {
          this.fixedBypassChannels.delete(ch);
        }
      });
    });

    // 綁定各聲部選擇變更事件
    this.gridContainerEl.querySelectorAll('.part-source-select').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        const selectEl = e.target as HTMLSelectElement;
        const targetPart = selectEl.getAttribute('data-target-part') as YamahaPartType;
        const newSrcCh = parseInt(selectEl.value, 10);

        if (newSrcCh === -1) {
          plan.partToSourceChannelMap.delete(targetPart);
          const old = plan.assignments.find(a => a.targetPart === targetPart);
          if (old) {
            old.targetPart = null;
            old.targetChannel = null;
          }
        } else {
          // 先釋放此座位原本的通道 (使其回到未納入清單)
          const oldInSeat = plan.assignments.find(a => a.targetPart === targetPart);
          if (oldInSeat) {
            oldInSeat.targetPart = null;
            oldInSeat.targetChannel = null;
          }
          // 若新通道原本坐在別的座位，一併從舊座位移除
          for (const [p, ch] of plan.partToSourceChannelMap.entries()) {
            if (ch === newSrcCh) {
              plan.partToSourceChannelMap.delete(p);
            }
          }
          const assign = plan.assignments.find(a => a.sourceChannel === newSrcCh);
          if (assign) {
            assign.isExcluded = false;
            MidiPartAssignMatrix['bindPart'](assign, targetPart, plan.partToSourceChannelMap);
          }
        }
        plan.assignedCount = plan.partToSourceChannelMap.size;
        plan.excludedCount = plan.assignments.filter(a => a.isExcluded).length;
        this.renderPartsGrid();
        this.renderUnassignedBox();
        this.renderMelodyBox();
      });
    });
  }

  /**
   * 【任務 2-4F】渲染「因伴奏 8 軌上限未納入之額外發聲通道清單 (遺珠清單)」
   * 提供一鍵 [⇄ 替換入伴奏 ▾] 與 [📥 轉存 Multi Pad ▾]
   */
  private renderUnassignedBox() {
    if (!this.currentPlan || !this.unassignedBoxEl) return;
    const plan = this.currentPlan;
    const unassignedList = plan.assignments.filter(
      a => !a.isExcluded && a.targetPart === null && a.noteCount > 0
    );

    if (unassignedList.length === 0) {
      this.unassignedBoxEl.style.display = 'none';
      this.unassignedBoxEl.innerHTML = '';
      return;
    }

    this.unassignedBoxEl.style.display = 'flex';
    this.unassignedBoxEl.style.flexDirection = 'column';
    this.unassignedBoxEl.style.gap = '6px';

    const rowsHtml = unassignedList.map((a) => {
      const savedPadMsg = this.savedToPadStatusMap.get(a.sourceChannel);
      const swapOptionsHtml = [
        `<option value="">⇄ 替換入伴奏座位...</option>`,
        ...YAMAHA_ARRANGER_PARTS.map((pDef) => {
          const curCh = plan.partToSourceChannelMap.get(pDef.part);
          const curAssign = curCh !== undefined ? plan.assignments.find(x => x.sourceChannel === curCh) : null;
          const occText = curAssign ? `目前: ${curAssign.voiceName}` : '空位';
          return `<option value="${pDef.part}">替換【${pDef.nameZh}】(${escapeHtml(occText)})</option>`;
        })
      ].join('');

      return `
        <div class="melody-item-row" style="border-color: rgba(245, 158, 11, 0.35);">
          <div style="display: flex; align-items: center; gap: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
            <span style="font-weight: 700; color: #fcd34d;">🎹 ${escapeHtml(a.voiceName)}</span>
            <span style="color: #94a3b8;">· 軌道: ${escapeHtml(a.trackNames.join(' / ') || '原曲音軌')}</span>
            <span style="color: #7dd3fc; font-weight: 600;">(原曲 CH ${a.displaySourceChannel} · 此段 ${a.noteCount} 音符)</span>
            ${savedPadMsg ? `<span style="font-size: 0.7rem; color: #6ee7b7; background: rgba(16, 185, 129, 0.2); border: 1px solid rgba(16, 185, 129, 0.45); padding: 1px 6px; border-radius: 4px;">✅ ${escapeHtml(savedPadMsg)}</span>` : ''}
          </div>
          <div style="display: flex; align-items: center; gap: 6px; flex-shrink: 0;">
            <select class="sel-unassigned-swap-part" data-channel="${a.sourceChannel}"
                    style="background: rgba(30, 41, 59, 0.95); border: 1px solid rgba(56, 189, 248, 0.45); color: #7dd3fc; font-size: 0.72rem; font-weight: 600; padding: 2px 6px; border-radius: 4px; cursor: pointer;"
                    title="將此通道替換進上方 8 大伴奏聲部之一">
              ${swapOptionsHtml}
            </select>
            <select class="sel-slice-save-pad" data-channel="${a.sourceChannel}"
                    style="background: rgba(245, 158, 11, 0.18); border: 1px solid rgba(245, 158, 11, 0.5); color: #fcd34d; font-size: 0.72rem; font-weight: 700; padding: 2px 6px; border-radius: 4px; cursor: pointer;"
                    title="將此通道在第 ${this.currentStartBar}~${this.currentEndBar} 小節的樂句直接存入 Multi Pad (Pad 1~4)">
              <option value="">📥 轉存 Pad ▾</option>
              <option value="1">存入 Pad 1</option>
              <option value="2">存入 Pad 2</option>
              <option value="3">存入 Pad 3</option>
              <option value="4">存入 Pad 4</option>
            </select>
          </div>
        </div>
      `;
    }).join('');

    this.unassignedBoxEl.innerHTML = `
      <div class="melody-excluded-title" style="color: #fcd34d;">
        <span>💤 因伴奏 8 軌座位已滿而未納入之額外發聲通道（共 ${unassignedList.length} 軌遺珠 · 可替換上座或一鍵轉存 Multi Pad）</span>
      </div>
      ${rowsHtml}
    `;

    // 綁定 [⇄ 替換入伴奏]
    this.unassignedBoxEl.querySelectorAll('.sel-unassigned-swap-part').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        const selectEl = e.target as HTMLSelectElement;
        const targetPart = selectEl.value as YamahaPartType;
        const srcCh = parseInt(selectEl.getAttribute('data-channel') || '-1', 10);
        if (!targetPart || srcCh < 0) return;

        const oldInSeat = plan.assignments.find(a => a.targetPart === targetPart);
        if (oldInSeat) {
          oldInSeat.targetPart = null;
          oldInSeat.targetChannel = null;
        }
        const assign = plan.assignments.find(a => a.sourceChannel === srcCh);
        if (assign) {
          assign.isExcluded = false;
          MidiPartAssignMatrix['bindPart'](assign, targetPart, plan.partToSourceChannelMap);
        }
        plan.assignedCount = plan.partToSourceChannelMap.size;
        this.renderPartsGrid();
        this.renderUnassignedBox();
        this.renderMelodyBox();
      });
    });

    // 綁定 [📥 轉存 Pad]
    this.bindSaveToPadSelects(this.unassignedBoxEl);
  }

  private bindSaveToPadSelects(container: HTMLElement) {
    container.querySelectorAll('.sel-slice-save-pad').forEach((sel) => {
      sel.addEventListener('change', (e) => {
        const selectEl = e.target as HTMLSelectElement;
        const padNum = parseInt(selectEl.value || '0', 10);
        const srcCh = parseInt(selectEl.getAttribute('data-channel') || '-1', 10);
        selectEl.value = '';
        if (padNum < 1 || padNum > 4 || srcCh < 0 || !this.onSaveToPadCallback) return;

        const res = this.onSaveToPadCallback(srcCh, padNum, this.currentStartBar, this.currentEndBar);
        if (res) {
          this.savedToPadStatusMap.set(srcCh, `已存入 Pad ${padNum} [${res.padName}]`);
          this.renderUnassignedBox();
          this.renderMelodyBox();
        }
      });
    });
  }

  private renderMelodyBox() {
    if (!this.currentPlan) return;
    const plan = this.currentPlan;
    const excludedList = plan.assignments.filter(a => a.isExcluded);
    const autoIncludedSolos = plan.assignments.filter(a => !a.isExcluded && a.isIntroEndingSolo && a.targetPart !== null);

    const autoSoloBannerHtml = autoIncludedSolos.length > 0
      ? `<div style="font-size: 0.73rem; color: #6ee7b7; background: rgba(16, 185, 129, 0.14); border: 1px solid rgba(16, 185, 129, 0.35); border-radius: 5px; padding: 4px 8px; margin-bottom: 4px;">
           ✨ <strong>前奏/尾奏智慧納入</strong>：已自動將 ${autoIncludedSolos.map(a => `【${escapeHtml(a.voiceName)} (CH ${a.displaySourceChannel} ➔ ${a.targetPart})】`).join('、')} 納入伴奏齊奏！
         </div>`
      : '';

    const excludedRowsHtml = excludedList.length > 0
      ? excludedList.map((a) => {
          const savedPadMsg = this.savedToPadStatusMap.get(a.sourceChannel);
          return `
            <div class="melody-item-row">
              <div style="display: flex; align-items: center; gap: 8px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                <span style="font-weight: 700; color: #fca5a5;">${escapeHtml(a.voiceName)}</span>
                <span style="color: #94a3b8;">· 軌道: ${escapeHtml(a.trackNames.join(' / ') || '無')}</span>
                <span style="color: #64748b;">(原曲 CH ${a.displaySourceChannel} · 此段 ${a.noteCount} 音符)</span>
                ${savedPadMsg ? `<span style="font-size: 0.7rem; color: #6ee7b7; background: rgba(16, 185, 129, 0.2); border: 1px solid rgba(16, 185, 129, 0.45); padding: 1px 6px; border-radius: 4px;">✅ ${escapeHtml(savedPadMsg)}</span>` : ''}
              </div>
              <div style="display: flex; align-items: center; gap: 8px; flex-shrink: 0;">
                <span style="font-size: 0.7rem; color: #f87171; background: rgba(239, 68, 68, 0.15); padding: 1px 6px; border-radius: 4px;">
                  ${escapeHtml(a.melodyInfo.reasons[0] || '偵測為主旋律')} (${a.melodyInfo.confidence}%)
                </span>
                ${a.noteCount > 0 ? `
                <select class="sel-slice-save-pad" data-channel="${a.sourceChannel}"
                        style="background: rgba(245, 158, 11, 0.18); border: 1px solid rgba(245, 158, 11, 0.5); color: #fcd34d; font-size: 0.71rem; font-weight: 700; padding: 1px 5px; border-radius: 4px; cursor: pointer;"
                        title="將此旋律在第 ${this.currentStartBar}~${this.currentEndBar} 小節直接存入 Multi Pad (Pad 1~4)">
                  <option value="">📥 轉存 Pad ▾</option>
                  <option value="1">存入 Pad 1</option>
                  <option value="2">存入 Pad 2</option>
                  <option value="3">存入 Pad 3</option>
                  <option value="4">存入 Pad 4</option>
                </select>
                ` : ''}
                <label style="display: flex; align-items: center; gap: 4px; font-size: 0.72rem; cursor: pointer; color: #38bdf8;">
                  <input type="checkbox" class="chk-modal-include-melody" data-channel="${a.sourceChannel}" title="打勾取消排除，強制納入伴奏聲部供指派">
                  <span>納入伴奏</span>
                </label>
              </div>
            </div>
          `;
        }).join('')
      : `<div style="font-size: 0.74rem; color: #94a3b8; padding: 4px 0;">此區段無額外排除之主唱項目。</div>`;

    this.melodyBoxEl.innerHTML = `
      <div class="melody-excluded-title">
        <span>🎤 智慧偵測主旋律（已預設排除於伴奏之外，避免伴奏複唱主唱旋律）</span>
      </div>
      ${autoSoloBannerHtml}
      ${excludedRowsHtml}
    `;

    this.bindSaveToPadSelects(this.melodyBoxEl);

    this.melodyBoxEl.querySelectorAll('.chk-modal-include-melody').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        const inputEl = e.target as HTMLInputElement;
        const ch = parseInt(inputEl.getAttribute('data-channel') || '-1', 10);
        const assign = plan.assignments.find(a => a.sourceChannel === ch);
        if (assign) {
          assign.isExcluded = !inputEl.checked;
          if (!assign.isExcluded && assign.targetPart === null) {
            // 若有空位 (優先 Phrase2 -> Phrase1 -> Pad -> Chord2) 自動入座
            const preferredSeats: YamahaPartType[] = ['Phrase2', 'Phrase1', 'Pad', 'Chord2', 'Chord1', 'Rhythm1'];
            const freeSeat = preferredSeats.find(p => !plan.partToSourceChannelMap.has(p));
            if (freeSeat) {
              MidiPartAssignMatrix['bindPart'](assign, freeSeat, plan.partToSourceChannelMap);
            }
          }
          plan.assignedCount = plan.partToSourceChannelMap.size;
          plan.excludedCount = plan.assignments.filter(a => a.isExcluded).length;
          this.renderPartsGrid();
          this.renderUnassignedBox();
          this.renderMelodyBox();
        }
      });
    });
  }

  private toggleAccompAudition() {
    this.isAuditioningAccomp = !this.isAuditioningAccomp;
    this.updateAuditionButtonUI();
    if (this.onAuditionCallback && this.currentPlan) {
      const excludedChs = this.currentPlan.assignments
        .filter(a => a.isExcluded || a.targetPart === null)
        .map(a => a.sourceChannel);
      this.onAuditionCallback(this.isAuditioningAccomp, excludedChs);
    }
  }

  private updateAuditionButtonUI() {
    if (this.isAuditioningAccomp) {
      this.btnAuditionAccomp.innerHTML = `<span>⏹ 停止試聽純伴奏</span>`;
      this.btnAuditionAccomp.style.background = 'rgba(239, 68, 68, 0.2)';
      this.btnAuditionAccomp.style.borderColor = '#ef4444';
      this.btnAuditionAccomp.style.color = '#fca5a5';
    } else {
      this.btnAuditionAccomp.innerHTML = `<span>🎧 試聽純伴奏 (排除主旋律)</span>`;
      this.btnAuditionAccomp.style.background = 'rgba(16, 185, 129, 0.15)';
      this.btnAuditionAccomp.style.borderColor = '#10b981';
      this.btnAuditionAccomp.style.color = '#6ee7b7';
    }
  }

  private getPartColor(channel: number): string {
    const palette = [
      '#f59e0b', '#ef4444', '#3b82f6', '#10b981',
      '#06b6d4', '#a855f7', '#ec4899', '#eab308'
    ];
    return palette[(channel - 8) % palette.length] || '#38bdf8';
  }
}
