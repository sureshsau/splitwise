'use client';
// app/(dashboard)/dashboard/groups/[groupId]/settlements/page.js
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Card, CardContent } from '@/components/ui/Card';
import { Avatar } from '@/components/ui/Avatar';
import { StatusBadge } from '@/components/ui/Badge';
import { toast } from '@/components/ui/Toaster';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Plus, X, Check, ThumbsUp, ThumbsDown, CheckCircle2, ArrowRight } from 'lucide-react';

function SettleUpModal({ members, currencies, defaultCurrency, onClose, onRecord }) {
  const { user } = useSelector((s) => s.auth);
  const [form, setForm] = useState({
    payeeId: '',
    amount: '',
    currencyId: '',
    note: '',
  });
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    // Filter out current user from payee list
    const firstPayee = members.find((m) => m.userId !== user?.id);
    // Find currency ID that matches defaultCurrency
    const defaultCurrObj = currencies.find((c) => c.code === defaultCurrency) || currencies[0];
    
    setForm({
      payeeId: firstPayee?.userId || '',
      amount: '',
      currencyId: defaultCurrObj?.id || '',
      note: '',
    });
  }, [members, currencies, defaultCurrency, user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.payeeId) {
      toast.error('Please select who you paid');
      return;
    }
    if (!form.amount || parseFloat(form.amount) <= 0) {
      toast.error('Amount must be greater than zero');
      return;
    }

    setIsLoading(true);
    try {
      await onRecord(form);
      toast.success('Payment recorded! Awaiting approval.');
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment');
    } finally {
      setIsLoading(false);
    }
  };

  const payeeOptions = members.filter((m) => m.userId !== user?.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md animate-fade-in overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h2 className="text-lg font-bold">Record a Payment</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-accent transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <Select
            label="Paid To"
            value={form.payeeId}
            onChange={(e) => setForm({ ...form, payeeId: e.target.value })}
            required
          >
            <option value="">Select a member</option>
            {payeeOptions.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.user?.name}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Amount"
              type="number"
              step="0.01"
              placeholder="0.00"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
              required
            />
            <Select
              label="Currency"
              value={form.currencyId}
              onChange={(e) => setForm({ ...form, currencyId: e.target.value })}
              required
            >
              {currencies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.symbol} {c.code}
                </option>
              ))}
            </Select>
          </div>

          <Textarea
            label="Note / Memo"
            placeholder="e.g. Paid via UPI, cash"
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value })}
          />

          <Button type="submit" isLoading={isLoading} className="w-full">
            Record Payment
          </Button>
        </form>
      </div>
    </div>
  );
}

