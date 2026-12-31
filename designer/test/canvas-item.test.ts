import { describe, expect, it } from 'vitest';
import {
  isComponentOutOfBounds,
  resolvePageSizeMm,
} from '../src/pages/Designer/components/Canvas/canvasBounds';
import type { ComponentNode, PageConfig } from '../src/types';

const page = (over: Partial<PageConfig> = {}): PageConfig => ({
  size: 'A4',
  orientation: 'portrait',
  marginMm: { top: 10, right: 10, bottom: 10, left: 10 },
  ...over,
});

const comp = (xMm: number, yMm: number, widthMm = 40, heightMm = 10): ComponentNode => ({
  id: 'c1',
  type: 'text',
  layout: { mode: 'absolute', xMm, yMm, widthMm, heightMm },
  props: { text: 'x' },
});

describe('组件越界判断', () => {
  it('宽度超出页面即越界（三个区域通用）', () => {
    expect(isComponentOutOfBounds(comp(180, 20), 'content', page())).toBe(true);
    expect(isComponentOutOfBounds(comp(160, 20), 'content', page())).toBe(false);
  });

  it('页头组件按页头高度判断', () => {
    const cfg = page({ headerEnabled: true, headerHeight: 20 });
    expect(isComponentOutOfBounds(comp(20, 5), 'header', cfg)).toBe(false); // 底部 15mm
    expect(isComponentOutOfBounds(comp(20, 15), 'header', cfg)).toBe(true); // 底部 25mm
  });

  it('页脚组件按页脚高度判断', () => {
    const cfg = page({ footerEnabled: true, footerHeight: 20 });
    expect(isComponentOutOfBounds(comp(20, 5), 'footer', cfg)).toBe(false);
    expect(isComponentOutOfBounds(comp(20, 15), 'footer', cfg)).toBe(true);
  });

  it('内容区组件在有页头页脚时按内容区高度判断', () => {
    const cfg = page({ headerEnabled: true, headerHeight: 20, footerEnabled: true, footerHeight: 20 });
    // 内容区高度 = 297 - 10 - 10 - 20 - 20 = 237
    expect(isComponentOutOfBounds(comp(20, 220), 'content', cfg)).toBe(false);
    expect(isComponentOutOfBounds(comp(20, 230), 'content', cfg)).toBe(true);
    expect(isComponentOutOfBounds(comp(20, -1), 'content', cfg)).toBe(true);
  });

  it('无页头页脚时按整页高度判断', () => {
    expect(isComponentOutOfBounds(comp(20, 280), 'content', page())).toBe(false);
    expect(isComponentOutOfBounds(comp(20, 290), 'content', page())).toBe(true);
  });

  it('连续纸只判断宽度', () => {
    const cfg = page({ size: 'CONTINUOUS', widthMm: 80 });
    expect(isComponentOutOfBounds(comp(30, 5000), 'content', cfg)).toBe(false);
    expect(isComponentOutOfBounds(comp(50, 20), 'content', cfg)).toBe(true);
  });

  it('横向纸张按横向尺寸判断', () => {
    const cfg = page({ orientation: 'landscape' });
    // A4 横向：宽 297 高 210
    expect(isComponentOutOfBounds(comp(250, 20), 'content', cfg)).toBe(false);
    expect(isComponentOutOfBounds(comp(260, 20), 'content', cfg)).toBe(true);
  });
});

describe('页面尺寸解析', () => {
  it('A4 纵向', () => {
    expect(resolvePageSizeMm(page(), 10000)).toEqual({ widthMm: 210, heightMm: 297 });
  });

  it('A4 横向交换宽高', () => {
    expect(resolvePageSizeMm(page({ orientation: 'landscape' }), 10000)).toEqual({
      widthMm: 297,
      heightMm: 210,
    });
  });

  it('A5 纵向', () => {
    expect(resolvePageSizeMm(page({ size: 'A5' }), 10000)).toEqual({
      widthMm: 148,
      heightMm: 210,
    });
  });

  it('CUSTOM 缺省回退到 A4 尺寸', () => {
    expect(resolvePageSizeMm(page({ size: 'CUSTOM' }), 10000)).toEqual({
      widthMm: 210,
      heightMm: 297,
    });
  });

  it('CUSTOM 使用自定义尺寸', () => {
    expect(
      resolvePageSizeMm(page({ size: 'CUSTOM', widthMm: 100, heightMm: 150 }), 10000)
    ).toEqual({ widthMm: 100, heightMm: 150 });
  });

  it('连续纸宽度回退默认 80mm，高度用调用方给定的替身值', () => {
    expect(resolvePageSizeMm(page({ size: 'CONTINUOUS' }), 10000)).toEqual({
      widthMm: 80,
      heightMm: 10000,
    });
    expect(resolvePageSizeMm(page({ size: 'CONTINUOUS', widthMm: 58 }), Infinity)).toEqual({
      widthMm: 58,
      heightMm: Infinity,
    });
  });

  it('连续纸不因横向而交换宽高', () => {
    expect(
      resolvePageSizeMm(page({ size: 'CONTINUOUS', orientation: 'landscape' }), 10000)
    ).toEqual({ widthMm: 80, heightMm: 10000 });
  });
});
