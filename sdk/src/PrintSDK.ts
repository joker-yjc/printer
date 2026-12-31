/**
 * 打印 SDK 核心类
 * 提供完整的打印功能封装
 * 解耦设计：直接接收模板数据，不依赖模板服务
 */

import { createPrintEngine } from './printEngine';
import type { PrintTemplate, GroupProcessor } from './types';
import type { PipeExecutor } from './pipes/types';
import type { AggregatorExecutor } from './aggregators/types';
import {
  generateBatchPrintStyles,
  generatePrintHTML,
  getPageSizeFromConfig,
} from './printEngine/htmlTemplate';
import { waitForImagesLoaded } from './utils/resourceLoader';
import { getGlobalConfig } from './config/globalConfig';
import { createLogger, type Logger, type LogLevel } from './utils/logger';

/**
 * 创建 SDK 实例的配置选项
 */
export interface PrintSDKOptions {
  /** 自定义管道执行器列表 */
  customPipes?: PipeExecutor[];
  /** 自定义聚合器执行器列表，覆盖全局与内置同名聚合器 */
  customAggregators?: AggregatorExecutor[];
  /** 是否对输出内容进行 HTML 转义，覆盖全局配置，默认 true */
  escapeHtml?: boolean;
  /** 自定义分组处理器，覆盖全局配置；返回 null/undefined 时回退内置分组 */
  groupProcessor?: GroupProcessor;
  /** 日志等级，默认 'warn'（只输出 warn/error） */
  logLevel?: LogLevel;
}

/**
 * ✅ 使用 DOMParser 提取 HTML body 内容（比正则更健壮）
 * @param html 完整的 HTML 字符串
 * @returns body 内的内容，如果解析失败返回 null
 */
function extractBodyContent(html: string, logger: Logger): string | null {
  try {
    // 使用 DOMParser 解析 HTML
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    // 获取 body 内容
    const bodyContent = doc.body?.innerHTML?.trim();

    if (!bodyContent) {
      logger.warn('[PrintSDK] 无法提取 body 内容');
      return null;
    }

    return bodyContent;
  } catch (error) {
    logger.error('[PrintSDK] 解析 HTML 失败:', error);
    // 兜底：使用正则提取
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
    return bodyMatch?.[1]?.trim() || null;
  }
}

/**
 * 打印选项
 */
export interface PrintOptions {
  template: PrintTemplate;  // 直接传入模板数据
  data: any;                // 打印数据
  preview?: boolean;        // 是否预览（默认 false）
}

/**
 * 批量打印选项（同模板多数据）
 */
export interface BatchPrintOptions {
  preview?: boolean;           // 是否预览（默认 false）
  onProgress?: (progress: BatchPrintProgress) => void;  // 进度回调
}

/**
 * 批量打印进度
 */
export interface BatchPrintProgress {
  total: number;      // 总任务数
  completed: number;  // 已完成数
  failed: number;     // 失败数
  currentIndex: number;  // 当前处理的索引（-1 表示未开始/已结束）
}

/**
 * 模板 + 数据组
 */
export interface PrintTemplateGroup {
  template: PrintTemplate;
  dataList: any[];
}

/**
 * 多模板打印选项
 */
export interface MultiTemplatePrintOptions {
  preview?: boolean;
  onProgress?: (progress: MultiTemplatePrintProgress) => void;
}

/**
 * 多模板打印进度
 */
export interface MultiTemplatePrintProgress {
  totalGroups: number;
  completedGroups: number;
  totalDataItems: number;
  completedDataItems: number;
  failed: number;
  currentGroupIndex: number;
  currentDataIndex: number;
}

export class PrintSDK {
  private customPipes?: PipeExecutor[];
  private customAggregators?: AggregatorExecutor[];
  private escapeHtml: boolean;
  private groupProcessor?: GroupProcessor;
  private logger: Logger;

