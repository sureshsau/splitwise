'use client';
// app/(dashboard)/dashboard/notifications/page.js
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchNotifications, markAllRead, markOneRead } from '@/store/slices/notificationSlice';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { formatDate, formatRelativeTime } from '@/lib/utils';
import { Bell, Check, Trash2, Mail, Receipt, AlertTriangle, ArrowRightLeft, ShieldAlert } from 'lucide-react';
import { toast } from '@/components/ui/Toaster';

const getNotificationIcon = (type) => {
  switch (type) {
    case 'NEW_EXPENSE':
    case 'EXPENSE_UPDATED':
      return <Receipt className="w-5 h-5 text-blue-500" />;
    case 'SETTLEMENT_CREATED':
    case 'SETTLEMENT_APPROVED':
    case 'SETTLEMENT_COMMITTED':
      return <ArrowRightLeft className="w-5 h-5 text-emerald-500" />;
    case 'APPROVAL_REQUIRED':
    case 'STATEMENT_APPROVED':
      return <Check className="w-5 h-5 text-purple-500" />;
    case 'GROUP_INVITATION':
      return <Mail className="w-5 h-5 text-indigo-500" />;
    case 'DISPUTE_RAISED':
      return <ShieldAlert className="w-5 h-5 text-rose-500" />;
    case 'DISPUTE_RESOLVED':
      return <Check className="w-5 h-5 text-teal-500" />;
    default:
      return <Bell className="w-5 h-5 text-amber-500" />;
  }
};

export default function NotificationsPage() {
  const dispatch = useDispatch();
  const { list: notifications, unreadCount } = useSelector((s) => s.notifications);

  useEffect(() => {
    dispatch(fetchNotifications());
  }, [dispatch]);

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    try {
      await dispatch(markAllRead()).unwrap();
      toast.success('All notifications marked as read');
    } catch {
      toast.error('Failed to mark notifications as read');
    }
  };

  const handleMarkRead = async (id, isRead) => {
    if (isRead) return;
    try {
      await api.patch(`/notifications/${id}/read`);
      dispatch(markOneRead(id));
    } catch (err) {
      console.error('Failed to mark notification as read:', err);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm text-muted-foreground">
            Stay up to date with expenses, settlements, and approvals in your groups.
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
            Mark all read
          </Button>
        )}
      </div>

      <Card className="border border-border/80 shadow-lg bg-card/50 backdrop-blur-sm overflow-hidden rounded-2xl">
        <CardContent className="p-0 divide-y divide-border">
          {notifications.length === 0 ? (
            <div className="text-center py-20">
              <div className="w-16 h-16 bg-muted rounded-full flex items-center justify-center mx-auto text-muted-foreground mb-4">
                <Bell className="w-8 h-8" />
              </div>
              <h3 className="font-semibold text-lg">All caught up!</h3>
              <p className="text-muted-foreground text-sm mt-1">
                You have no notifications at the moment.
              </p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => handleMarkRead(n.id, n.isRead)}
                className={`flex gap-4 p-5 hover:bg-muted/30 cursor-pointer transition-colors relative ${
                  !n.isRead ? 'bg-primary/5 hover:bg-primary/10' : ''
                }`}
              >
                {/* Unread indicator dot */}
                {!n.isRead && (
                  <div className="absolute left-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-primary rounded-full" />
                )}

                <div className="w-10 h-10 rounded-xl bg-muted border border-border/60 flex items-center justify-center flex-shrink-0">
                  {getNotificationIcon(n.type)}
                </div>

                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-sm font-semibold truncate ${!n.isRead ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {n.title}
                    </p>
                    <span className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0">
                      {formatRelativeTime(n.createdAt)}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                    {n.body}
                  </p>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
