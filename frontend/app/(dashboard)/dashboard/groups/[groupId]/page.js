'use client';
// app/(dashboard)/dashboard/groups/[groupId]/page.js — Group Overview
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import api from '@/lib/api';
import { useSelector } from 'react-redux';
import { StatCard, Card, CardContent } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { formatCurrency, formatDate, formatRelativeTime, getCategoryIcon } from '@/lib/utils';
import { Receipt, ArrowUpRight, TrendingDown, TrendingUp, Wallet, ArrowLeftRight } from 'lucide-react';

export default function GroupOverviewPage() {
  const { groupId } = useParams();
  const { current: group } = useSelector((s) => s.groups);
  const { user } = useSelector((s) => s.auth);
  const [summary, setSummary] = useState(null);
  const [expenses, setExpenses] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [summaryRes, expenseRes, settlementRes] = await Promise.all([
          api.get(`/groups/${groupId}/reports/summary`),
          api.get(`/groups/${groupId}/expenses?limit=5`),
          api.get(`/groups/${groupId}/settlements`),
        ]);
        setSummary(summaryRes.data.data);
        setExpenses(expenseRes.data.data || []);
        setSettlements(settlementRes.data.data || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    if (groupId) load();
  }, [groupId]);

  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="h-24 rounded-2xl bg-muted animate-pulse" />
        ))}
      </div>
    );
  }

  // Find my balance from settlements
  const mySettlements = settlements.filter((s) => s.payerId === user?.id || s.payeeId === user?.id);
  const iOwe = mySettlements.filter((s) => s.payerId === user?.id).reduce((sum, s) => sum + parseFloat(s.amount), 0);
  const owedToMe = mySettlements.filter((s) => s.payeeId === user?.id).reduce((sum, s) => sum + parseFloat(s.amount), 0);

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Expenses" value={formatCurrency(summary?.totalAmount || 0)} icon={<Receipt className="w-5 h-5" />} color="primary" />
        <StatCard label="# Expenses" value={summary?.totalExpenses || 0} icon={<TrendingUp className="w-5 h-5" />} color="success" />
        <StatCard label="You Owe" value={formatCurrency(iOwe)} icon={<TrendingDown className="w-5 h-5" />} color={iOwe > 0 ? 'danger' : 'neutral'} />
        <StatCard label="Owed to You" value={formatCurrency(owedToMe)} icon={<Wallet className="w-5 h-5" />} color={owedToMe > 0 ? 'success' : 'neutral'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Expenses */}
        <Card>
          <div className="flex items-center justify-between p-5 pb-3 border-b border-border">
            <h3 className="font-semibold">Recent Expenses</h3>
            <Link href={`/dashboard/groups/${groupId}/expenses`} className="text-sm text-primary hover:underline flex items-center gap-1">
              View all <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
          <CardContent className="pt-3 space-y-3">
            {expenses.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No expenses yet</p>
            ) : (
              expenses.map((e) => (
                <div key={e.id} className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-muted flex items-center justify-center text-lg flex-shrink-0">
                    {getCategoryIcon(e.category)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{e.title}</p>
                    <p className="text-xs text-muted-foreground">{e.payer?.name} · {formatRelativeTime(e.date)}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">{e.currency?.symbol}{parseFloat(e.amount).toLocaleString()}</p>
                    <StatusBadge status={e.status} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Pending Settlements */}
        <Card>
          <div className="flex items-center justify-between p-5 pb-3 border-b border-border">
            <h3 className="font-semibold">Settlements</h3>
            <Link href={`/dashboard/groups/${groupId}/settlements`} className="text-sm text-primary hover:underline flex items-center gap-1">
              View all <ArrowUpRight className="w-4 h-4" />
            </Link>
          </div>
          <CardContent className="pt-3 space-y-3">
            {settlements.length === 0 ? (
              <div className="text-center py-6">
                <div className="text-3xl mb-2">🎉</div>
                <p className="text-sm font-medium text-emerald-500">All settled up!</p>
                <p className="text-xs text-muted-foreground mt-1">No pending payments</p>
              </div>
            ) : (
              settlements.slice(0, 5).map((s, i) => (
                <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-muted/50">
                  <Avatar name={s.payer?.name} size="sm" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm">
                      <span className="font-semibold">{s.payer?.name}</span>
                      <span className="text-muted-foreground mx-1.5">→</span>
                      <span className="font-semibold">{s.payee?.name}</span>
                    </p>
                  </div>
                  <p className="text-sm font-bold text-emerald-500">
                    {s.currency}{parseFloat(s.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
