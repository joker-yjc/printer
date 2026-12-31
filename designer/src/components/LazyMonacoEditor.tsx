/**
 * 懒加载的 Monaco 编辑器。
 * 编辑器体积大且只在弹窗里用：拆成独立 chunk 按需加载，避免拖慢首屏。
 * 组件 chunk 加载期间显示提示，避免出现空白区域。
 */
import { Suspense, lazy, type ComponentProps } from 'react';
import { Spin } from 'antd';

const MonacoEditor = lazy(() => import('@monaco-editor/react'));

type MonacoEditorProps = ComponentProps<typeof import('@monaco-editor/react').default>;

const LazyMonacoEditor = (props: MonacoEditorProps) => (
  <Suspense
    fallback={
      <div
        style={{
          height: props.height ?? 400,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          alignItems: 'center',
          justifyContent: 'center',
          color: '#999',
          fontSize: 12,
        }}
      >
        <Spin />
        <span>正在加载编辑器组件，首次打开稍慢…</span>
      </div>
    }
  >
    <MonacoEditor {...props} />
  </Suspense>
);

export default LazyMonacoEditor;
