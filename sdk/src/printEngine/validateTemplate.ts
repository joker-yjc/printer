/**
 * 模板校验：在生成 HTML 前拦截明显不可用的输入，避免产出错误布局或进入死循环。
 * 校验失败抛 PrintValidationError，调用方必须显式处理，不做静默降级。
 * @module validateTemplate
 */

import type { ComponentNode, PrintTemplate } from '../types';
import { TABLE_DEFAULT, TABLE_STYLE_DEFAULT } from './constants';
import { getPageSizeFromConfig } from './htmlTemplate';

/** 模板校验失败错误，issues 列出全部问题项 */
export class PrintValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`[PrintEngine] 模板校验失败：\n- ${issues.join('\n- ')}`);
    this.name = 'PrintValidationError';
    this.issues = issues;
  }
}

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const maxBottom = (components: ComponentNode[] = []): number =>
  components.reduce(
    (max, comp) => Math.max(max, (comp.layout?.yMm || 0) + (comp.layout?.heightMm || 0)),
    0
  );

/**
 * 校验模板可用性：页面尺寸、边距、组件坐标与字号、表格首行是否放得下。
 * 只拦截"必然无法正确排版"的输入；边界但可渲染的配置交给分页兜底处理。
 */
export function validateTemplate(template: PrintTemplate): void {
  const issues: string[] = [];
  const { page } = template;
  const isContinuous = page.size === 'CONTINUOUS';

  if (!['A4', 'A5', 'CUSTOM', 'CONTINUOUS'].includes(page.size)) {
    issues.push(`page.size 非法：${String(page.size)}`);
  }

  const { widthMm, heightMm } = getPageSizeFromConfig(page);
  if (!isFiniteNumber(widthMm) || widthMm <= 0) {
    issues.push(`页面宽度非法：${widthMm}`);
  }
  if (!isContinuous && (!isFiniteNumber(heightMm) || heightMm <= 0)) {
    issues.push(`页面高度非法：${heightMm}`);
  }

  for (const key of ['top', 'right', 'bottom', 'left'] as const) {
    const value = page.marginMm?.[key];
    if (value !== undefined && (!isFiniteNumber(value) || value < 0)) {
      issues.push(`页边距 ${key} 非法：${value}`);
    }
  }
  for (const key of ['headerHeight', 'footerHeight'] as const) {
    const value = page[key];
    if (value !== undefined && (!isFiniteNumber(value) || value < 0)) {
      issues.push(`${key} 非法：${value}`);
    }
  }

  const marginTop = page.marginMm?.top || 0;
  const marginBottom = page.marginMm?.bottom || 0;
  const headerHeight = page.headerEnabled
    ? Math.max(page.headerHeight || 0, maxBottom(template.headerComponents))
    : 0;
  const footerHeight = page.footerEnabled
    ? Math.max(page.footerHeight || 0, maxBottom(template.footerComponents))
    : 0;
  const contentHeight = isContinuous
    ? Infinity
    : heightMm - marginTop - marginBottom - headerHeight - footerHeight;
  if (!isContinuous && contentHeight <= 0) {
    issues.push(
      `内容区高度为 ${contentHeight}mm（页高 ${heightMm} - 页边距 - 页头 ${headerHeight} - 页脚 ${footerHeight}），无法排版`
    );
  }

  const checkComponent = (comp: ComponentNode, scope: string) => {
    if (!comp.id) {
      issues.push(`${scope}存在缺少 id 的组件`);
    }
    for (const key of ['xMm', 'yMm', 'widthMm', 'heightMm'] as const) {
      const value = comp.layout?.[key];
      if (value !== undefined && (!isFiniteNumber(value) || value < 0)) {
        issues.push(`组件 ${comp.id} 的 layout.${key} 非法：${value}`);
      }
    }
    const fontSize = comp.style?.fontSize;
    if (fontSize !== undefined && (!isFiniteNumber(fontSize) || fontSize <= 0)) {
      issues.push(`组件 ${comp.id} 的 fontSize 非法：${fontSize}`);
    }
    if (comp.type === 'table' && !isContinuous) {
      const scale = Math.max(1, (fontSize || TABLE_STYLE_DEFAULT.FONT_SIZE) / TABLE_STYLE_DEFAULT.FONT_SIZE);
      const header = comp.props?.showHeader === false ? 0 : TABLE_DEFAULT.HEADER_HEIGHT * scale;
      const row = TABLE_DEFAULT.MIN_ROW_HEIGHT * TABLE_DEFAULT.ROW_HEIGHT_FACTOR * scale;
      if (header + row > contentHeight) {
        issues.push(
          `表格 ${comp.id} 的表头+单行估算高度 ${(header + row).toFixed(2)}mm 超过内容区高度 ${contentHeight.toFixed(2)}mm（字号过大或页面过小）`
        );
      }
    }
  };

  (template.components || []).forEach((comp) => checkComponent(comp, '正文'));
  (template.headerComponents || []).forEach((comp) => checkComponent(comp, '页头'));
  (template.footerComponents || []).forEach((comp) => checkComponent(comp, '页脚'));

  const pageNumber = page.pageNumber;
  if (pageNumber) {
    for (const key of ['customX', 'customY', 'offsetX', 'offsetY'] as const) {
      const value = pageNumber[key];
      if (value !== undefined && !isFiniteNumber(value)) {
        issues.push(`页码 ${key} 非法：${value}`);
      }
    }
    const fontSize = pageNumber.style?.fontSize;
    if (fontSize !== undefined && (!isFiniteNumber(fontSize) || fontSize <= 0)) {
      issues.push(`页码 fontSize 非法：${fontSize}`);
    }
  }

  if (issues.length > 0) {
    throw new PrintValidationError(issues);
  }
}
