'use client';

import { useId, useState, type ReactNode } from 'react';

interface CollapsiblePanelProps {
  title: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
  defaultCollapsed?: boolean;
  className?: string;
  variant?: 'panel' | 'group';
  headingLevel?: 2 | 3;
}

export function CollapsiblePanel({
  title,
  description,
  children,
  actions,
  defaultCollapsed = false,
  className = '',
  variant = 'panel',
  headingLevel = 2,
}: CollapsiblePanelProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const bodyId = useId();
  const Heading = `h${headingLevel}` as const;
  const isPanel = variant === 'panel';

  return (
    <section
      className={`${isPanel ? 'rounded-lg border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-panel)]' : 'grid gap-4 border-t border-[var(--border)] pt-4'} ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Heading
            className={
              isPanel
                ? 'text-xl font-semibold text-[var(--text-primary)]'
                : 'text-sm font-semibold uppercase tracking-[0.14em] text-[var(--accent-hover)]'
            }
          >
            {title}
          </Heading>
          {description ? (
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {description}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <button
            aria-controls={bodyId}
            aria-expanded={!collapsed}
            className="min-h-9 rounded border border-[var(--border)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)]"
            type="button"
            onClick={() => setCollapsed((current) => !current)}
          >
            {collapsed ? 'Expand' : 'Collapse'}
          </button>
        </div>
      </div>
      <div
        className={isPanel ? 'mt-4 grid gap-4' : 'grid gap-5'}
        id={bodyId}
        style={{ display: collapsed ? 'none' : undefined }}
      >
        {children}
      </div>
    </section>
  );
}
