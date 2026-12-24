/**
 * Yamaha PSR-SX920 專注創作台 (V2) 一鍵鋪滿乾淨覆蓋驗證測試
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { DrumStepGrid } from '../src/creator/drum-step-grid';

describe('V2 Creator: 一鍵鋪滿 4 小節 (Clone First Bar) 徹底覆蓋驗證', () => {
  const originalDoc = (global as any).document;

  beforeEach(() => {
    (global as any).document = {
      createElement: () => ({
        className: '',
        innerHTML: '',
        style: {},
        dataset: {},
        appendChild: () => {},
        querySelectorAll: () => [],
        querySelector: () => null,
        addEventListener: () => {},
        setAttribute: () => {},
        classList: { add: () => {}, remove: () => {} },
      }),
    };
  });

  afterEach(() => {
    (global as any).document = originalDoc;
  });

  it('鼓組步進網格：第 2 小節原有的殘留音符在一鍵鋪滿後應被徹底覆蓋', () => {
    const container = document.createElement('div') as any;
    const drumGrid = new DrumStepGrid(container, 4);
    const stepsPerBar = drumGrid.getStepsPerBar();

    // 模擬：大鼓 (36) 在第 1 小節只在 step 0 有音符，第 2 小節在 step 20 有殘留音符
    const drumPattern = new Map<number, boolean[]>();
    const totalSteps = 4 * stepsPerBar;
    const kickSteps = new Array(totalSteps).fill(false);
    kickSteps[0] = true;
    kickSteps[20] = true; // Bar 2 舊殘留
    drumPattern.set(36, kickSteps);

    drumGrid.setPatternData(drumPattern);

    // 執行一鍵鋪滿
    drumGrid.cloneFirstBar();

    const resultPattern = drumGrid.getPatternData();
    const resultKick = resultPattern.get(36)!;

    // step 0, 16, 32, 48 應為 true
    expect(resultKick[0]).toBe(true);
    expect(resultKick[16]).toBe(true);
    expect(resultKick[32]).toBe(true);
    expect(resultKick[48]).toBe(true);

    // 舊殘留 step 20 必須為 false
    expect(resultKick[20]).toBe(false);
  });
});
