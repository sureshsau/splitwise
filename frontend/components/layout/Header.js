'use client';
// components/layout/Header.js
import { useState } from 'react';
import Link from 'next/link';
import { useDispatch, useSelector } from 'react-redux';
import { markAllRead } from '@/store/slices/notificationSlice';
import { Bell, Menu, Sun, Moon, Search } from 'lucide-react';
import { useTheme } from 'next-themes';
import { Avatar } from '@/components/ui/Avatar';
import { formatRelativeTime } from '@/lib/utils';
import api from '@/lib/api';

export function Header({ title, onMenuClick }) {
  const { theme, setTheme } = useTheme();
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const { list: notifications, unreadCount } = useSelector((s) => s.notifications);
  const [showNotifs, setShowNotifs] = useState(false);

  const handleMarkAllRead = () => {
    dispatch(markAllRead());
    setShowNotifs(false);
  };

  const handleMarkOneRead = async (id) => {
    await api.patch(`/notifications/${id}/read`);
  };

  return (
    <header className="h-16 border-b border-border bg-card/50 backdrop-blur-md flex items-center px-4 gap-4 sticky top-0 z-40">
      {/* Mobile menu */}
      <button
        onClick={onMenuClick}
        className="lg:hidden p-2 rounded-lg hover:bg-accent transition-colors"
      >
        <Menu className="w-5 h-5 text-muted-foreground" />
      </button>

      {/* Page title */}
      <h2 className="font-semibold text-foreground text-lg flex-1">{title}</h2>

      {/* Actions */}
      <div className="flex items-center gap-2">
        {/* Theme toggle */}
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="p-2 rounded-xl hover:bg-accent transition-colors"
        >
          {theme === 'dark'
            ? <Sun className="w-5 h-5 text-muted-foreground" />
            : <Moon className="w-5 h-5 text-muted-foreground" />
          }
        </button>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotifs(!showNotifs)}
            className="relative p-2 rounded-xl hover:bg-accent transition-colors"
          >
            <Bell className="w-5 h-5 text-muted-foreground" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifs && (
            <div className="absolute right-0 top-full mt-2 w-80 rounded-2xl border border-border bg-card shadow-xl z-50 overflow-hidden animate-fade-in">
              <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                <h3 className="font-semibold text-sm">Notifications</h3>
                {unreadCount > 0 && (
                  <button onClick={handleMarkAllRead}
                    className="text-xs text-primary hover:underline">
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-80 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground text-sm">
                    No notifications yet
                  </div>
                ) : (
                  notifications.slice(0, 10).map((n) => (
                    <div
                      key={n.id}
                      onClick={() => handleMarkOneRead(n.id)}
                      className={`flex gap-3 px-4 py-3 hover:bg-accent transition-colors cursor-pointer border-b border-border/50 last:border-0 ${!n.isRead ? 'bg-primary/5' : ''}`}
                    >
                      <div className="w-2 h-2 rounded-full bg-primary mt-2 flex-shrink-0 opacity-0"
                        style={{ opacity: n.isRead ? 0 : 1 }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{n.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5 truncate">{n.body}</p>
                        <p className="text-xs text-muted-foreground/60 mt-1">{formatRelativeTime(n.createdAt)}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
              <div className="px-4 py-3 border-t border-border">
                <Link href="/dashboard/notifications"
                  onClick={() => setShowNotifs(false)}
                  className="text-xs text-primary hover:underline block text-center">
                  View all notifications
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* User avatar */}
        <Link href="/dashboard/profile">
          <Avatar name={user?.name || ''} src={user?.avatarUrl} size="sm" />
        </Link>
      </div>
    </header>
  );
}
