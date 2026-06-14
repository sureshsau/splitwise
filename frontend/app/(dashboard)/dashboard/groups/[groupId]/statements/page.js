'use client';
// app/(dashboard)/dashboard/groups/[groupId]/statements/page.js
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
import { Plus, X, ThumbsUp, ThumbsDown, FileText, CheckCircle2, Download } from 'lucide-react';

function UploadStatementModal({ currencies, defaultCurrency, onClose, onUpload }) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    amount: '',
    currencyId: '',
  });
  const [file, setFile] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const defaultCurrObj = currencies.find((c) => c.code === defaultCurrency) || currencies[0];
    setForm({
      title: '',
      description: '',
      amount: '',
      currencyId: defaultCurrObj?.id || '',
    });
  }, [currencies, defaultCurrency]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Title is required');
      return;
    }
    if (!form.amount || parseFloat(form.amount) <= 0) {
      toast.error('Amount must be positive');
      return;
    }
    if (!form.currencyId) {
      toast.error('Currency is required');
      return;
    }

    setIsLoading(true);
    try {
      const formData = new FormData();
      formData.append('title', form.title.trim());
      formData.append('description', form.description.trim());
      formData.append('amount', form.amount);
      formData.append('currencyId', form.currencyId);
      if (file) {
        formData.append('proof', file);
      }

      await onUpload(formData);
      toast.success('Statement uploaded for review!');
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to upload statement');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-2xl shadow-2xl w-full max-w-md animate-fade-in overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-border">
          <h2 className="text-lg font-bold">Upload Statement</h2>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-accent transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <Input
            label="Statement Name / Title"
            placeholder="e.g. Broadband Bill Nov, Gas Bill"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Total Amount"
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
            label="Description (Optional)"
            placeholder="What was this statement for?"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />

          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground">Proof / Receipt File (Image/PDF)</label>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.pdf"
              onChange={(e) => setFile(e.target.files[0])}
              className="w-full text-xs text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-primary/10 file:text-primary hover:file:bg-primary/20 file:cursor-pointer border border-border/80 rounded-xl p-1 bg-muted/20"
            />
          </div>

          <Button type="submit" isLoading={isLoading} className="w-full">
            Submit Statement
          </Button>
        </form>
      </div>
    </div>
  );
}

export default function StatementsPage() {
  const { groupId } = useParams();
  const { current: group } = useSelector((s) => s.groups);
  const { user } = useSelector((s) => s.auth);

  const [statements, setStatements] = useState([]);
  const [currencies, setCurrencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  const loadStatements = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/groups/${groupId}/statements`);
      setStatements(data.data || []);
    } catch (err) {
      console.error('Failed to load statements:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    api.get('/currencies').then(({ data }) => setCurrencies(data.data || []));
  }, []);

  useEffect(() => {
    if (groupId) loadStatements();
  }, [groupId]);

  const handleUpload = async (formData) => {
    await api.post(`/groups/${groupId}/statements`, formData);
    loadStatements();
  };

  const handleVote = async (statementId, action) => {
    try {
      await api.post(`/groups/${groupId}/statements/${statementId}/vote`, { action });
      toast.success(`Statement vote submitted: ${action}`);
      loadStatements();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit vote');
    }
  };

  const handleCommit = async (statementId) => {
    try {
      await api.post(`/groups/${groupId}/statements/${statementId}/commit`);
      toast.success('Statement committed & shared equally among members!');
      loadStatements();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to commit statement');
    }
  };

  const isGroupAdmin = group?.members?.some(
    (m) => m.userId === user?.id && (m.role === 'ADMIN' || m.role === 'OWNER')
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-border/40 pb-4">
        <div>
          <h1 className="text-xl font-bold">Statements & Proofs</h1>
          <p className="text-sm text-muted-foreground">Upload and verify collective group bills with digital proofs.</p>
        </div>
        <Button onClick={() => setShowModal(true)} size="sm" className="shadow-lg">
          <Plus className="w-4 h-4" /> Upload Statement
        </Button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : statements.length === 0 ? (
        <div className="text-center py-20 bg-card/40 border border-dashed border-border rounded-2xl">
          <div className="text-4xl mb-3">📁</div>
          <h3 className="font-semibold text-foreground">No Statements Uploaded</h3>
          <p className="text-muted-foreground text-sm max-w-xs mx-auto mt-1">
            Need to split a utility bill or bank statement? Upload it to request group approval.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {statements.map((statement) => {
            const hasVoted = statement.approvals?.some((v) => v.userId === user?.id);
            const myVote = statement.approvals?.find((v) => v.userId === user?.id)?.action;
            const approveCount = statement.approvals?.filter((v) => v.action === 'APPROVE').length || 0;
            const totalMembers = group?.members?.length || 1;

            return (
              <Card key={statement.id} className="border border-border/80 shadow-md bg-card/60 rounded-2xl overflow-hidden">
                <CardContent className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary flex-shrink-0 mt-0.5">
                      <FileText className="w-5 h-5" />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {statement.title}
                        </p>
                        <StatusBadge status={statement.status} />
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                        {statement.description || 'No description provided.'}
                      </p>
                      <div className="flex items-center gap-3 text-[10px] text-muted-foreground/80 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Avatar name={statement.creator?.name} size="xs" /> {statement.creator?.name}
                        </span>
                        <span>·</span>
                        <span>Uploaded: {formatDate(statement.createdAt)}</span>
                        <span>·</span>
                        <span className="font-semibold text-foreground/70">
                          ({approveCount} of {totalMembers} approved)
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-none border-border/40 pt-3 md:pt-0">
                    <div className="text-left md:text-right">
                      <p className="text-base font-bold text-foreground">
                        {statement.currency?.symbol || '₹'}{parseFloat(statement.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </p>
                      {statement.proofUrl && (
                        <a
                          href={statement.proofUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] text-primary hover:underline font-semibold mt-0.5"
                        >
                          <Download className="w-3 h-3" /> View Proof
                        </a>
                      )}
                    </div>

                    {statement.status !== 'COMMITTED' && (
                      <div className="flex gap-2">
                        {/* Vote Controls */}
                        <Button
                          onClick={() => handleVote(statement.id, 'APPROVE')}
                          variant={myVote === 'APPROVE' ? 'default' : 'outline'}
                          size="xs"
                          className="h-8 w-8 p-0"
                          title="Approve"
                        >
                          <ThumbsUp className="w-3.5 h-3.5" />
                        </Button>
                        <Button
                          onClick={() => handleVote(statement.id, 'REJECT')}
                          variant={myVote === 'REJECT' ? 'danger' : 'outline'}
                          size="xs"
                          className="h-8 w-8 p-0"
                          title="Reject"
                        >
                          <ThumbsDown className="w-3.5 h-3.5" />
                        </Button>

                        {/* Commit controls for Admin */}
                        {isGroupAdmin && statement.status === 'FULLY_APPROVED' && (
                          <Button
                            onClick={() => handleCommit(statement.id)}
                            variant="success"
                            size="xs"
                            className="gap-1 px-2.5 h-8 animate-pulse"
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
      )}

      {/* Upload Modal */}
      {showModal && (
        <UploadStatementModal
          currencies={currencies}
          defaultCurrency={group?.defaultCurrency || 'INR'}
          onClose={() => setShowModal(false)}
          onUpload={handleUpload}
        />
      )}
    </div>
  );
}
