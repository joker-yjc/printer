/**
 * 组件越界判断（纯函数，无 UI 依赖）。
 */
import type { ComponentNode, PageConfig, PageSection } from '../../../../types';
import { CONTINUOUS_PAPER_DEFAULT_WIDTH, HEADER_FOOTER_MIN_HEIGHT } from '../../../../constants';

/**
 * 解析页面尺寸（mm）。
 * 连续纸高度无界，由调用方给一个替身值：画布布局用 10000，越界判断用 Infinity。
 */
export function resolvePageSizeMm(
  pageConfig: PageConfig,
  continuousHeightMm: number
): { widthMm: number; heightMm: number } {
  let widthMm: number;
  let heightMm: number;

  if (pageConfig.size === 'CONTINUOUS') {
    widthMm = pageConfig.widthMm || CONTINUOUS_PAPER_DEFAULT_WIDTH;
    heightMm = continuousHeightMm;
  } else if (pageConfig.size === 'CUSTOM') {
    widthMm = pageConfig.widthMm || 210;
    heightMm = pageConfig.heightMm || 297;
  } else {
    widthMm = pageConfig.size === 'A4' ? 210 : 148;
    heightMm = pageConfig.size === 'A4' ? 297 : 210;
  }

  if (pageConfig.orientation === 'landscape' && pageConfig.size !== 'CONTINUOUS') {
    [widthMm, heightMm] = [heightMm, widthMm];
  }

  return { widthMm, heightMm };
}

/**
 * 组件是否超出所在区域/页面边界。
 * 区域由调用方显式传入，避免为判断区域去遍历三个组件数组。
 */
export function isComponentOutOfBounds(
  comp: ComponentNode,
  section: PageSection,
  pageConfig: PageConfig
): boolean {
  // 连续纸不限制高度
  const { widthMm: pageWidthMm, heightMm: pageHeightMm } = resolvePageSizeMm(pageConfig, Infinity);

  const compRight = (comp.layout.xMm || 0) + (comp.layout.widthMm || 0);
  const compBottom = (comp.layout.yMm || 0) + (comp.layout.heightMm || 0);

  // 连续纸模式：只检测宽度，不检测高度
  if (pageConfig.size === 'CONTINUOUS') {
    return compRight > pageWidthMm;
  }

  // 宽度越界（所有区域通用）
  if (compRight > pageWidthMm) return true;

  const headerEnabled = pageConfig.headerEnabled ?? false;
  const footerEnabled = pageConfig.footerEnabled ?? false;
  const headerH = headerEnabled
    ? Math.max(HEADER_FOOTER_MIN_HEIGHT, pageConfig.headerHeight || HEADER_FOOTER_MIN_HEIGHT)
    : 0;
  const footerH = footerEnabled
    ? Math.max(HEADER_FOOTER_MIN_HEIGHT, pageConfig.footerHeight || HEADER_FOOTER_MIN_HEIGHT)
    : 0;

  if (section === 'header') {
    return compBottom > headerH;
  }
  if (section === 'footer') {
    return compBottom > footerH;
  }

  // content 区域组件
  if (headerEnabled || footerEnabled) {
    const contentH =
      pageHeightMm - pageConfig.marginMm.top - pageConfig.marginMm.bottom - headerH - footerH;
    if ((comp.layout.yMm ?? 0) < 0) return true;
    if (compBottom > contentH) return true;
  }
  return compBottom > pageHeightMm;
}
