# @jcyao/print-sdk

[![npm version](https://img.shields.io/npm/v/@jcyao/print-sdk.svg)](https://www.npmjs.com/package/@jcyao/print-sdk)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

通用打印 SDK - 客户端打印解决方案

**当前版本**: v1.14.0

## 🎨 在线演示

**可视化模板设计器**: https://printer-pi-five.vercel.app

拖拽式设计打印模板，生成模板 JSON 后直接配合 SDK 使用。内置示例数据，无需搭建环境即可体验。

## 📋 更新日志

详见 [CHANGELOG.md](https://github.com/joker-yjc/printer/blob/master/sdk/CHANGELOG.md)。

## ✨ 特性

- 🎨 **可视化模板设计** - 拖拽式设计打印模板，支持页头/页脚区域
- 📄 **多组件支持** - 文本、表格、图片、二维码、条形码等
- 🔄 **数据绑定** - Schema 驱动的数据绑定系统
- 📊 **表格高级功能** - 跨页分页、表头重复、表格合计、字段分组（组标题 + 组小计）
- 🎭 **自定义分组处理器** - 实例/全局级注入 `groupProcessor`，可完全接管分组策略（排序、过滤、二次加工、合并规则）
- 🔌 **插件化架构** - 易于扩展的渲染器和管道系统，支持自定义管道
- 🛡️ **HTML 转义控制** - 内置 XSS 防护，支持全局/实例级开关，允许富文本渲染
- 💯 **TypeScript** - 完整的类型定义
- 🎯 **高精度计算** - 使用 decimal.js 保证数值精度

## 📦 安装

```bash
npm install @jcyao/print-sdk
```

## 🚀 快速开始

```typescript
import { createPrintSDK } from '@jcyao/print-sdk';

// 创建 SDK 实例（无需配置）
const sdk = createPrintSDK();

// 打印（异步方法，建议 await）
await sdk.print({
  template: {
    pageConfig: {
      size: 'A4',
      orientation: 'portrait',
      marginMm: {
        top: 10,
        right: 10,
        bottom: 10,
        left: 10
      }
    },
    components: [
      {
        id: 'text-1',
        type: 'text',
        layout: {
          xMm: 20,
          yMm: 20,
          widthMm: 170,
          heightMm: 10
        },
        binding: {
          path: 'orderNo'
        },
        props: {
          label: '订单号：'
        }
      }
    ]
  },
  data: {
    orderNo: 'SR202401',
    // ... 更多数据
  }
});
```

## 📖 API 文档

### `createPrintSDK(options?)`

创建 SDK 实例。

```typescript
// 基础用法（无需配置）
const sdk = createPrintSDK();

// 传入自定义管道
const sdk = createPrintSDK({
  customPipes: [
    {
      type: 'myPipe',
      label: '我的管道',
      execute: (value, options) => { /* 自定义逻辑 */ }
    }
  ]
});
```

**参数：**

```typescript
interface PrintSDKOptions {
  customPipes?: PipeExecutor[];  // 自定义管道执行器列表
  customAggregators?: AggregatorExecutor[]; // 自定义聚合器列表
  groupProcessor?: GroupProcessor; // 自定义分组处理器，完全接管分组策略
  escapeHtml?: boolean;          // 是否对输出内容进行 HTML 转义，默认 true
  logLevel?: LogLevel;           // 日志等级：'silent' | 'error' | 'warn' | 'info' | 'debug'，默认 'warn'
}
```

**模板校验**：生成 HTML 前会校验模板（页面尺寸与边距、组件坐标与字号、表格表头 + 单行是否放得进内容区），
不通过时抛 `PrintValidationError`（`issues` 列出全部问题），不会静默产出错误布局。
可用导出的 `validateTemplate(template)` 提前校验。

**日志分级**：SDK 默认只输出 `warn`/`error`，不再向宿主控制台打印调试日志；排查时传 `logLevel: 'debug'`，
或用 `configureSDK({ logLevel })` 全局设置。

### `print(options: PrintOptions)`

执行打印操作。

**参数：**

```typescript
interface PrintOptions {
  template: PrintTemplate;  // 打印模板
  data: any;                // 数据对象
  preview?: boolean;        // 是否预览（默认 false）
}
```

### `sdk.generateHTML(template, data)`

生成预览 HTML（不执行打印）。

```typescript
const html = await sdk.generateHTML(myTemplate, myData);
console.log(html);  // 完整的 HTML 字符串
```

### `sdk.printMultiple(template, dataList, options)`

批量打印（同模板多数据）。

```typescript
const dataList = [
  { orderNo: 'ORDER001', ... },
  { orderNo: 'ORDER002', ... },
  { orderNo: 'ORDER003', ... },
];

await sdk.printMultiple(myTemplate, dataList, {
  preview: true,  // 预览所有
  onProgress: (progress) => {
    console.log(`进度: ${progress.completed}/${progress.total}`);
  }
});
```

### `sdk.generateHTMLMultiple(template, dataList, options?)`

批量生成 HTML（同模板多数据），**不执行打印**，返回完整 HTML 字符串。

适用于 Electron、Node 端或需要自定义打印/保存/转 PDF 的场景：

```typescript
const html = await sdk.generateHTMLMultiple(myTemplate, dataList, {
  onProgress: (progress) => {
    console.log(`进度: ${progress.completed}/${progress.total}`);
  }
});

// Electron 场景：将 HTML 写入隐藏 BrowserWindow 后调用 webContents.print()
fs.writeFileSync('batch.html', html);
```

### `sdk.printMultiTemplate(groups, options)`

多模板批量打印（多模板 + 各自对应的数据列表）。

```typescript
await sdk.printMultiTemplate([
  { template: templateA, dataList: [dataA1, dataA2] },
  { template: templateB, dataList: [dataB1] },
], {
  preview: true,
  onProgress: (progress) => {
    console.log(
      `组: ${progress.completedGroups}/${progress.totalGroups}, 数据: ${progress.completedDataItems}/${progress.totalDataItems}`
    );
  }
});
```

### `sdk.generateHTMLMultiTemplate(groups, options?)`

多模板批量生成 HTML，**不执行打印**，返回完整 HTML 字符串。

适用于 Electron 等需要自行处理打印的环境：

```typescript
const html = await sdk.generateHTMLMultiTemplate([
  { template: templateA, dataList: [dataA1, dataA2] },
  { template: templateB, dataList: [dataB1] },
]);

// Electron 场景：写入临时文件后用 BrowserWindow 打印
const win = new BrowserWindow({ show: false });
win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
win.webContents.print({ silent: false });
```

**参数：**

```typescript
interface PrintTemplateGroup {
  template: PrintTemplate;
  dataList: any[];
}

interface MultiTemplatePrintOptions {
  preview?: boolean;
  onProgress?: (progress: MultiTemplatePrintProgress) => void;
}

interface MultiTemplatePrintProgress {
  totalGroups: number;          // 模板组总数
  completedGroups: number;      // 已完成组数
  totalDataItems: number;       // 总数据条目
  completedDataItems: number;   // 已完成数据条目
  failed: number;               // 失败条目数
  currentGroupIndex: number;    // 当前处理组索引
  currentDataIndex: number;     // 当前处理数据索引
}
```

> ⚠️ **已知限制**：所有模板必须使用相同的纸张尺寸和边距设置。混合纸张尺寸暂不支持。

## 🎨 支持的组件

- **文本组件** - 显示文本内容，支持标签和数据绑定
- **表格组件** - 数组数据表格化展示，支持跨页、表头重复、合计
- **图片组件** - 本地/远程图片、base64 编码
- **二维码组件** - 自动生成二维码
- **条形码组件** - 多种条形码格式
- **线条组件** - 实线/虚线装饰
- **矩形组件** - 边框装饰、背景色块

## 🔄 数据管道

支持 8 种内置管道：

- **date** - 日期格式化 (`YYYY-MM-DD HH:mm:ss`)
- **currency** - 货币格式化 (`¥9999.00`)
- **money** - 金额转换（分↔元、千分位、中文大写金额）
- **chineseNumber** - 中文大写数字（`壹仟`、`叁点壹肆`，支持小数）
- **uppercase/lowercase** - 大小写转换
- **slice** - 字符串截取
- **default** - 默认值处理

**使用示例：**

```typescript
{
  binding: {
    path: 'amount',
    pipes: [
      {
        type: 'money',
        options: {
          mode: 'fenToYuan',  // 分转元
          precision: 2,
          symbol: '¥',
          separator: true     // 千分位分隔
        }
      },
      {
        type: 'chineseNumber',
        options: {
          mode: 'both',       // 同时显示数字和大写
          separator: ' 大写：',
          unit: '元'
        }
      }
    ]
  }
}
```

### MoneyPipe 中文大写金额

```typescript
{
  type: 'money',
  options: {
    mode: 'fenToYuan',
    format: 'chineseUppercase',     // 中文大写金额
    uppercaseMode: 'both',          // 同时显示数字和大写
    separator: '  大写：'           // 自定义连接符
  }
}
// 输出：123.45  大写：壹佰贰拾叁元肆角伍分
```

### ChineseNumberPipe 通用大写

```typescript
{
  type: 'chineseNumber',
  options: {
    mode: 'both',
    separator: ' 大写：',
    unit: ''
  }
}
// 输入 3.14 → 输出 3.14 大写：叁点壹肆
```

### 🧩 自定义管道

内置管道不满足需求时，有两种方式扩展管道系统：

#### 方式一：实例级注入（推荐）

通过 `createPrintSDK({ customPipes })` 注入自定义管道执行器，**仅影响当前实例**：

```typescript
import { createPrintSDK } from '@jcyao/print-sdk';

const sdk = createPrintSDK({
  customPipes: [
    {
      type: 'phoneMask',
      label: '手机号掩码',
      execute: (value: string) => value.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2'),
    },
    {
      type: 'idCard',
      label: '身份证掩码',
      execute: (value: string) => value.replace(/^(.{6})(?:.*)(.{4})$/, '$1********$2'),
    },
  ],
});
```

模板中通过 `type` 直接引用：

```typescript
const template = {
  // ...
  components: [{
    type: 'text',
    binding: {
      path: 'phone',
      pipes: [{ type: 'phoneMask' }]  // 与内置管道用法完全一致
    }
  }]
};
```

#### 方式二：全局注册

通过 `registerExecutor()` 注册到全局注册表，**影响所有实例**：

```typescript
import { registerExecutor } from '@jcyao/print-sdk';

// 全局注册自定义管道（所有 SDK 实例都会生效）
registerExecutor({
  type: 'phoneMask',
  label: '手机号掩码',
  execute: (value: string) => value.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2'),
});
```

#### 两种方式的区别

| 特性 | `customPipes`（实例级） | `registerExecutor`（全局） |
|------|------------------------|--------------------------|
| 作用域 | 仅当前 SDK 实例 | 所有 SDK 实例 |
| 隔离性 | 不同实例互不影响 | 全局共享，影响所有实例 |
| 能否覆盖内置管道 | 能（优先级高于内置） | 能（直接覆盖全局注册表） |
| 推荐场景 | 多实例需要不同管道 / 不想污染全局 | 单例应用 / 确认全局生效 |

> 💡 **推荐**：大多数场景使用 `customPipes`（实例级），仅在确认需要全局生效时使用 `registerExecutor`。

**校验规则（customPipes）：**

| 条件 | 行为 |
|------|------|
| `type` 为空 | 抛错 |
| `execute` 非函数 | 抛错 |
| `type` 与内置管道重名 | 警告 (`console.warn`)，允许覆盖 |
| `type` 在 customPipes 中重复 | 警告，后者覆盖前者 |
| `execute` 执行异常 | 自动捕获，返回原值，管道链不中断 |

## 🧮 自定义聚合器

内置聚合类型（`sum/avg/max/min/count`）不满足需求时，可通过聚合器扩展聚合算法（如四舍五入、向上取整、加权求和、去重计数等）。

### 方式一：实例级注入（推荐）

```typescript
import { createPrintSDK } from '@jcyao/print-sdk';

const ceilSum = {
  type: 'ceil-sum',
  label: '向上取整求和',
  aggregate(values: any[]) {
    const nums = values.map(Number).filter(v => !isNaN(v));
    return Math.ceil(nums.reduce((s, v) => s + v, 0));
  },
};

const sdk = createPrintSDK({ customAggregators: [ceilSum] });

// 模板列合计 / 分组小计引用自定义聚合类型
// columns: [{ dataIndex: 'amount', summary: { type: 'ceil-sum', precision: 0 } }]
```

### 方式二：全局注册

```typescript
import { configureSDK } from '@jcyao/print-sdk';

configureSDK({ aggregators: [ceilSum] });
```

### 优先级与规则

- 优先级：实例级 `customAggregators` > 全局级 `aggregators` > 内置聚合器
- `aggregate(values, options)` 接收该字段的**原始值数组**（未过滤、未数值化），返回：
  - `number`：继续走 `precision/prefix/suffix/pipe` 格式化
  - `string`：作为最终文本直接输出
  - `undefined`：表示无效（无数值），统一显示 `-`
- `options` 来自 `TableColumnSummary.options`，用于向自定义聚合器传参

### 生效范围

自定义聚合器（含内置聚合器）会在以下三处生效，凡走聚合计算的地方都复用同一套聚合器：

| 位置 | 配置入口 | 说明 |
|------|---------|------|
| 表格列合计 | `columns[].summary.type` | 表尾合计行（tfoot） |
| 分组小计 | `groupBy.summaryItems[].summary.type` | 分组小计行；未配置时回退该列的 `summary.type` |
| 合计额外行 | `summaryExtraRows[].items[].sourceColumn` | 额外行**引用列的** `summary.type`，本身不单独配聚合类型 |

#### 不同位置取值方式的差异

| 位置 | 消费的结果 | 是否走 `precision/prefix/suffix` |
|------|-----------|-------------------------------|
| 表格列合计（主合计行） | `text` | ✅ 走 |
| 分组小计（无 `pipes`） | `text` | ✅ 走 |
| 分组小计（有 `pipes`） | `raw`（原始返回） | ❌ 不走，由管道控制 |
| 合计额外行 | `raw`（原始返回） | ❌ 不走，由管道控制 |

> ℹ️ **`raw` 的含义**：`raw` 是聚合器的**原始返回结果**——number 聚合器返回 number，string 聚合器返回 string。因此在额外行 / 带 `pipes` 的分组小计中：
> - 返回 `string` 的聚合器：`raw` 即该字符串，额外行直接 `String()` 展示，带管道小计从字符串继续走管道。
> - 返回 `number` 的聚合器：显示原始数值（如 `183` 而非 `183.00`），不经过 precision，精度需由管道自行控制。

## 🎭 自定义分组处理器

内置分组逻辑（`groupByField`）按 `groupBy.field` 的字段值分组。若需要自定义分组规则（如按区间、复合键、自定义排序、对分组做二次加工），可在创建 SDK 实例时注入 `groupProcessor`，完全接管分组策略。

```typescript
import { createPrintSDK } from '@jcyao/print-sdk';
import type { GroupedData } from '@jcyao/print-sdk';

// 按金额区间分组
const rangeGroup = (data: any[]): GroupedData[] | null | undefined => {
  const groups: GroupedData[] = [];
  const buckets = [
    { key: '小额 (<100)', items: [] },
    { key: '中额 (100-1000)', items: [] },
    { key: '大额 (>1000)', items: [] },
  ];
  data.forEach((row) => {
    const amount = Number(row.amount) || 0;
    const bucket = amount < 100 ? buckets[0] : amount <= 1000 ? buckets[1] : buckets[2];
    bucket.items.push(row);
  });
  return buckets.filter((b) => b.items.length > 0);
};

const sdk = createPrintSDK({ groupProcessor: rangeGroup });
```

**`GroupProcessor` 类型：**

```typescript
type GroupProcessor = (
  data: any[],                   // 表格数据（渲染源）
  groupBy?: TableGroupConfig    // 分组配置（groupBy.field 等）
) => GroupedData[] | null | undefined; // null/undefined 则回退内置分组
```

- 返回 `GroupedData[]`：按自定义结果渲染；`GroupedData` 结构为 `{ key, label, items }`
- 返回 `null` / `undefined`：回退内置 `groupByField` 分组
- 执行抛错或返回不合法：自动回退内置分组，并打印 warning 日志

**优先级规则：**

```
实例级 createPrintSDK({ groupProcessor })  >  全局级 configureSDK({ groupProcessor })  >  内置 groupByField
```

> ℹ️ 全局级配置：`configureSDK({ groupProcessor })` 影响所有后续创建的实例。同一 SDK 实例中的表格分组渲染（组标题 / 组小计）复用同一次 `groupData()` 的计算结果。

## 🛡️ HTML 转义控制

SDK 默认对所有组件的取值输出（文本、表格单元格、页码等）进行 HTML 转义（防止 XSS 注入）。如需在打印内容中渲染富文本（如 `<b>`、`<span style>` 等 HTML 标签），可关闭转义。

### 优先级规则

```
实例级 createPrintSDK({ escapeHtml })  >  全局级 configureSDK({ escapeHtml })  >  默认值 true
```

### 方式一：实例级配置

通过 `createPrintSDK({ escapeHtml })` 设置，**仅影响当前实例**：

```typescript
const sdk = createPrintSDK({ escapeHtml: false });

// 该实例的打印内容中，HTML 标签会被浏览器渲染（而非转义显示）
await sdk.print({ template, data });
```

### 方式二：全局级配置

通过 `configureSDK()` 设置，**影响所有后续创建的实例**：

```typescript
import { configureSDK } from '@jcyao/print-sdk';

configureSDK({ escapeHtml: false });

// 之后创建的所有 SDK 实例均不转义
const sdk = createPrintSDK();
```

### 混合使用

全局关闭 + 实例开启（实例级覆盖全局级）：

```typescript
configureSDK({ escapeHtml: false });
const sdk = createPrintSDK({ escapeHtml: true }); // 该实例仍转义
```

### `configureSDK(config)`

全局配置归一化入口。后续新增的全局级别参数都会加到 `SDKGlobalConfig` 接口，无需新增函数。

```typescript
interface SDKGlobalConfig {
  escapeHtml?: boolean;               // 是否对输出内容进行 HTML 转义，默认 true
  aggregators?: AggregatorExecutor[]; // 全局自定义聚合器
}

function configureSDK(config: SDKGlobalConfig): void
```

> 💡 **`configureSDK` 与 `registerExecutor` 的区别**：
> - `configureSDK`：管理配置值类型的全局参数（boolean / string / number）
> - `registerExecutor`：注册管道处理器列表（Map<string, PipeExecutor>），性质不同，保持独立

```typescript
{
  type: 'chineseNumber',
  options: {
    mode: 'both',
    separator: ' 大写：',
    unit: ''
  }
}
// 输入 3.14 → 输出 3.14 大写：叁点壹肆
```

## 📊 表格高级功能

### 跨页分页

```typescript
{
  type: 'table',
  props: {
    columns: [...],
    repeatHeader: true  // 跨页重复表头
  }
}
```

### 表格合计

```typescript
{
  type: 'table',
  props: {
    columns: [
      {
        title: '金额',
        dataIndex: 'amount',
        summary: {
          type: 'sum',      // sum, avg, max, min, count
          precision: 2,
          prefix: '¥',
          // 通过管道格式化合计值
          pipe: {
            type: 'money',
            options: {
              mode: 'none',
              format: 'chineseUppercase',
            }
          }
        }
      }
    ],
    showSummary: true,
    summaryMode: 'total',   // total: 仅最后一页, page: 每页合计
    summaryLabel: '合计'
  }
}
```

> 支持 `rowNumberWidth`、`borderStyle`、`borderColor`、`borderWidth` 等高级属性

### 表格合计额外行

在合计行下方添加自定义额外行，常用于显示金额大写、备注说明等：

```typescript
{
  type: 'table',
  props: {
    columns: [
      {
        title: '金额',
        dataIndex: 'amount',
        summary: {
          type: 'sum',
          precision: 2
        }
      }
    ],
    showSummary: true,
    summaryMode: 'total',
    summaryLabel: '合计',
    // 额外行配置
    summaryExtraRows: [
      {
        label: '金额大写：',
        sourceColumn: 'amount',     // 绑定到 amount 列的合计值
        pipes: [                    // 通过管道格式化
          {
            type: 'money',
            options: {
              mode: 'none',
              format: 'chineseUppercase'  // 输出：壹佰贰拾叁元肆角伍分
            }
          }
        ]
      }
    ]
  }
}
```

### 表格行号列

```typescript
{
  type: 'table',
  props: {
    showRowNumber: true,      // 显示行号列
    rowNumberLabel: '序号',   // 自定义行号列标题（默认"序号"）
    rowNumberWidth: 15,       // 行号列宽度（mm）
    columns: [...]
  }
}
```

### 表格列宽自定义

```typescript
{
  type: 'table',
  props: {
    columns: [
      {
        title: '商品名称',
        dataIndex: 'name',
        width: 60    // 固定宽度（mm），不设置则均分剩余空间
      },
      {
        title: '数量',
        dataIndex: 'qty',
        width: 20
      },
      {
        title: '金额',
        dataIndex: 'amount'
        // 未设置 width → 均分剩余空间
      }
    ]
  }
}
```

#### 列宽计算规则

1. **全部未设置** → 均分（向后兼容）
2. **部分设置** → 固定列用指定宽度，未设置列均分剩余空间
3. **固定列总和超表格宽度** → 全部固定则按比例缩放，部分固定则固定列缩放 + 未固定列最小 1% 份额

### 表格边框自定义

```typescript
{
  type: 'table',
  props: {
    bordered: true,
    borderStyle: 'dashed',     // solid | dashed
    borderColor: '#1890ff',    // 自定义颜色
    borderWidth: 2,            // 线宽 1-5px
    columns: [...]
  }
}
```

### 表格密度预设

通过 `density` 字段快速切换表格紧凑程度：

```typescript
{
  type: 'table',
  props: {
    density: 'compact',  // 'normal' | 'compact'，默认 'normal'
    columns: [...]
  }
}
```

| 密度 | cellPadding | lineHeight | 适用场景 |
|------|-------------|------------|----------|
| `normal`（默认） | `4px 8px` | `1.5` | 常规报表，舒适阅读 |
| `compact` | `1px 4px` | `1.2` | 密集数据，节省纸张/空间 |

### 跨页重复表头

```typescript
{
  type: 'table',
  props: {
    showHeader: true,        // 是否显示表头
    repeatHeader: true,      // 跨页重复表头（与 showHeader 联动）
    columns: [...]
  }
}
```

`showHeader + repeatHeader` 组合逻辑：
- `showHeader=false` → 任何页都不渲染表头
- `showHeader=true + repeatHeader=false` → 仅首页渲染表头
- `showHeader=true + repeatHeader=true` → 每页重复渲染表头

### 合计行显示模式

`summaryDisplay` 字段替代旧的 `showSummary` 布尔值，支持更细粒度控制：

```typescript
{
  type: 'table',
  props: {
    summaryDisplay: 'both',       // 'both' | 'none' | 'extra-only'
    // showSummary: true,         // 旧字段，仍向后兼容，等同于 'both'
    summaryMode: 'total',         // total: 仅最后一页, page: 每页合计
    summaryLabel: '合计',
    summaryExtraRows: [...]       // 额外行（如大写金额）
  }
}
```

| 模式 | 行为 |
|------|------|
| `both`（默认） | 显示合计行 + 额外行 |
| `none` | 隐藏合计行和额外行 |
| `extra-only` | 仅显示额外行（如大写金额），隐藏普通合计 |

**合计管道配置示例：**

| 效果 | pipe 配置 |
|------|-----------|
| 中文数字大写 + 原值 | `{ type: 'chineseNumber', options: { mode: 'both', separator: ' 大写：', unit: '元' } }` |
| 中文金额大写 | `{ type: 'money', options: { mode: 'none', format: 'chineseUppercase' } }` |
| 金额大写 + 原值 | `{ type: 'money', options: { mode: 'none', format: 'chineseUppercase', uppercaseMode: 'both', separator: '  大写：' } }` |

> 注：`summaryExtraRows` 额外行的渲染时机遵循 `summaryMode`——`total`（默认）仅末页渲染，`page` 每页渲染。此前 `extra-only` 模式会无视 `summaryMode` 每页渲染额外行，现已修正。

### 表格分组

按指定字段将数据分组，组间插入组标题行 + 组小计行，常用于按品类/部门分类展示明细。

```typescript
{
  type: 'table',
  binding: { path: 'orders' },
  props: {
    columns: [
      {
        title: '商品',
        dataIndex: 'productName',
      },
      {
        title: '金额',
        dataIndex: 'amount',
        summary: { type: 'sum', precision: 2 },   // 小计项需引用配了 summary 的列
      },
    ],
    groupBy: {
      field: 'category',                 // 分组字段，必填，支持点号路径如 product.type
      showHeader: true,                  // 是否显示组标题行，默认 true
      emptyGroupLabel: '未分类',          // 空值分组的标题
      pipes: [],                         // 组标题值管道转换链
      headerStyle: {                     // 组标题行样式
        backgroundColor: '#f5f5f5',
        fontWeight: 'bold',
        fontSize: 12,
        textAlign: 'left',               // 'left' | 'center' | 'right'
      },
      showSummary: true,                 // 是否显示组小计行，默认 true
      summaryLabel: '{group}小计',        // 小计标签模板，支持 {group}/{value}/{count}
      summaryStyle: {                    // 组小计行样式
        backgroundColor: '#f5f5f5',
        fontWeight: 'bold',
        textAlign: 'left',
      },
      summaryItems: [                    // 小计数据项，未配置时仅显示标签不做数据汇总
        { label: '金额：', dataIndex: 'amount' },
        { label: '大写：', dataIndex: 'amount', pipes: [{ type: 'money', options: { mode: 'none', format: 'chineseUppercase' } }] },
      ],
    },
  },
}
```

**字段说明：**

| 字段 | 说明 |
|------|------|
| `field` | 分组字段（必填），支持点号路径 |
| `showHeader` | 是否显示组标题行，默认 `true` |
| `emptyGroupLabel` | 空值分组的标题，默认「未分类」 |
| `pipes` | 组标题值的管道转换链，空值分组自动跳过 |
| `headerStyle` | 组标题行样式（`backgroundColor`/`fontWeight`/`fontSize`/`textAlign`） |
| `showSummary` | 是否显示组小计行，默认 `true` |
| `summaryLabel` | 小计标签模板，默认 `{group}小计` |
| `summaryStyle` | 组小计行样式（同 headerStyle） |
| `summaryItems` | 小计数据项列表，每项通过 `dataIndex` 指定取数路径，`summary` 可选（未配置时回退该列的 `summary`）；**未配置时仅渲染标签行（不汇总数据）**，可用于签字/签收等用途 |

> 跨页时：整组优先保持在同一页，放不下整组跳到下一页；超过一页的组自动组内拆页并重复组标题行。

## 🔢 页码功能配置

页码功能通过页面配置实现，而非作为组件添加：

### 基础配置

```typescript
{
  pageConfig: {
    size: 'A4',
    orientation: 'portrait',
    marginMm: { top: 10, right: 10, bottom: 10, left: 10 },
    
    // 页码配置
    pageNumber: {
      enabled: true,
      position: 'bottom-center',  // 6种位置
      format: 'slash',            // 3种格式
      offsetX: 0,                 // 横向偏移 (mm)
      offsetY: 0,                 // 纵向偏移 (mm)
      prefix: '',                 // 前缀
      suffix: '',                 // 后缀
      style: {
        fontSize: 12,
        color: '#666',
        fontWeight: 'normal'
      }
    }
  },
  components: [...]
}
```

### 位置选项 (position)

- `top-left` - 左上角
- `top-center` - 上中
- `top-right` - 右上角
- `bottom-left` - 左下角
- `bottom-center` - 下中 (默认)
- `bottom-right` - 右下角

### 格式选项 (format)

1. **`simple`** - 简单格式
   ```
   显示：1  2  3
   ```

2. **`slash`** - 斜线格式 (默认)
   ```
   显示：1/3  2/3  3/3
   ```

3. **`text`** - 文字格式
   ```
   显示：第1页 共3页  第2页 共3页
   ```

### 完整示例

```typescript
const template = {
  pageConfig: {
    size: 'A4',
    orientation: 'portrait',
    marginMm: { top: 10, right: 10, bottom: 10, left: 10 },
    pageNumber: {
      enabled: true,
      position: 'bottom-right',
      format: 'text',
      offsetX: -5,              // 向左偏移 5mm
      offsetY: -3,              // 向上偏移 3mm
      prefix: '页码：',
      suffix: '',
      style: {
        fontSize: 10,
        color: '#999',
        fontWeight: 'bold'
      }
    }
  },
  components: [...]
};

await sdk.print({ template, data });
// 打印输出：右下角显示 "页码：第1页 共3页"
```

## 🔧 类型定义

完整的 TypeScript 类型定义：

```typescript
import type {
  PrintTemplate,
  ComponentNode,
  TableColumn,
  TableSummaryStyle,
  TableGroupConfig,
  GroupSummaryItem,
  PipeConfig
} from '@jcyao/print-sdk';
```

## 💻 使用示例

### 示例 1：基本打印

```typescript
import { createPrintSDK } from '@jcyao/print-sdk';

const sdk = createPrintSDK();

// 准备模板和数据
const template = {
  pageConfig: {
    size: 'A4',
    orientation: 'portrait',
    marginMm: { top: 10, right: 10, bottom: 10, left: 10 }
  },
  components: [
    {
      id: 'text-1',
      type: 'text',
      layout: { xMm: 20, yMm: 20, widthMm: 170, heightMm: 10 },
      binding: { path: 'orderNo' },
      props: { label: '订单号：' }
    }
  ]
};

const data = { orderNo: 'SR202401', customerName: '张三' };

// 直接打印
await sdk.printDirect(template, data);
```

### 示例 2：预览后打印

```typescript
import { createPrintSDK } from '@jcyao/print-sdk';

const sdk = createPrintSDK();

// 预览后打印
await sdk.printWithPreview(template, data);
```

### 示例 3：批量打印

```typescript
import { createPrintSDK } from '@jcyao/print-sdk';

const sdk = createPrintSDK();

const orders = [
  { orderNo: 'ORDER001', amount: 1000 },
  { orderNo: 'ORDER002', amount: 2000 },
  { orderNo: 'ORDER003', amount: 3000 },
];

await sdk.printMultiple(template, orders, {
  preview: true,
  onProgress: (progress) => {
    console.log(`打印进度: ${progress.completed}/${progress.total}`);
  }
});
```

## 📝 License

MIT © joke_yao

## 🔗 相关链接

- [GitHub 仓库](https://github.com/joker-yjc/printer)
- [在线演示](https://printer-pi-five.vercel.app) - 可视化模板设计器，拖拽生成模板 JSON
- [问题反馈](https://github.com/joker-yjc/printer/issues)
- [更新日志](https://github.com/joker-yjc/printer/blob/master/sdk/CHANGELOG.md)

## 🤝 贡献

欢迎贡献代码、报告问题或提出建议！

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 提交 Pull Request
