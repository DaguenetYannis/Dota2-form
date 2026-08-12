'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';

export interface InspectionAnchor {
  left: number;
  right: number;
  top: number;
}

export interface InspectionPathApi<T> {
  closeFrom(level: number): void;
  inspect(
    level: number,
    item: T,
    anchor: InspectionAnchor,
    options?: { immediate?: boolean },
  ): void;
  triggerProps(level: number, item: T): {
    onFocus: (event: { currentTarget: Element }) => void;
    onKeyDown: (event: KeyboardEvent<Element>) => void;
    onMouseEnter: (event: MouseEvent<Element>) => void;
    onMouseLeave: () => void;
  };
}

export interface InspectionPathItem<T> {
  id: string;
  item: T;
  anchor: InspectionAnchor;
}

export function InspectionPath<T extends { id: string }>({
  children,
  items,
  onItemsChange,
  renderItem,
}: {
  children: (api: InspectionPathApi<T>) => ReactNode;
  items: InspectionPathItem<T>[];
  onItemsChange: (items: InspectionPathItem<T>[]) => void;
  renderItem: (item: T, level: number, api: InspectionPathApi<T>) => ReactNode;
}) {
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearOpenTimer = useCallback(() => {
    if (openTimer.current) {
      clearTimeout(openTimer.current);
      openTimer.current = null;
    }
  }, []);

  const clearCloseTimer = useCallback(() => {
    if (closeTimer.current) {
      clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  }, []);

  const closeFrom = useCallback(
    (level: number) => {
      clearOpenTimer();
      clearCloseTimer();
      onItemsChange(items.slice(0, level));
    },
    [clearCloseTimer, clearOpenTimer, items, onItemsChange],
  );

  const scheduleCloseFrom = useCallback(
    (level: number) => {
      clearCloseTimer();
      closeTimer.current = setTimeout(() => closeFrom(level), 180);
    },
    [clearCloseTimer, closeFrom],
  );

  const open = useCallback(
    (level: number, item: T, anchor: InspectionAnchor) => {
      clearCloseTimer();
      onItemsChange([
        ...items.slice(0, level),
        {
          id: `${level}-${item.id}`,
          item,
          anchor,
        },
      ]);
    },
    [clearCloseTimer, items, onItemsChange],
  );

  const inspect = useCallback(
    (
      level: number,
      item: T,
      anchor: InspectionAnchor,
      options?: { immediate?: boolean },
    ) => {
      clearOpenTimer();
      if (options?.immediate) {
        open(level, item, anchor);
        return;
      }
      openTimer.current = setTimeout(() => open(level, item, anchor), 260);
    },
    [clearOpenTimer, open],
  );

  const api: InspectionPathApi<T> = {
    closeFrom,
    inspect,
    triggerProps(level, item) {
      return {
        onFocus(event) {
          inspect(level, item, anchorFromElement(event.currentTarget), {
            immediate: true,
          });
        },
        onKeyDown(event) {
          if (event.key === 'Escape') {
            event.preventDefault();
            closeFrom(0);
          }
        },
        onMouseEnter(event) {
          inspect(level, item, anchorFromElement(event.currentTarget));
        },
        onMouseLeave() {
          scheduleCloseFrom(level);
        },
      };
    },
  };

  useEffect(() => {
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        closeFrom(0);
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      clearOpenTimer();
      clearCloseTimer();
    };
  }, [clearCloseTimer, clearOpenTimer, closeFrom]);

  return (
    <>
      {children(api)}
      {items.map((entry, index) => (
        <div
          key={entry.id}
          className="fixed z-50 w-[min(360px,calc(100vw-24px))] rounded-md border border-[var(--border)] bg-[var(--surface-elevated)] p-3 shadow-[0_18px_42px_rgb(0_0_0_/_0.35)]"
          role="dialog"
          style={{
            left: `max(12px, min(${entry.anchor.right + 12}px, calc(100vw - 372px)))`,
            top: `max(12px, min(${entry.anchor.top}px, calc(100vh - 420px)))`,
          }}
          onMouseEnter={clearCloseTimer}
          onMouseLeave={() => scheduleCloseFrom(index)}
        >
          {renderItem(entry.item, index, api)}
        </div>
      ))}
    </>
  );
}

export function anchorFromElement(element: Element): InspectionAnchor {
  const rect = element.getBoundingClientRect();
  return {
    left: rect.left,
    right: rect.right,
    top: rect.top,
  };
}
