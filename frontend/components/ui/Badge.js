'use client';
// components/ui/Badge.js
import { cn } from '@/lib/utils';

const variants = {
  success: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  danger: 'bg-red-500/10 text-red-500 border-red-500/20',
  warning: 'bg-amber-500/10 text-amber-600 border-amber-500/20',
  info: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  neutral: 'bg-muted text-muted-foreground border-border',
  primary: 'bg-primary/10 text-primary border-primary/20',
};

export function Badge({ children, variant = 'neutral', className }) {
  return (
    <span className={cn(
      'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border',
      variants[variant], className
    )}>
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  const map = {
    ACTIVE: { label: 'Active', variant: 'success' },
    DRAFT: { label: 'Draft', variant: 'neutral' },
    DISPUTED: { label: 'Disputed', variant: 'danger' },
    SETTLED: { label: 'Settled', variant: 'info' },
    PENDING: { label: 'Pending', variant: 'warning' },
    COMMITTED: { label: 'Committed', variant: 'success' },
    FULLY_APPROVED: { label: 'Approved', variant: 'success' },
    PARTIALLY_APPROVED: { label: 'Partial', variant: 'warning' },
    REJECTED: { label: 'Rejected', variant: 'danger' },
    OPEN: { label: 'Open', variant: 'danger' },
    UNDER_REVIEW: { label: 'Under Review', variant: 'warning' },
    RESOLVED: { label: 'Resolved', variant: 'success' },
    IMPORTED: { label: 'Imported', variant: 'success' },
    PROCESSING: { label: 'Processing', variant: 'info' },
    REVIEW: { label: 'Needs Review', variant: 'warning' },
    FAILED: { label: 'Failed', variant: 'danger' },
    VALID: { label: 'Valid', variant: 'success' },
    ERROR: { label: 'Error', variant: 'danger' },
    WARNING: { label: 'Warning', variant: 'warning' },
    DUPLICATE: { label: 'Duplicate', variant: 'danger' },
    SKIPPED: { label: 'Skipped', variant: 'neutral' },
  };

  const config = map[status] || { label: status, variant: 'neutral' };
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