export default function SettlementsPage() {
  const { groupId } = useParams();
  const { current: group } = useSelector((s) => s.groups);
  const { user } = useSelector((s) => s.auth);
  
  const [activeTab, setActiveTab] = useState('suggested'); // 'suggested' | 'manual'
  const [suggested, setSuggested] = useState([]);
  const [manualLogs, setManualLogs] = useState([]);
  const [currencies, setCurrencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [prefilledModalData, setPrefilledModalData] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [sugRes, manRes] = await Promise.all([
        api.get(`/groups/${groupId}/settlements`),
        api.get(`/groups/${groupId}/settlements/history`),
      ]);
      setSuggested(sugRes.data.data || []);
      setManualLogs(manRes.data.data || []);
    } catch (err) {
      console.error('Failed to load settlements:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/currencies').then(({ data }) => setCurrencies(data.data || []));
  }, []);

  useEffect(() => {
    if (groupId) loadData();
  }, [groupId]);

  const handleRecordSettlement = async (formData) => {
    await api.post(`/groups/${groupId}/settlements`, formData);
    loadData();
  };

  const handleVote = async (settlementId, action) => {
    try {
      await api.post(`/groups/${groupId}/settlements/${settlementId}/vote`, { action });
      toast.success(`Vote submitted: ${action}`);
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit vote');
    }
  };

  const handleCommit = async (settlementId) => {
    try {
      await api.post(`/groups/${groupId}/settlements/${settlementId}/commit`);
      toast.success('Settlement committed & balances updated!');
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to commit settlement');
    }
  };

  const handlePrefillSettleUp = (sug) => {
    // Find user ID of payee
    setPrefilledModalData(sug);
    setShowModal(true);
  };

  const isGroupAdmin = group?.members?.some(
    (m) => m.userId === user?.id && (m.role === 'ADMIN' || m.role === 'OWNER')
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-border/40 pb-4">
        {/* Custom Tab Selector */}
        <div className="flex bg-muted/60 p-1 rounded-xl border border-border/40">
          <button
            onClick={() => setActiveTab('suggested')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'suggested'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Suggested Simplification (AI)
          </button>
          <button
            onClick={() => setActiveTab('manual')}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
              activeTab === 'manual'
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Payment Activity Logs ({manualLogs.length})
          </button>
        </div>

        <Button onClick={() => { setPrefilledModalData(null); setShowModal(true); }} size="sm" className="shadow-lg">
          <Plus className="w-4 h-4" /> Settle Up
        </Button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-20 rounded-2xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : activeTab === 'suggested' ? (
        /* AI Suggested Settlements */
        suggested.length === 0 ? (
          <div className="text-center py-16 bg-card/40 border border-dashed border-border rounded-2xl">
            <div className="text-4xl mb-3">🎉</div>
            <h3 className="font-semibold text-foreground">All Settled Up!</h3>
            <p className="text-muted-foreground text-sm max-w-xs mx-auto mt-1">
              Nobody owes anything inside this group. The balance is perfectly clean!
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {suggested.map((sug, i) => {
              const isPayer = sug.payerId === user?.id;
              const isPayee = sug.payeeId === user?.id;
              return (
                <Card key={i} className="border border-border/80 shadow-md bg-card/60 hover:border-primary/30 transition-all overflow-hidden rounded-2xl">
                  <CardContent className="p-5 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={sug.payer?.name} size="md" />
                      <div className="text-muted-foreground">
                        <ArrowRight className="w-4 h-4 mx-auto" />
                      </div>
                      <Avatar name={sug.payee?.name} size="md" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate text-foreground">
                        {sug.payer?.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        owes {sug.payee?.name}
                      </p>
                      <p className="text-lg font-bold text-emerald-500 mt-0.5">
                        {sug.currency}{sug.amount.toLocaleString()}
                      </p>
                    </div>

                    {isPayer && (
                      <Button onClick={() => handlePrefillSettleUp(sug)} size="xs" variant="outline">
                        Pay Now
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      ) : (
        /* Manual Payments (Logged) */
        manualLogs.length === 0 ? (
          <div className="text-center py-16 bg-card/40 border border-dashed border-border rounded-2xl">
            <div className="text-4xl mb-3">📝</div>
            <h3 className="font-semibold text-foreground">No Payments Recorded</h3>
            <p className="text-muted-foreground text-sm max-w-xs mx-auto mt-1">
              No manual payments have been registered yet. Record one using the &quot;Settle Up&quot; button.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {manualLogs.map((log) => {
              const hasVoted = log.approvals?.some((v) => v.userId === user?.id);
              const myVote = log.approvals?.find((v) => v.userId === user?.id)?.action;
              const approveCount = log.approvals?.filter((v) => v.action === 'APPROVE').length || 0;
              const totalMembers = group?.members?.length || 1;

              return (
                <Card key={log.id} className="border border-border/80 shadow-md bg-card/60 rounded-2xl overflow-hidden">
                  <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <Avatar name={log.payer?.name} size="sm" />
                        <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                        <Avatar name={log.payee?.name} size="sm" />
                      </div>

                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground">
                          {log.payer?.name} paid {log.payee?.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Logged: {formatDate(log.createdAt)} {log.note && `· "${log.note}"`}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <StatusBadge status={log.status} />
                          <span className="text-xs text-muted-foreground">
                            ({approveCount} of {totalMembers} approved)
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-none border-border/40 pt-3 md:pt-0">
                      <p className="text-base font-bold text-emerald-500">
                        {log.currency?.symbol || '₹'}{parseFloat(log.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </p>

                      {log.status !== 'COMMITTED' && (
                        <div className="flex gap-2">
                          {/* Voter controls */}
                          <Button
                            onClick={() => handleVote(log.id, 'APPROVE')}
                            variant={myVote === 'APPROVE' ? 'default' : 'outline'}
                            size="xs"
                            className="h-8 w-8 p-0"
                            title="Approve"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            onClick={() => handleVote(log.id, 'REJECT')}
                            variant={myVote === 'REJECT' ? 'danger' : 'outline'}
                            size="xs"
                            className="h-8 w-8 p-0"
                            title="Reject"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </Button>

                          {/* Commit button for admins when fully approved */}
                          {isGroupAdmin && log.status === 'FULLY_APPROVED' && (
                            <Button
                              onClick={() => handleCommit(log.id)}
                              variant="success"
                              size="xs"
                              className="gap-1 px-2.5 h-8"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Commit
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )
      )}

      {/* Settle Up Modal */}
      {showModal && (
        <SettleUpModal
          members={group?.members || []}
          currencies={currencies}
          defaultCurrency={prefilledModalData?.currencyCode || group?.defaultCurrency || 'INR'}
          onClose={() => { setShowModal(false); setPrefilledModalData(null); }}
          onRecord={handleRecordSettlement}
        />
      )}
    </div>
  );
}
