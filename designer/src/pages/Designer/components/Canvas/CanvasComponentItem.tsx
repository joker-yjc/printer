/**
 * 画布上的单个组件项。
 * 独立 memo 组件：拖拽时只有被拖组件的 props 会变，其余组件跳过重渲染。
 */
import { memo, useMemo } from 'react';
import { Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import type { ComponentNode, PageConfig, PageSection } from '../../../../types';
import ComponentPreview from './ComponentPreview';
import ResizeHandles from './ResizeHandles';
import styles from './index.module.css';
import { isComponentOutOfBounds } from './canvasBounds';

export interface CanvasItemActions {
  onMouseDown: (id: string, e: React.MouseEvent) => void;
  onClick: (id: string, e: React.MouseEvent) => void;
  onContextMenu: (id: string, e: React.MouseEvent) => void;
  onMenuOpenChange: (visible: boolean) => void;
  onResize: (
    id: string,
    layout: { xMm?: number; yMm?: number; widthMm?: number; heightMm?: number }
  ) => void;
  onResizeEnd: () => void;
  snapToGrid: (value: number) => number;
  copy: (id: string) => void;
  duplicate: (id: string) => void;
  bringToFront: (id: string) => void;
  bringForward: (id: string) => void;
  sendBackward: (id: string) => void;
  sendToBack: (id: string) => void;
  remove: (id: string) => void;
}

interface CanvasComponentItemProps {
  component: ComponentNode;
  section: PageSection;
  selected: boolean;
  dragging: boolean;
  menuOpen: boolean;
  showResizeHandles: boolean;
  pageConfig: PageConfig;
  pageWidth: number;
  pageHeight: number;
  zoomLevel: number;
  /** 必须引用稳定（父组件 useMemo），否则 memo 失效 */
  actions: CanvasItemActions;
}

const CanvasComponentItem = ({
  component,
  section,
  selected,
  dragging,
  menuOpen,
  showResizeHandles,
  pageConfig,
  pageWidth,
  pageHeight,
  zoomLevel,
  actions,
}: CanvasComponentItemProps) => {
  const menuItems: MenuProps['items'] = useMemo(() => {
    const id = component.id;
    const close = () => actions.onMenuOpenChange(false);
    return [
      {
        key: 'copy',
        label: '复制 (Ctrl+C)',
        onClick: () => {
          actions.copy(id);
          close();
        },
      },
      {
        key: 'duplicate',
        label: '克隆 (Ctrl+D)',
        onClick: () => {
          actions.duplicate(id);
          close();
        },
      },
      { type: 'divider' as const },
      {
        key: 'layer',
        label: '层级',
        children: [
          {
            key: 'bringToFront',
            label: '置顶',
            onClick: () => {
              actions.bringToFront(id);
              close();
            },
          },
          {
            key: 'bringForward',
            label: '上移一层',
            onClick: () => {
              actions.bringForward(id);
              close();
            },
          },
          {
            key: 'sendBackward',
            label: '下移一层',
            onClick: () => {
              actions.sendBackward(id);
              close();
            },
          },
          {
            key: 'sendToBack',
            label: '置底',
            onClick: () => {
              actions.sendToBack(id);
              close();
            },
          },
        ],
      },
      { type: 'divider' as const },
      {
        key: 'delete',
        label: '删除 (Delete)',
        danger: true,
        onClick: () => {
          actions.remove(id);
          close();
        },
      },
    ];
  }, [component.id, actions]);

  const outOfBounds = isComponentOutOfBounds(component, section, pageConfig);

  return (
    <Dropdown
      menu={{ items: menuItems }}
      trigger={['contextMenu']}
      open={menuOpen}
      onOpenChange={(visible) => {
        if (!visible) actions.onMenuOpenChange(false);
      }}
    >
      <div
        className={`${styles.component} ${selected ? styles.selected : ''} ${
          dragging ? styles.dragging : ''
        } ${outOfBounds ? styles['out-of-bounds'] : ''}`}
        style={{
          position: 'absolute',
          left: (component.layout.xMm || 0) * 3.78,
          top: (component.layout.yMm || 0) * 3.78,
          width: (component.layout.widthMm || 60) * 3.78,
          height: (component.layout.heightMm || 10) * 3.78,
          cursor: 'move',
        }}
        onMouseDown={(e) => actions.onMouseDown(component.id, e)}
        onClick={(e) => actions.onClick(component.id, e)}
        onContextMenu={(e) => actions.onContextMenu(component.id, e)}
      >
        <ComponentPreview component={component} />
        {showResizeHandles && (
          <ResizeHandles
            component={component}
            onResize={actions.onResize}
            onResizeEnd={actions.onResizeEnd}
            pageWidth={pageWidth}
            pageHeight={pageHeight}
            snapToGrid={actions.snapToGrid}
            zoomLevel={zoomLevel}
          />
        )}
      </div>
    </Dropdown>
  );
};

export default memo(CanvasComponentItem);
