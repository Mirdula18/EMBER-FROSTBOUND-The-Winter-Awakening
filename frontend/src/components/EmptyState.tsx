import clsx from 'clsx';
import type { ReactNode } from 'react';

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx('flex flex-col items-center px-6 py-12 text-center', className)}>
      {icon && <div className="mb-4 text-4xl text-aurora-300">{icon}</div>}
      <p className="font-display text-lg font-semibold text-snow">{title}</p>
      {description && <p className="mt-2 max-w-sm text-sm text-frost-100/60">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
