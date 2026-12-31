import { describe, expect, it } from 'vitest';
import {
  detectAlignment,
  pickSameSectionComps,
} from '../src/pages/Designer/components/Canvas/alignmentDetector';

const layout = (xMm: number, yMm: number) => ({
  mode: 'absolute' as const,
  xMm,
  yMm,
  widthMm: 60,
  heightMm: 8,
});

const headerComp = { id: 'h1', type: 'text' as const, layout: layout(0, 5) };
const contentComp = { id: 'c1', type: 'text' as const, layout: layout(0, 120) };
const dragging = { id: 'c2', type: 'text' as const, layout: layout(0, 5.3) };

describe('跨区域对齐', () => {
  it('把三区组件合并比较会产生跨区误吸附（问题本身）', () => {
    const result = detectAlignment(dragging, [headerComp, contentComp], 3.78, 100);
    expect(result.snapY).toBe(5);
  });

  it('只取同区域组件后不再跨区吸附', () => {
    const sameSection = pickSameSectionComps('c2', {
      header: [headerComp],
      content: [contentComp, dragging],
      footer: [],
    });
    expect(sameSection.map((c) => c.id)).toEqual(['c1', 'c2']);

    const result = detectAlignment(dragging, sameSection, 3.78, 100);
    expect(result.snapY).toBeUndefined();
  });

  it('页头组件只与页头比较', () => {
    const sameSection = pickSameSectionComps('h1', {
      header: [headerComp],
      content: [contentComp],
      footer: [],
    });
    expect(sameSection.map((c) => c.id)).toEqual(['h1']);
  });

  it('页脚组件只与页脚比较', () => {
    const footerComp = { id: 'f1', type: 'text' as const, layout: layout(0, 5) };
    const sameSection = pickSameSectionComps('f1', {
      header: [headerComp],
      content: [contentComp],
      footer: [footerComp],
    });
    expect(sameSection.map((c) => c.id)).toEqual(['f1']);
  });

  it('同区域内仍能正常吸附', () => {
    const near = { id: 'c3', type: 'text' as const, layout: layout(0, 5.2) };
    const result = detectAlignment(near, [contentComp, dragging], 3.78, 100);
    expect(result.snapY).toBe(5.3);
  });
});
