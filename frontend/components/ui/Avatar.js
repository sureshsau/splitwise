'use client';
// components/ui/Avatar.js
import { cn, getInitials, getAvatarColor } from '@/lib/utils';

export function Avatar({ name = '', src, size = 'md', className }) {
  const sizes = { xs: 'w-6 h-6 text-xs', sm: 'w-8 h-8 text-xs', md: 'w-10 h-10 text-sm', lg: 'w-12 h-12 text-base', xl: 'w-16 h-16 text-lg' };
  const gradient = getAvatarColor(name);

  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={cn('rounded-full object-cover ring-2 ring-background', sizes[size], className)}
      />
    );
  }

  return (
    <div className={cn(
      'rounded-full flex items-center justify-center font-bold text-white bg-gradient-to-br ring-2 ring-background',
      gradient, sizes[size], className
    )}>
      {getInitials(name)}
    </div>
  );
}

export function AvatarGroup({ users = [], max = 4, size = 'sm' }) {
  const visible = users.slice(0, max);
  const remaining = users.length - max;

  return (
    <div className="flex -space-x-2">
      {visible.map((u) => (
        <Avatar key={u.id} name={u.name} src={u.avatarUrl} size={size} />
      ))}
      {remaining > 0 && (
        <div className={cn(
          'rounded-full bg-muted border-2 border-background flex items-center justify-center text-xs font-semibold text-muted-foreground',
          { 'w-8 h-8': size === 'sm', 'w-10 h-10': size === 'md' }
        )}>
          +{remaining}
        </div>
      )}
    </div>
  );
}
