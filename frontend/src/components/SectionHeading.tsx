import clsx from 'clsx';
import type { ReactNode } from 'react';

export interface SectionHeadingProps {
  title: string;
  hint?: string;
  action?: ReactNode;
  className?: string;
}

export function SectionHeading({ title, hint, action, className }: SectionHeadingProps) {
  return (
    <div className={clsx('flex items-end justify-between gap-4', className)}>
      <div>
        <h2 className="section-title">{title}</h2>
        {hint && <p className="mt-1 text-xs text-frost-100/50">{hint}</p>}
      </div>
      {action}
    </div>
  );
}
