import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const makeMockApis = () => ({
  schemaApi: {
    list: vi.fn(async (name?: string) => [{ id: 's1', name: name ?? 'default' }]),
    get: vi.fn(async (id: string) => ({ id })),
    create: vi.fn(async (schema: unknown) => schema),
    update: vi.fn(async (id: string, schema: unknown) => ({ id, ...(schema as object) })),
    delete: vi.fn(async () => undefined),
  },
  templateApi: {
    list: vi.fn(async () => []),
    get: vi.fn(async (id: string) => ({ id })),
    create: vi.fn(async (tpl: unknown) => tpl),
    update: vi.fn(async (id: string, tpl: unknown) => ({ id, ...(tpl as object) })),
    delete: vi.fn(async () => undefined),
  },
  mockDataApi: {
    list: vi.fn(async () => []),
    get: vi.fn(async (id: string) => ({ id })),
    create: vi.fn(async (data: unknown) => data),
    update: vi.fn(async (id: string, data: unknown) => ({ id, ...(data as object) })),
    delete: vi.fn(async () => undefined),
  },
});

describe('api 的 mock 模式', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('VITE_USE_MOCK', 'true');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.doUnmock('../src/services/mockApi');
    vi.resetModules();
  });

  it('USE_MOCK 时通过动态 import 调用 mock 实现并透传参数', async () => {
    const mockApis = makeMockApis();
    vi.doMock('../src/services/mockApi', () => mockApis);

    const { schemaApi, templateApi, mockDataApi } = await import('../src/services/api');

    const rows = await schemaApi.list('关键字');
    expect(rows).toEqual([{ id: 's1', name: '关键字' }]);
    expect(mockApis.schemaApi.list).toHaveBeenCalledWith('关键字');

    await templateApi.list({ name: '订单' });
    expect(mockApis.templateApi.list).toHaveBeenCalledWith({ name: '订单' });

    await mockDataApi.list({ schemaId: 's1' });
    expect(mockApis.mockDataApi.list).toHaveBeenCalledWith({ schemaId: 's1' });
  });

  it('mock 方法抛错时错误原样透传', async () => {
    const mockApis = makeMockApis();
    mockApis.templateApi.get.mockRejectedValueOnce(new Error('Template not found'));
    vi.doMock('../src/services/mockApi', () => mockApis);

    const { templateApi } = await import('../src/services/api');

    await expect(templateApi.get('nope')).rejects.toThrow('Template not found');
  });

  it('mock 模块加载失败后可以重试成功', async () => {
    const mockApis = makeMockApis();
    let firstCall = true;
    vi.doMock('../src/services/mockApi', () => {
      if (firstCall) {
        firstCall = false;
        throw new Error('chunk 404');
      }
      return mockApis;
    });

    const { schemaApi } = await import('../src/services/api');

    // 首次加载失败（vitest 会包装工厂抛出的错误，这里只断言"确实失败"）
    await expect(schemaApi.list()).rejects.toThrow();
    // 第二次调用应重新加载并成功
    await expect(schemaApi.list()).resolves.toEqual([{ id: 's1', name: 'default' }]);
  });
});
