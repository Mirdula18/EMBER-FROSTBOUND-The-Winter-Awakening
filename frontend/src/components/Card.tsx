import clsx from 'clsx';
import type { ReactNode } from 'react';

export interface CardProps {
  children: ReactNode;
  className?: string;
}

export function Card({ children, className }: CardProps) {
  return (
    <section className={clsx('panel p-6', className)}>
      <div className="relative z-10 h-full">{children}</div>
    </section>
  );
}
