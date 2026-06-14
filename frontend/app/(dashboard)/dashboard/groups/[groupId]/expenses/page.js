'use client';
// app/(dashboard)/dashboard/groups/[groupId]/expenses/page.js
import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import api from '@/lib/api';
import { toast } from '@/components/ui/Toaster';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Avatar } from '@/components/ui/Avatar';
import { formatCurrency, formatDate, getCategoryIcon, getSplitTypeLabel } from '@/lib/utils';
import { Plus, X, Check, Filter, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useSelector } from 'react-redux';

const CATEGORIES = ['FOOD','TRANSPORT','RENT','UTILITIES','ENTERTAINMENT','HEALTHCARE','SHOPPING','TRAVEL','EDUCATION','OTHER'];

function AddExpenseModal({ groupId, members, currencies, onClose, onAdd }) {
  const { user } = useSelector((s) => s.auth);
  const [form, setForm] = useState({
    title: '', description: '', amount: '', currencyId: currencies[0]?.id || '',
    category: 'OTHER', date: new Date().toISOString().split('T')[0],
    splitType: 'EQUAL', paidBy: user?.id || '',
  });
  const [memberShares, setMemberShares] = useState(
    members.map((m) => ({ userId: m.userId, amount: '', percentage: '', shares: 1, checked: true }))
  );
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const selectedMembers = form.splitType === 'EQUAL'
        ? memberShares.filter((m) => m.checked).map((m) => ({ userId: m.userId }))
        : memberShares.map((m) => ({
            userId: m.userId,
            amount: form.splitType === 'EXACT' ? parseFloat(m.amount) : undefined,
            percentage: form.splitType === 'PERCENTAGE' ? parseFloat(m.percentage) : undefined,
            shares: form.splitType === 'SHARES' ? parseInt(m.shares) : undefined,
          }));

      const { data } = await api.post(`/groups/${groupId}/expenses`, {
        ...form,
        amount: parseFloat(form.amount),
        members: selectedMembers,
      });
      onAdd(data.data);
      toast.success('Expense added!');
      onClose();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to add expense');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto animate-fade-in">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h2 className="text-lg font-semibold">Add Expense</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-accent transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <Input label="Title" placeholder="e.g. Pizza Night" value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })} required />

          <div className="grid grid-cols-2 gap-3">
            <Input label="Amount" type="number" step="0.01" placeholder="0.00"
              value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
            <Select label="Currency" value={form.currencyId}
              onChange={(e) => setForm({ ...form, currencyId: e.target.value })}>
              {currencies.map((c) => (
                <option key={c.id} value={c.id}>{c.symbol} {c.code}</option>
              ))}
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{getCategoryIcon(c)} {c}</option>
              ))}
            </Select>
            <Input label="Date" type="date" value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })} required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select label="Paid By" value={form.paidBy}
              onChange={(e) => setForm({ ...form, paidBy: e.target.value })}>
              {members.map((m) => (
                <option key={m.userId} value={m.userId}>{m.user?.name}</option>
              ))}
            </Select>
            <Select label="Split Type" value={form.splitType}
              onChange={(e) => setForm({ ...form, splitType: e.target.value })}>
              {['EQUAL','EXACT','PERCENTAGE','SHARES'].map((s) => (
                <option key={s} value={s}>{getSplitTypeLabel(s)}</option>
              ))}
            </Select>
          </div>

          <Textarea label="Description (optional)" placeholder="What was this for?"
            value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />

          <Button type="submit" isLoading={isLoading} className="w-full">Add Expense</Button>
        </form>
      </div>
    </div>
  );
}

export default function ExpensesPage() {
  const { groupId } = useParams();
  const { current: group } = useSelector((s) => s.groups);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [currencies, setCurrencies] = useState([]);
  const [filter, setFilter] = useState({ category: '', status: '' });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 20 });
      if (filter.category) params.append('category', filter.category);
      if (filter.status) params.append('status', filter.status);
      const { data } = await api.get(`/groups/${groupId}/expenses?${params}`);
      setExpenses(data.data || []);
      setTotal(data.pagination?.total || 0);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    api.get('/currencies').then(({ data }) => setCurrencies(data.data || []));
  }, []);

  useEffect(() => { if (groupId) fetchExpenses(); }, [groupId, filter, page]);

  const handleAdd = (expense) => {
    setExpenses((prev) => [expense, ...prev]);
    setTotal((t) => t + 1);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex gap-2">
          <Select value={filter.category} onChange={(e) => setFilter({ ...filter, category: e.target.value })}
            className="text-sm py-2">
            <option value="">All Categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </Select>
          <Select value={filter.status} onChange={(e) => setFilter({ ...filter, status: e.target.value })}
            className="text-sm py-2">
            <option value="">All Status</option>
            {['ACTIVE','DRAFT','DISPUTED','SETTLED'].map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </div>
        <Button onClick={() => setShowModal(true)} size="sm">
          <Plus className="w-4 h-4" /> Add Expense
        </Button>
      </div>

      {/* Expenses list */}
      {loading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : expenses.length === 0 ? (
        <div className="text-center py-16 rounded-2xl border border-dashed border-border">
          <div className="text-4xl mb-3">🧾</div>
          <h3 className="font-semibold mb-2">No expenses yet</h3>
          <p className="text-muted-foreground text-sm mb-4">Add your first expense to start tracking</p>
          <Button onClick={() => setShowModal(true)} size="sm">
            <Plus className="w-4 h-4" /> Add First Expense
          </Button>
        </div>
      ) : (
        <div className="rounded-2xl border border-border bg-card overflow-hidden">
          <div className="divide-y divide-border">
            {expenses.map((exp) => (
              <div key={exp.id} className="flex items-center gap-4 p-4 hover:bg-muted/50 transition-colors">
                <div className="w-10 h-10 rounded-xl bg-muted flex items-center justify-center text-lg flex-shrink-0">
                  {getCategoryIcon(exp.category)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-foreground truncate">{exp.title}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Avatar name={exp.payer?.name} size="xs" />
                    <span className="text-xs text-muted-foreground">
                      {exp.payer?.name} · {formatDate(exp.date)} · {getSplitTypeLabel(exp.splitType)}
                    </span>
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="font-bold text-foreground">{exp.currency?.symbol}{parseFloat(exp.amount).toLocaleString('en-IN')}</p>
                  <StatusBadge status={exp.status} />
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {total > 20 && (
            <div className="flex justify-center gap-2 p-4 border-t border-border">
              <Button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} size="sm" variant="outline">Prev</Button>
              <span className="text-sm text-muted-foreground self-center">Page {page} of {Math.ceil(total / 20)}</span>
              <Button onClick={() => setPage((p) => p + 1)} disabled={page >= Math.ceil(total / 20)} size="sm" variant="outline">Next</Button>
            </div>
          )}
        </div>
      )}

      {/* Add Modal */}
      {showModal && (
        <AddExpenseModal
          groupId={groupId}
          members={group?.members || []}
          currencies={currencies}
          onClose={() => setShowModal(false)}
          onAdd={handleAdd}
        />
      )}
    </div>
  );
}
