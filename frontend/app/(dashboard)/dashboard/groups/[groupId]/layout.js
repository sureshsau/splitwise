'use client';
// app/(dashboard)/dashboard/groups/[groupId]/layout.js
import { useEffect } from 'react';
import { useDispatch } from 'react-redux';
import { useParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import { fetchGroupById } from '@/store/slices/groupSlice';
import { useSelector } from 'react-redux';
import { cn } from '@/lib/utils';
import { Avatar, AvatarGroup } from '@/components/ui/Avatar';
import { Badge } from '@/components/ui/Badge';
import { joinGroup, leaveGroup, getSocket } from '@/lib/socket';
import { addMessage, setTypingUsers } from '@/store/slices/chatSlice';
import { addNotification } from '@/store/slices/notificationSlice';
import {
  LayoutGrid, Receipt, ArrowLeftRight, Upload, MessageCircle,
  Users, BarChart2, Shield, ChevronLeft, FileSpreadsheet,
} from 'lucide-react';

const tabs = [
  { label: 'Overview', href: '', icon: LayoutGrid },
  { label: 'Expenses', href: '/expenses', icon: Receipt },
  { label: 'Statements', href: '/statements', icon: FileSpreadsheet },
  { label: 'Settlements', href: '/settlements', icon: ArrowLeftRight },
  { label: 'Import CSV', href: '/import', icon: Upload },
  { label: 'Chat', href: '/chat', icon: MessageCircle },
  { label: 'Members', href: '/members', icon: Users },
  { label: 'Reports', href: '/reports', icon: BarChart2 },
  { label: 'Audit', href: '/audit', icon: Shield },
];

export default function GroupLayout({ children }) {
  const { groupId } = useParams();
  const pathname = usePathname();
  const dispatch = useDispatch();
  const { current: group } = useSelector((s) => s.groups);

  useEffect(() => {
    if (groupId) dispatch(fetchGroupById(groupId));
  }, [groupId, dispatch]);

  // Connect socket and join group room
  useEffect(() => {
    if (!groupId) return;
    const socket = getSocket();
    joinGroup(groupId);

    socket.on('new_message', (msg) => dispatch(addMessage({ groupId, message: msg })));
    socket.on('user_typing', (data) => dispatch(setTypingUsers({ groupId, user: data, isTyping: true })));
    socket.on('user_stopped_typing', (data) => dispatch(setTypingUsers({ groupId, user: data, isTyping: false })));

    return () => {
      leaveGroup(groupId);
      socket.off('new_message');
      socket.off('user_typing');
      socket.off('user_stopped_typing');
    };
  }, [groupId, dispatch]);

  const baseHref = `/dashboard/groups/${groupId}`;

  const isTabActive = (tabHref) => {
    const full = baseHref + tabHref;
    if (tabHref === '') return pathname === baseHref;
    return pathname.startsWith(full);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      {/* Group Header */}
      <div className="flex items-start gap-4">
        <Link href="/dashboard/groups" className="p-2 rounded-xl hover:bg-accent transition-colors mt-1">
          <ChevronLeft className="w-5 h-5 text-muted-foreground" />
        </Link>

        {group ? (
          <div className="flex-1 flex items-start justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl gradient-brand flex items-center justify-center text-white font-bold text-2xl shadow-lg shadow-primary/30">
                {group.name?.[0]?.toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl font-bold text-foreground">{group.name}</h1>
                  <Badge variant={group.isActive ? 'success' : 'neutral'}>
                    {group.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
                {group.description && <p className="text-sm text-muted-foreground mt-0.5">{group.description}</p>}
                <div className="flex items-center gap-3 mt-1">
                  <AvatarGroup users={group.members?.map((m) => m.user) || []} max={5} size="xs" />
                  <span className="text-xs text-muted-foreground">{group.members?.length || 0} members</span>
                  <span className="text-xs text-muted-foreground">· {group.defaultCurrency}</span>
                </div>
              </div>
            </div>
            <Badge variant="primary">{group.myRole}</Badge>
          </div>
        ) : (
          <div className="flex-1 animate-pulse">
            <div className="h-8 bg-muted rounded w-48 mb-2" />
            <div className="h-4 bg-muted rounded w-64" />
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto gap-1 bg-muted/40 p-1 rounded-2xl border border-border scrollbar-hide">
        {tabs.map(({ label, href, icon: Icon }) => (
          <Link
            key={href}
            href={baseHref + href}
            className={cn(
              'flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all duration-150 flex-shrink-0',
              isTabActive(href)
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground hover:bg-card/50'
            )}
          >
            <Icon className="w-4 h-4" />
            <span className="hidden sm:inline">{label}</span>
          </Link>
        ))}
      </div>

      {/* Page Content */}
      <div className="animate-fade-in">{children}</div>
    </div>
  );
}
