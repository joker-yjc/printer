import { describe, expect, it } from 'vitest';
import { mockStore } from '../src/services/mockStore';
import type { PrintTemplate, SchemaDictionary } from '../src/types';

const newTemplate = (name: string): Omit<PrintTemplate, 'id'> => ({
  name,
  version: '1.0.0',
  schemaId: 'schema-demo-sales',
  layoutMode: 'absolute',
  page: {
    size: 'A4',
    orientation: 'portrait',
    marginMm: { top: 5, right: 5, bottom: 5, left: 5 },
  },
  components: [],
});

describe('mockStore 列表引用', () => {
  it('list 返回副本，不暴露内部数组', () => {
    const before = mockStore.listTemplates();
    mockStore.createTemplate(newTemplate('测试模板'));
    const after = mockStore.listTemplates();

    expect(Object.is(before, after)).toBe(false);
    expect(after.length).toBe(before.length + 1);
    // 旧副本不受后续写入影响
    expect(before.some((t) => t.name === '测试模板')).toBe(false);
  });

  it('三个列表接口都返回副本', () => {
    expect(Object.is(mockStore.listSchemas(), mockStore.listSchemas())).toBe(false);
    expect(Object.is(mockStore.listTemplates(), mockStore.listTemplates())).toBe(false);
    expect(Object.is(mockStore.listMockData(), mockStore.listMockData())).toBe(false);
  });

  it('带筛选条件时结果同样不受内部写入影响', () => {
    const filtered = mockStore.listTemplates({ name: '测试模板' });
    mockStore.createTemplate(newTemplate('测试模板2'));
    expect(filtered.some((t) => t.name === '测试模板2')).toBe(false);
  });
});

describe('mockStore 更新语义', () => {
  it('update 合并而非整体替换，未提交字段保留', () => {
    const schema = mockStore.listSchemas()[0];
    expect(schema.rootType).toBeDefined();

    mockStore.updateSchema(schema.id, {
      name: schema.name,
      version: schema.version,
      description: schema.description,
      root: schema.root,
    } as SchemaDictionary);

    const after = mockStore.getSchema(schema.id)!;
    expect(after.rootType).toBe(schema.rootType);
  });

  it('update 仍会覆盖提交的字段', () => {
    const schema = mockStore.listSchemas()[0];
    mockStore.updateSchema(schema.id, { ...schema, name: '改名测试' });
    expect(mockStore.getSchema(schema.id)!.name).toBe('改名测试');
  });

  it('更新不存在的 id 仍然抛错', () => {
    expect(() => mockStore.updateSchema('not-exist', {} as SchemaDictionary)).toThrow();
  });
});
