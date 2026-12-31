import { describe, expect, it, vi, afterEach } from 'vitest';
import {
  createPrintSDK,
  PrintValidationError,
  type ComponentNode,
  type PrintTemplate,
} from '../src/index';

const basePage = {
  size: 'A4' as const,
  orientation: 'portrait' as const,
  marginMm: { top: 10, right: 10, bottom: 10, left: 10 },
};

const text = (id: string, yMm: number, heightMm: number, content: string): ComponentNode => ({
  id,
  type: 'text',
  layout: { mode: 'absolute', xMm: 0, yMm, widthMm: 100, heightMm },
  props: { text: content },
});

const tpl = (over: Partial<PrintTemplate>): PrintTemplate => ({
  id: 't1',
  name: 'test',
  version: '1',
  schemaId: 's1',
  layoutMode: 'absolute',
  page: { ...basePage },
  components: [],
  ...over,
});

const columns = [
  { dataIndex: 'name', title: '名称' },
  { dataIndex: 'amt', title: '金额', summary: { type: 'sum' as const } },
];

const table = (over: Partial<ComponentNode> = {}): ComponentNode => ({
  id: 'tb',
  type: 'table',
  layout: { mode: 'absolute', xMm: 0, yMm: 0, widthMm: 190, heightMm: 60 },
  binding: { path: 'items' },
  props: { columns },
  ...over,
});

