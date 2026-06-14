'use client';
// components/ui/Card.js
import { cn } from '@/lib/utils';

export function Card({ children, className, hover = false, ...props }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-border bg-card text-card-foreground shadow-sm',
        hover && 'card-hover cursor-pointer',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ children, className }) {
  return (
    <div className={cn('flex flex-col space-y-1 p-6 pb-4', className)}>
      {children}
    </div>
  );
}

export function CardTitle({ children, className }) {
  return (
    <h3 className={cn('text-lg font-semibold text-foreground', className)}>
      {children}
    </h3>
  );
}

export function CardDescription({ children, className }) {
  return (
    <p className={cn('text-sm text-muted-foreground', className)}>
      {children}
    </p>
  );
}

export function CardContent({ children, className }) {
  return (
    <div className={cn('p-6 pt-0', className)}>
      {children}
    </div>
  );
}

export function CardFooter({ children, className }) {
  return (
    <div className={cn('flex items-center p-6 pt-0', className)}>
      {children}
    </div>
  );
}

export function StatCard({ label, value, icon, trend, color = 'primary', className }) {
  const colors = {
    primary: 'from-primary/20 to-primary/5 border-primary/20',
    success: 'from-emerald-500/20 to-emerald-500/5 border-emerald-500/20',
    danger: 'from-red-500/20 to-red-500/5 border-red-500/20',
    warning: 'from-amber-500/20 to-amber-500/5 border-amber-500/20',
    info: 'from-blue-500/20 to-blue-500/5 border-blue-500/20',
  };

  const iconColors = {
    primary: 'bg-primary/10 text-primary',
    success: 'bg-emerald-500/10 text-emerald-500',
    danger: 'bg-red-500/10 text-red-500',
    warning: 'bg-amber-500/10 text-amber-500',
    info: 'bg-blue-500/10 text-blue-500',
  };

  return (
    <div className={cn(
      'rounded-2xl border bg-gradient-to-br p-5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md',
      colors[color], className
    )}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        {icon && (
          <div className={cn('w-9 h-9 rounded-xl flex items-center justify-center', iconColors[color])}>
            {icon}
          </div>
        )}
      </div>
      <div className="text-2xl font-bold text-foreground">{value}</div>
      {trend && <p className="text-xs text-muted-foreground mt-1">{trend}</p>}
    </div>
  );
}
