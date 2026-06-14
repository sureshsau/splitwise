'use client';
// components/ui/Button.js
import { cn } from '@/lib/utils';
import { Loader2 } from 'lucide-react';

export function Button({
  children, variant = 'primary', size = 'md', isLoading = false,
  disabled, className, onClick, type = 'button', ...props
}) {
  const base = 'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-150 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100';

  const variants = {
    primary: 'gradient-brand text-white shadow-lg shadow-primary/25 hover:opacity-90',
    secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
    outline: 'border border-input bg-transparent hover:bg-accent hover:text-accent-foreground',
    ghost: 'hover:bg-accent hover:text-accent-foreground text-muted-foreground',
    danger: 'gradient-danger text-white shadow-lg shadow-red-500/25 hover:opacity-90',
    success: 'gradient-success text-white shadow-lg shadow-emerald-500/25 hover:opacity-90',
  };

  const sizes = {
    xs: 'px-3 py-1.5 text-xs',
    sm: 'px-4 py-2 text-sm',
    md: 'px-6 py-2.5 text-sm',
    lg: 'px-8 py-3 text-base',
    icon: 'p-2',
  };

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      onClick={onClick}
      className={cn(base, variants[variant], sizes[size], className)}
      {...props}
    >
      {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}
