'use client';
// components/layout/Sidebar.js
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import { logoutUser } from '@/store/slices/authSlice';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/ui/Avatar';
import {
  LayoutDashboard, Users, Bell, Settings, LogOut,
  TrendingUp, Plus, ChevronRight, Wallet,
} from 'lucide-react';

const navItems = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Groups', href: '/dashboard/groups', icon: Users },
  { label: 'Notifications', href: '/dashboard/notifications', icon: Bell },
  { label: 'Reports', href: '/dashboard/reports', icon: TrendingUp },
];

export function Sidebar({ onClose }) {
  const pathname = usePathname();
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const { list: groups } = useSelector((s) => s.groups);
  const { unreadCount } = useSelector((s) => s.notifications);

  const handleLogout = () => dispatch(logoutUser());

  return (
    <aside className="h-full flex flex-col bg-card border-r border-border w-64">
      {/* Logo */}
      <div className="p-5 border-b border-border">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl gradient-brand flex items-center justify-center shadow-lg shadow-primary/30">
            <Wallet className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-bold text-foreground text-lg leading-none">SplitWise</h1>
            <p className="text-xs text-muted-foreground mt-0.5">Expense Manager</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map(({ label, href, icon: Icon }) => {
          const isActive = pathname === href || (href !== '/dashboard' && pathname.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              onClick={onClose}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150',
                isActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              <Icon className="w-4 h-4 flex-shrink-0" />
              <span className="flex-1">{label}</span>
              {label === 'Notifications' && unreadCount > 0 && (
                <span className="bg-primary text-primary-foreground text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
          );
        })}

        {/* My Groups */}
        <div className="pt-4">
          <div className="flex items-center justify-between px-3 mb-2">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">My Groups</p>
            <Link href="/dashboard/groups/new" onClick={onClose}
              className="text-primary hover:text-primary/80 transition-colors">
              <Plus className="w-4 h-4" />
            </Link>
          </div>

          {groups.slice(0, 6).map((group) => {
            const href = `/dashboard/groups/${group.id}`;
            const isActive = pathname.startsWith(href);
            return (
              <Link
                key={group.id}
                href={href}
                onClick={onClose}
                className={cn(
                  'flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-all duration-150',
                  isActive
                    ? 'bg-primary/10 text-primary font-medium'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                <div className="w-7 h-7 rounded-lg gradient-brand flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                  {group.name[0].toUpperCase()}
                </div>
                <span className="flex-1 truncate">{group.name}</span>
                <ChevronRight className="w-3 h-3 opacity-50" />
              </Link>
            );
          })}

          {groups.length === 0 && (
            <div className="px-3 py-4 text-center">
              <p className="text-xs text-muted-foreground">No groups yet</p>
              <Link href="/dashboard/groups/new" onClick={onClose}
                className="text-xs text-primary hover:underline mt-1 block">
                Create your first group
              </Link>
            </div>
          )}
        </div>
      </nav>

      {/* User Profile Footer */}
      <div className="p-3 border-t border-border">
        <div className="flex items-center gap-3 px-2 py-2 rounded-xl hover:bg-accent transition-colors group">
          <Avatar name={user?.name || ''} src={user?.avatarUrl} size="sm" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-foreground truncate">{user?.name}</p>
            <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            title="Logout"
            className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-red-500 transition-all p-1 rounded"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
