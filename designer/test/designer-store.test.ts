import { beforeEach, describe, expect, it } from 'vitest';
import { useDesignerStore } from '../src/store/designer';

const S = () => useDesignerStore.getState();

const layout = (xMm: number, yMm: number) => ({
  mode: 'absolute' as const,
  xMm,
  yMm,
  widthMm: 50,
  heightMm: 8,
});

const comp = (id: string, xMm = 10, yMm = 10) => ({
  id,
  type: 'text' as const,
  layout: layout(xMm, yMm),
  props: { text: id },
});

beforeEach(() => {
  S().clearCanvas();
  useDesignerStore.setState({
    pageConfig: {
      size: 'A4',
      orientation: 'portrait',
      marginMm: { top: 10, right: 10, bottom: 10, left: 10 },
    },
  });
});

describe('拖拽与撤销历史', () => {
  it('拖拽期间不写历史，松手 commitHistory 后撤销能回到拖拽前', () => {
    S().addComponent(comp('c1'));
    const historyAfterAdd = S().history.length;

    for (let i = 1; i <= 25; i++) {
      S().updateComponent('c1', { layout: layout(10 + i, 10 + i) }, { recordHistory: false });
    }
    expect(S().history.length).toBe(historyAfterAdd);

    S().commitHistory();
    expect(S().history.length).toBe(historyAfterAdd + 1);

    S().undo();
    const after = S().components[0];
    expect([after.layout.xMm, after.layout.yMm]).toEqual([10, 10]);
  });

  it('多选拖拽用 updateComponents 批量更新，撤销后两者回到同一帧', () => {
    S().addComponent(comp('a'));
    S().addComponent(comp('b', 10, 30));
    S().selectMultiple(['a', 'b']);

    for (let i = 1; i <= 5; i++) {
      S().updateComponents(
        {
          a: { layout: layout(10 + i, 10) },
          b: { layout: layout(10 + i, 30) },
        },
        { recordHistory: false }
      );
    }
    S().commitHistory();
    S().undo();

    expect(S().components[0].layout.xMm).toBe(10);
    expect(S().components[1].layout.xMm).toBe(10);
  });

  it('多次拖拽后仍能撤销回初始位置（历史不再被拖拽帧挤爆）', () => {
    S().addComponent(comp('c1'));
    for (let drag = 1; drag <= 3; drag++) {
      for (let i = 1; i <= 25; i++) {
        S().updateComponent('c1', { layout: layout(10 + i, 10) }, { recordHistory: false });
      }
      S().commitHistory();
    }

    S().undo();
    S().undo();
    S().undo();
    const after = S().components[0];
    expect([after.layout.xMm, after.layout.yMm]).toEqual([10, 10]);
  });

  it('离散编辑仍然逐次写入历史', () => {
    S().addComponent(comp('c1'));
    const before = S().history.length;
    S().updateComponent('c1', { layout: layout(20, 10) });
    expect(S().history.length).toBe(before + 1);
  });
});

describe('页面配置可撤销', () => {
  it('页边距与页码配置写入历史并可撤销', () => {
    S().setPageConfig({ marginMm: { top: 30, right: 30, bottom: 30, left: 30 } });
    S().updatePageNumberConfig({ enabled: true, position: 'bottom-center' });
    expect(S().canUndo()).toBe(true);

    S().undo();
    expect(S().pageConfig.pageNumber).toBeUndefined();
    expect(S().pageConfig.marginMm.top).toBe(30);

    S().undo();
    expect(S().pageConfig.marginMm.top).toBe(10);
  });

  it('拖拽页码期间不写历史，commit 后可撤销', () => {
    S().updatePageNumberConfig({ enabled: true, position: 'custom', customX: 10, customY: 10 });
    const historyLength = S().history.length;

    for (let i = 1; i <= 20; i++) {
      S().updatePageNumberConfig({ customX: 10 + i, customY: 10 + i }, { recordHistory: false });
    }
    expect(S().history.length).toBe(historyLength);

    S().commitHistory();
    S().undo();
    expect(S().pageConfig.pageNumber?.customX).toBe(10);
  });

  it('页头/页脚开关可撤销', () => {
    S().setHeaderEnabled(true);
    expect(S().pageConfig.headerEnabled).toBe(true);
    S().undo();
    expect(S().pageConfig.headerEnabled).toBeFalsy();
  });
});

describe('撤销后的选区', () => {
  it('撤销后选区不残留已不存在的组件 id', () => {
    S().addComponent(comp('a'));
    S().addComponent(comp('b'));
    S().selectMultiple(['a', 'b']);

    S().undo();

    expect(S().components.map((c) => c.id)).toEqual(['a']);
    expect(S().selectedComponentIds).toEqual(['a']);
    expect(S().selectedComponentId).toBeNull();
  });

  it('重做恢复组件后，选区不会把已被清理的 id 加回来', () => {
    S().addComponent(comp('a'));
    S().addComponent(comp('b'));
    S().selectMultiple(['a', 'b']);
    S().undo();
    S().redo();

    expect(S().components.map((c) => c.id)).toEqual(['a', 'b']);
    expect(S().selectedComponentIds).toEqual(['a']);
  });
});