const pageCount = (html: string) => (html.match(/data-page="/g) || []).length;
const pageTops = (html: string): number[][] =>
  html
    .split('data-page="')
    .slice(1)
    .map((page) =>
      [...page.matchAll(/top:\s*([\d.]+)px/g)].map((m) => +(Number(m[1]) / 3.78).toFixed(1))
    );

afterEach(() => {
  vi.restoreAllMocks();
});

describe('模板校验', () => {
  it('字号大到单行放不进内容区时抛 PrintValidationError，而不是死循环', async () => {
    const sdk = createPrintSDK();
    const template = tpl({ components: [table({ style: { fontSize: 400 } })] });
    await expect(
      sdk.generateHTML(template, { items: [{ name: 'a', amt: 1 }] })
    ).rejects.toBeInstanceOf(PrintValidationError);
  });

  it('页面高度非法时抛错', async () => {
    const sdk = createPrintSDK();
    const template = tpl({
      page: { ...basePage, size: 'CUSTOM', widthMm: 210, heightMm: -10 },
      components: [text('c1', 0, 8, 'x')],
    });
    await expect(sdk.generateHTML(template, {})).rejects.toBeInstanceOf(PrintValidationError);
  });

  it('页边距为负时抛错', async () => {
    const sdk = createPrintSDK();
    const template = tpl({
      page: { ...basePage, marginMm: { top: -5, right: 10, bottom: 10, left: 10 } },
      components: [text('c1', 0, 8, 'x')],
    });
    await expect(sdk.generateHTML(template, {})).rejects.toBeInstanceOf(PrintValidationError);
  });

  it('内容区高度为 0 时抛错', async () => {
    const sdk = createPrintSDK();
    const template = tpl({
      page: { ...basePage, marginMm: { top: 150, right: 10, bottom: 150, left: 10 } },
      components: [text('c1', 0, 8, 'x')],
    });
    await expect(sdk.generateHTML(template, {})).rejects.toBeInstanceOf(PrintValidationError);
  });
});

describe('表格分页有界性', () => {
  it('表尾预留挤掉数据行时仍能完成分页且不丢行（不进入死循环）', async () => {
    const sdk = createPrintSDK({ logLevel: 'silent' });
    const rows = [
      { name: 'a', amt: 1 },
      { name: 'b', amt: 2 },
      { name: 'c', amt: 3 },
    ];
    const template = tpl({
      page: {
        size: 'A5',
        orientation: 'landscape',
        marginMm: { top: 10, right: 10, bottom: 10, left: 10 },
      },
      components: [
        table({
          props: {
            columns,
            summaryMode: 'page',
            showSummary: true,
            summaryExtraRows: Array.from({ length: 14 }, (_, i) => ({
              items: [{ label: `额外行${i}` }],
            })),
          },
        }),
      ],
    });

    const html = await sdk.generateHTML(template, { items: rows });
    expect(pageCount(html)).toBeGreaterThan(0);
    for (const row of rows) {
      expect(html).toContain(`>${row.name}</td>`);
    }
  });

  it('大表（3000 行）不会误触分页轮次上限', async () => {
    const sdk = createPrintSDK({ logLevel: 'silent' });
    const rows = Array.from({ length: 3000 }, (_, i) => ({ name: `n${i}`, amt: i }));
    const html = await sdk.generateHTML(tpl({ components: [table()] }), { items: rows });
    const rendered = new Set([...html.matchAll(/>(n\d+)</g)].map((m) => m[1]));
    expect(rendered.size).toBe(3000);
  });

  it('分组大表（3000 行）不会误触分页轮次上限', async () => {
    const sdk = createPrintSDK({ logLevel: 'silent' });
    const rows = Array.from({ length: 3000 }, (_, i) => ({
      cat: `C${i % 5}`,
      name: `n${i}`,
      amt: i,
    }));
    const comp = table({
      props: { columns, groupBy: { field: 'cat', showHeader: true, showSummary: true } },
    });
    const html = await sdk.generateHTML(tpl({ components: [comp] }), { items: rows });
    const rendered = new Set([...html.matchAll(/>(n\d+)</g)].map((m) => m[1]));
    expect(rendered.size).toBe(3000);
  });

  it('普通多页表格不丢行（回归）', async () => {
    const sdk = createPrintSDK({ logLevel: 'silent' });
    const rows = Array.from({ length: 100 }, (_, i) => ({ name: `n${i}`, amt: i }));
    const html = await sdk.generateHTML(tpl({ components: [table()] }), { items: rows });
    const rendered = new Set([...html.matchAll(/>(n\d+)</g)].map((m) => m[1]));
    expect(rendered.size).toBe(100);
    expect(pageCount(html)).toBeGreaterThan(1);
  });
});

describe('连续纸', () => {
  it('渲染页头与页脚', async () => {
    const sdk = createPrintSDK({ logLevel: 'silent' });
    const template = tpl({
      page: {
        size: 'CONTINUOUS',
        widthMm: 80,
        minHeightMm: 100,
        orientation: 'portrait',
        marginMm: { top: 5, right: 5, bottom: 5, left: 5 },
        headerEnabled: true,
        headerHeight: 20,
        footerEnabled: true,
        footerHeight: 20,
      },
      components: [text('c1', 0, 8, 'BODY_MARK')],
      headerComponents: [text('h1', 0, 8, 'HEADER_MARK')],
      footerComponents: [text('f1', 0, 8, 'FOOTER_MARK')],
    });
    const html = await sdk.generateHTML(template, {});
    expect(html).toContain('BODY_MARK');
    expect(html).toContain('HEADER_MARK');
    expect(html).toContain('FOOTER_MARK');
  });

  it('批量打印不输出非法的 @page size', async () => {
    const sdk = createPrintSDK({ logLevel: 'silent' });
    const template = tpl({
      page: {
        size: 'CONTINUOUS',
        widthMm: 80,
        minHeightMm: 100,
        orientation: 'portrait',
        marginMm: { top: 5, right: 5, bottom: 5, left: 5 },
      },
      components: [text('c1', 0, 8, 'BODY_MARK')],
    });
    const html = await sdk.generateHTMLMultiple(template, [{ a: 1 }, { a: 2 }]);
    expect(html).not.toContain('Infinity');
    expect(html).toMatch(/@page\s*\{[^}]*margin:\s*0/);
  });
});

describe('换页与设计间距', () => {
  it('换页后的首个组件忽略设计 gap，落在内容区顶部', async () => {
    const sdk = createPrintSDK({ logLevel: 'silent' });
    const template = tpl({
      page: {
        size: 'A4',
        orientation: 'portrait',
        marginMm: { top: 0, right: 0, bottom: 0, left: 0 },
      },
      components: [text('a', 0, 10, 'AAA'), text('b', 320, 10, 'BBB')],
    });
    const html = await sdk.generateHTML(template, {});
    const tops = pageTops(html);
    expect(tops.length).toBe(2);
    expect(tops[1][0]).toBe(0);
  });

  it('页面第一个组件保留"距页顶"的设计偏移', async () => {
    const sdk = createPrintSDK({ logLevel: 'silent' });
    const template = tpl({
      page: {
        size: 'A4',
        orientation: 'portrait',
        marginMm: { top: 0, right: 0, bottom: 0, left: 0 },
      },
      components: [text('a', 50, 10, 'AAA')],
    });
    const html = await sdk.generateHTML(template, {});
    expect(pageTops(html)[0][0]).toBe(50);
  });

  it('同页内后续组件仍按设计 gap 排布', async () => {
    const sdk = createPrintSDK({ logLevel: 'silent' });
    const template = tpl({
      page: {
        size: 'A4',
        orientation: 'portrait',
        marginMm: { top: 0, right: 0, bottom: 0, left: 0 },
      },
      components: [text('a', 0, 10, 'AAA'), text('b', 30, 10, 'BBB')],
    });
    const html = await sdk.generateHTML(template, {});
    const tops = pageTops(html);
    expect(tops.length).toBe(1);
    expect(tops[0]).toEqual([0, 30]);
  });
});

describe('日志分级', () => {
  it('默认等级不输出 console.log', async () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const sdk = createPrintSDK();
    const rows = Array.from({ length: 60 }, (_, i) => ({ name: `n${i}`, amt: i }));
    await sdk.generateHTML(tpl({ components: [table()] }), { items: rows });
    expect(spy).not.toHaveBeenCalled();
  });

  it('logLevel=debug 时输出调试日志', async () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const sdk = createPrintSDK({ logLevel: 'debug' });
    await sdk.generateHTML(tpl({ components: [text('c1', 0, 8, 'x')] }), {});
    expect(spy).toHaveBeenCalled();
  });

  it('logLevel=silent 时不输出 warn', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const sdk = createPrintSDK({ logLevel: 'silent' });
    const template = tpl({
      page: { ...basePage },
      components: [{ ...table(), props: { columns } }],
    });
    // 未知管道会触发 warn
    (template.components[0].props as any).columns = [
      { dataIndex: 'name', title: '名称', pipes: [{ type: 'not-exist' }] },
    ];
    await sdk.generateHTML(template, { items: [{ name: 'a', amt: 1 }] });
    expect(warnSpy).not.toHaveBeenCalled();
  });
});
