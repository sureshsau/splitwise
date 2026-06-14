'use client';
// app/(dashboard)/dashboard/page.js
import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import Link from 'next/link';
import { fetchGroups } from '@/store/slices/groupSlice';
import { StatCard } from '@/components/ui/Card';
import { Avatar, AvatarGroup } from '@/components/ui/Avatar';
import { formatCurrency, formatDate, getCategoryIcon } from '@/lib/utils';
import { Users, Receipt, ArrowUpRight, TrendingUp, Wallet, Plus, ArrowRight } from 'lucide-react';
import api from '@/lib/api';
import { useState } from 'react';

export default function DashboardPage() {
  const dispatch = useDispatch();
  const { list: groups, isLoading } = useSelector((s) => s.groups);
  const { user } = useSelector((s) => s.auth);
  const [stats, setStats] = useState({ totalGroups: 0, totalExpenses: 0, pendingSettlements: 0 });

  useEffect(() => {
    dispatch(fetchGroups());
  }, [dispatch]);

  useEffect(() => {
    if (groups.length > 0) {
      setStats({
        totalGroups: groups.length,
        totalExpenses: groups.reduce((s, g) => s + (g._count?.expenses || 0), 0),
        pendingSettlements: 0,
      });
    }
  }, [groups]);

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden rounded-2xl gradient-brand p-6 text-white">
        <div className="absolute inset-0 opacity-10">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="absolute rounded-full border border-white"
              style={{ width: `${(i+1)*150}px`, height: `${(i+1)*150}px`, top: '-50%', right: '-5%', transform: 'translate(0,0)' }} />
          ))}
        </div>
        <div className="relative z-10 flex items-center justify-between">
          <div>
            <p className="text-white/70 text-sm">{greeting()},</p>
            <h1 className="text-2xl font-bold mt-0.5">{user?.name?.split(' ')[0]} 👋</h1>
            <p className="text-white/80 text-sm mt-1">Here&apos;s what&apos;s happening across your groups</p>
          </div>
          <Link href="/dashboard/groups/new"
            className="flex items-center gap-2 bg-white/20 hover:bg-white/30 text-white font-medium px-4 py-2 rounded-xl transition-colors backdrop-blur-sm border border-white/20 text-sm">
            <Plus className="w-4 h-4" /> New Group
          </Link>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Groups" value={stats.totalGroups} icon={<Users className="w-5 h-5" />} color="primary" />
        <StatCard label="Total Expenses" value={stats.totalExpenses} icon={<Receipt className="w-5 h-5" />} color="success" />
        <StatCard label="Pending Settlements" value={stats.pendingSettlements} icon={<Wallet className="w-5 h-5" />} color="warning" />
        <StatCard label="Active Groups" value={groups.filter((g) => g.isActive).length} icon={<TrendingUp className="w-5 h-5" />} color="info" />
      </div>

      {/* Groups Grid */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Your Groups</h2>
          <Link href="/dashboard/groups" className="text-sm text-primary hover:underline flex items-center gap-1">
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="rounded-2xl border border-border bg-card p-5 animate-pulse">
                <div className="h-4 bg-muted rounded w-2/3 mb-3" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : groups.length === 0 ? (
          <div className="text-center py-16 rounded-2xl border border-dashed border-border">
            <div className="text-5xl mb-4">👥</div>
            <h3 className="text-lg font-semibold mb-2">No groups yet</h3>
            <p className="text-muted-foreground text-sm mb-6">Create your first group to start splitting expenses</p>
            <Link href="/dashboard/groups/new" className="btn-primary inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-white font-semibold gradient-brand">
              <Plus className="w-4 h-4" /> Create Group
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {groups.map((group) => (
              <Link key={group.id} href={`/dashboard/groups/${group.id}`}
                className="rounded-2xl border border-border bg-card p-5 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-200 block">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl gradient-brand flex items-center justify-center text-white font-bold text-lg shadow-sm">
                      {group.name[0].toUpperCase()}
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground">{group.name}</h3>
                      <p className="text-xs text-muted-foreground">{group.myRole}</p>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-muted-foreground" />
                </div>

                {group.description && (
                  <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{group.description}</p>
                )}

                <div className="flex items-center justify-between">
                  <AvatarGroup users={group.members?.map((m) => m.user) || []} max={4} size="xs" />
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">{group._count?.members || 0} members</p>
                    <p className="text-xs text-muted-foreground">{group._count?.expenses || 0} expenses</p>
                  </div>
                </div>
              </Link>
            ))}

            {/* Add Group Card */}
            <Link href="/dashboard/groups/new"
              className="rounded-2xl border-2 border-dashed border-border p-5 flex flex-col items-center justify-center gap-3 hover:border-primary/50 hover:bg-primary/5 transition-all duration-200 min-h-[140px]">
              <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center">
                <Plus className="w-5 h-5 text-primary" />
              </div>
              <p className="text-sm font-medium text-muted-foreground">Create new group</p>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
