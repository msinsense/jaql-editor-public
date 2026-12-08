import { Fragment, type ReactNode } from 'react';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
  useDefaultLayout,
} from '@/shared/ui/resizable';

export interface WorkspaceColumn {
  id: string;
  defaultSize: string;
  minSize: number;
  content: ReactNode;
}

interface WorkspaceColumnsProps {
  layoutId: string;
  columns: WorkspaceColumn[];
}

export const WIDE_SCREEN = '(min-width: 48rem)';

export function WorkspaceColumns({ layoutId, columns }: WorkspaceColumnsProps) {
  const wide = useMediaQuery(WIDE_SCREEN);
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({
    id: `jaql-editor:${layoutId}`,
    storage: localStorage,
  });

  if (!wide) {
    return (
      <div className="flex flex-col gap-4">
        {columns.map((column) => (
          <Fragment key={column.id}>{column.content}</Fragment>
        ))}
      </div>
    );
  }

  return (
    <ResizablePanelGroup
      id={layoutId}
      defaultLayout={defaultLayout}
      onLayoutChanged={onLayoutChanged}
      className="min-h-0 flex-1"
    >
      {columns.map((column, index) => (
        <Fragment key={column.id}>
          {index > 0 && <ResizableHandle withHandle aria-label={`Resize ${column.id}`} />}
          <ResizablePanel
            id={column.id}
            defaultSize={column.defaultSize}
            minSize={column.minSize}
            className="flex h-full flex-col"
          >
            {column.content}
          </ResizablePanel>
        </Fragment>
      ))}
    </ResizablePanelGroup>
  );
}
