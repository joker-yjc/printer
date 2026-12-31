/**
 * 打印 SDK 统一导出
 * 这个文件将来可以直接独立为 @jcyao/print-sdk 包
 */

// 导出SDK主类（解耦版本，无需配置）
export { PrintSDK, createPrintSDK } from './PrintSDK';
export type {
  PrintSDKOptions,
  PrintOptions,
  BatchPrintOptions,
  BatchPrintProgress,
  PrintTemplateGroup,
  MultiTemplatePrintOptions,
  MultiTemplatePrintProgress,
} from './PrintSDK';

// 导出全局配置
export { configureSDK } from './config/globalConfig';
export type { SDKGlobalConfig } from './config/globalConfig';

// 导出分级日志与模板校验
export { createLogger, defaultLogger } from './utils/logger';
export type { Logger, LogLevel } from './utils/logger';
export { validateTemplate, PrintValidationError } from './printEngine/validateTemplate';

// 导出打印引擎
export { PrintEngine, createPrintEngine } from './printEngine';
export type { ComponentRenderer, RenderContext } from './printEngine';

// 导出常量
export {
  MM_TO_PX,
  COMPONENT_DEFAULT_SIZE,
  TABLE_DEFAULT,
  STYLE_DEFAULT,
  TABLE_STYLE_DEFAULT,
  TABLE_HEADER_STYLE_DEFAULT,
  TABLE_DENSITY_PRESETS,
  BARCODE_CONFIG,
  QRCODE_CONFIG
} from './printEngine/constants';

// 导出HTML模板工具
export {
  generatePrintPageStyles,
  generateBatchPrintStyles,
  generatePrintHTML,
  getPageSizeFromConfig,
} from './printEngine/htmlTemplate';

// 导出所有渲染器（允许用户扩展）
export {
  TextRenderer,
  TableRenderer,
  resolveSummaryMode,
  ImageRenderer,
  RectRenderer,
  LineRenderer,
  QRCodeRenderer,
  BarcodeRenderer,
} from './printEngine/renderers';

// 导出类型定义
export type {
  PrintTemplate,
  ComponentNode,
  DataBinding,
  DataField,
  PipeConfig,
  PageConfig,
  PageNumberConfig,
  ComponentType,
  PageSection,
  SchemaFieldType,
  SchemaField,
  SchemaDictionary,
  MockData,
  TableProps,
  TableGroupConfig,
  GroupProcessor,
  GroupSummaryItem,
  TableColumn,
  TableColumnSummary,
  TableColumnStyle,
  TableHeaderStyle,
  TableSummaryStyle,
  SummaryExtraRow,
  SummaryExtraRowItem,
} from './types';

// 导出管道类型（供自定义管道使用）
export type { PipeExecutor } from './pipes/types';

// 导出聚合器类型（供自定义聚合器使用）
export type { AggregatorExecutor } from './aggregators/types';