  constructor(options?: PrintSDKOptions) {
    this.customPipes = options?.customPipes;
    this.logger = createLogger(options?.logLevel ?? getGlobalConfig().logLevel ?? 'warn');
    this.escapeHtml = options?.escapeHtml ?? getGlobalConfig().escapeHtml ?? true;
    // 合并：全局在前、实例在后（实例覆盖全局），最终传给 PrintEngine
    const globalAggregators = getGlobalConfig().aggregators ?? [];
    const instanceAggregators = options?.customAggregators ?? [];
    this.customAggregators = [...globalAggregators, ...instanceAggregators];
    // 单值覆盖，同 escapeHtml 规则：实例级优先于全局
    this.groupProcessor = options?.groupProcessor ?? getGlobalConfig().groupProcessor;
  }

  /**
   * 打印
   * @param options 打印选项
   * @param options.template 模板数据
   * @param options.data 数据对象
   * @param options.preview 是否预览（默认 false）
   */
  async print(options: PrintOptions): Promise<void> {
    const { template, data, preview = false } = options;
    const engine = createPrintEngine(template, data, {
      customPipes: this.customPipes,
      escapeHtml: this.escapeHtml,
      customAggregators: this.customAggregators,
      groupProcessor: this.groupProcessor,
      logLevel: this.logger.level,
    });

    if (preview) {
      // 预览模式：打开新窗口显示
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        throw new Error('Failed to open print window. Please check browser settings.');
      }

      const html = await engine.generatePrintHTML();
      printWindow.document.write(html);
      printWindow.document.close();

      // 等待所有图片加载完成后再打印
      await waitForImagesLoaded(printWindow.document, 10000, this.logger);
      printWindow.print();
    } else {
      // 直接打印模式：在隐藏 iframe 中打印
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.top = '-9999px';
      iframe.style.left = '-9999px';
      document.body.appendChild(iframe);

      const html = await engine.generatePrintHTML();
      const iframeDoc = iframe.contentWindow?.document;
      if (!iframeDoc) {
        throw new Error('Failed to access iframe document');
      }

      iframeDoc.write(html);
      iframeDoc.close();

      // 等待所有图片加载完成后再打印
      // 注意：二维码和条形码已同步生成为base64，主要等待外部图片资源
      await waitForImagesLoaded(iframeDoc, 10000, this.logger);

      // ✅ 监听打印完成事件后再移除 iframe
      const cleanup = () => {
        if (iframe.parentNode) {
          document.body.removeChild(iframe);
        }
      };

      // 优先使用 afterprint 事件（现代浏览器支持）
      if (iframe.contentWindow) {
        iframe.contentWindow.addEventListener('afterprint', cleanup, { once: true });
      }

      // 触发打印
      iframe.contentWindow?.print();

      // 兜底：如果 afterprint 事件未触发（如用户取消打印），5秒后清理
      setTimeout(() => {
        if (iframe.parentNode) {
          this.logger.warn('[PrintSDK] afterprint 事件未触发，执行兜底清理');
          cleanup();
        }
      }, 5000);
    }
  }

  /**
   * 快捷打印（不预览）
   * @param template 模板数据
   * @param data 数据对象
   */
  async printDirect(template: PrintTemplate, data: any): Promise<void> {
    return this.print({ template, data, preview: false });
  }

  /**
   * 预览后打印
   * @param template 模板数据
   * @param data 数据对象
   */
  async printWithPreview(template: PrintTemplate, data: any): Promise<void> {
    return this.print({ template, data, preview: true });
  }

  /**
   * 仅生成 HTML（不打印）
   * @param template 模板数据
   * @param data 数据对象
   * @returns HTML 字符串
   */
  async generateHTML(template: PrintTemplate, data: any): Promise<string> {
    const engine = createPrintEngine(template, data, {
      customPipes: this.customPipes,
      escapeHtml: this.escapeHtml,
      customAggregators: this.customAggregators,
      groupProcessor: this.groupProcessor,
      logLevel: this.logger.level,
    });
    return await engine.generatePrintHTML();
  }

  /**
   * 生成批量打印 HTML（同模板多数据）
   * 供 Electron 等需要自行处理打印的环境使用
   * @param template 模板数据
   * @param dataList 数据列表
   * @param options 选项（支持 onProgress 回调）
   * @returns 完整的批量打印 HTML 字符串
   */
  async generateHTMLMultiple(
    template: PrintTemplate,
    dataList: any[],
    options: { onProgress?: (progress: BatchPrintProgress) => void } = {}
  ): Promise<string> {
    const { onProgress } = options;
    const { page } = template;

    if (!dataList || dataList.length === 0) {
      throw new Error('[PrintSDK] generateHTMLMultiple: dataList 不能为空');
    }

    const progress: BatchPrintProgress = {
      total: dataList.length,
      completed: 0,
      failed: 0,
      currentIndex: -1,
    };

    onProgress?.(progress);

    const allPagesHTML: string[] = [];

    for (let i = 0; i < dataList.length; i++) {
      const data = dataList[i];
      progress.currentIndex = i;
      onProgress?.(progress);

      try {
        const engine = createPrintEngine(template, data, {
          customPipes: this.customPipes,
          escapeHtml: this.escapeHtml,
          customAggregators: this.customAggregators,
          groupProcessor: this.groupProcessor,
          logLevel: this.logger.level,
        });
        const html = await engine.generatePrintHTML();
        const bodyContent = extractBodyContent(html, this.logger);
        if (bodyContent) {
          allPagesHTML.push(bodyContent);
        }
        progress.completed++;
        onProgress?.(progress);
      } catch (error) {
        progress.failed++;
        progress.completed++;
        onProgress?.(progress);
        this.logger.error(`处理数据 ${i} 失败:`, error);
      }
    }

    progress.currentIndex = -1;
    onProgress?.(progress);

    const { widthMm: pageWidthMm, heightMm: pageHeightMm } = getPageSizeFromConfig(page);
    const styles = generateBatchPrintStyles({
      pageWidthMm,
      pageHeightMm,
      marginTop: page.marginMm?.top ?? 0,
      marginRight: page.marginMm?.right ?? 0,
      marginBottom: page.marginMm?.bottom ?? 0,
      marginLeft: page.marginMm?.left ?? 0,
      isContinuous: page.size === 'CONTINUOUS',
      minHeightMm: page.minHeightMm,
    });

    return generatePrintHTML({
      title: '批量打印',
      styles,
      bodyContent: allPagesHTML.join('\n'),
    });
  }

  /**
   * 生成多模板批量打印 HTML
   * 供 Electron 等需要自行处理打印的环境使用
   * @param groups 模板+数据组列表
   * @param options 选项（支持 onProgress 回调）
   * @returns 完整的多模板批量打印 HTML 字符串
   */
  async generateHTMLMultiTemplate(
    groups: PrintTemplateGroup[],
    options: { onProgress?: (progress: MultiTemplatePrintProgress) => void } = {}
  ): Promise<string> {
    const { onProgress } = options;

    if (!groups || groups.length === 0) {
      throw new Error('[PrintSDK] generateHTMLMultiTemplate: groups 不能为空');
    }

    const totalDataItems = groups.reduce((sum, g) => sum + g.dataList.length, 0);

    const progress: MultiTemplatePrintProgress = {
      totalGroups: groups.length,
      completedGroups: 0,
      totalDataItems,
      completedDataItems: 0,
      failed: 0,
      currentGroupIndex: 0,
      currentDataIndex: -1,
    };

    onProgress?.(progress);

    const allPagesHTML: string[] = [];

    for (let groupIdx = 0; groupIdx < groups.length; groupIdx++) {
      const group = groups[groupIdx];
      progress.currentGroupIndex = groupIdx;
      progress.currentDataIndex = -1;
      onProgress?.(progress);

      for (let dataIdx = 0; dataIdx < group.dataList.length; dataIdx++) {
        const data = group.dataList[dataIdx];
        progress.currentDataIndex = dataIdx;
        onProgress?.(progress);

        try {
          const engine = createPrintEngine(group.template, data, {
            customPipes: this.customPipes,
            escapeHtml: this.escapeHtml,
            customAggregators: this.customAggregators,
            groupProcessor: this.groupProcessor,
            logLevel: this.logger.level,
          });
          const html = await engine.generatePrintHTML();
          const bodyContent = extractBodyContent(html, this.logger);
          if (bodyContent) {
            allPagesHTML.push(bodyContent);
          }
          progress.completedDataItems++;
          onProgress?.(progress);
        } catch (error) {
          progress.failed++;
          progress.completedDataItems++;
          onProgress?.(progress);
          this.logger.error(
            `[PrintSDK] 处理失败: groupIndex=${groupIdx}, dataIndex=${dataIdx}`,
            error
          );
        }
      }

      progress.completedGroups++;
      onProgress?.(progress);
    }

    progress.currentGroupIndex = -1;
    progress.currentDataIndex = -1;
    onProgress?.(progress);

    const page = groups[0]?.template?.page;
    if (!page) {
      throw new Error('[PrintSDK] generateHTMLMultiTemplate: 第一个模板缺少 page 配置');
    }

    const { widthMm: pageWidthMm, heightMm: pageHeightMm } = getPageSizeFromConfig(page);

    const styles = generateBatchPrintStyles({
      pageWidthMm,
      pageHeightMm,
      marginTop: page.marginMm?.top ?? 0,
      marginRight: page.marginMm?.right ?? 0,
      marginBottom: page.marginMm?.bottom ?? 0,
      marginLeft: page.marginMm?.left ?? 0,
      isContinuous: page.size === 'CONTINUOUS',
      minHeightMm: page.minHeightMm,
    });

    return generatePrintHTML({
      title: '多模板批量打印',
      styles,
      bodyContent: allPagesHTML.join('\n'),
    });
  }

  /**
   * 执行浏览器打印（供 printMultiple / printMultiTemplate 复用）
   */
  private async executePrint(html: string, preview: boolean): Promise<void> {
    if (preview) {
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        throw new Error('Failed to open print window');
      }
      printWindow.document.write(html);
      printWindow.document.close();
      await waitForImagesLoaded(printWindow.document, 10000, this.logger);
      printWindow.print();
    } else {
      const iframe = document.createElement('iframe');
      iframe.style.position = 'fixed';
      iframe.style.top = '-9999px';
      iframe.style.left = '-9999px';
      document.body.appendChild(iframe);

      const iframeDoc = iframe.contentWindow?.document;
      if (!iframeDoc) {
        throw new Error('Failed to access iframe document');
      }

      iframeDoc.write(html);
      iframeDoc.close();
      await waitForImagesLoaded(iframeDoc, 10000, this.logger);

      const cleanup = () => {
        if (iframe.parentNode) {
          document.body.removeChild(iframe);
        }
      };

      if (iframe.contentWindow) {
        iframe.contentWindow.addEventListener('afterprint', cleanup, { once: true });
      }

      iframe.contentWindow?.print();

      setTimeout(() => {
        if (iframe.parentNode) {
          this.logger.warn('[PrintSDK] afterprint 事件未触发，执行兜底清理');
          cleanup();
        }
      }, 5000);
    }
  }

  /**
   * 批量打印（同模板多数据）
   * 生成包含所有数据的完整打印文档，只需要用户确认一次打印
   * @param template 模板数据
   * @param dataList 数据列表
   * @param options 批量打印选项
   */
  async printMultiple(
    template: PrintTemplate,
    dataList: any[],
    options: BatchPrintOptions = {}
  ): Promise<void> {
    const { preview = false, onProgress } = options;
    const fullHTML = await this.generateHTMLMultiple(template, dataList, { onProgress });
    await this.executePrint(fullHTML, preview);
  }

  /**
   * 多模板批量打印
   * 支持多个模板各自绑定数据列表，一次打印确认
   *
   * 注意：所有模板需使用相同纸张尺寸，混合尺寸暂不支持
   * @param groups 模板+数据组列表
   * @param options 打印选项
   */
  async printMultiTemplate(
    groups: PrintTemplateGroup[],
    options: MultiTemplatePrintOptions = {}
  ): Promise<void> {
    const { preview = false, onProgress } = options;
    const fullHTML = await this.generateHTMLMultiTemplate(groups, { onProgress });
    await this.executePrint(fullHTML, preview);
  }
}

/**
 * 创建 SDK 实例
 * @param options 配置选项（支持自定义管道等）
 * @returns PrintSDK 实例
 */
export function createPrintSDK(options?: PrintSDKOptions): PrintSDK {
  return new PrintSDK(options);
}
