'use client';
// app/(dashboard)/dashboard/groups/[groupId]/audit/page.js
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import api from '@/lib/api';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Input';
import { Avatar } from '@/components/ui/Avatar';
import { formatDate, formatRelativeTime } from '@/lib/utils';
import { Shield, Eye, Calendar, User, Activity, FileText, ArrowRight } from 'lucide-react';

const AUDIT_COLORS = {
  GROUP_CREATED: 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20',
  GROUP_UPDATED: 'bg-indigo-500/10 text-indigo-500 border-indigo-500/20',
  EXPENSE_CREATED: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  EXPENSE_UPDATED: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  EXPENSE_DELETED: 'bg-red-500/10 text-red-500 border-red-500/20',
  SETTLEMENT_CREATED: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  SETTLEMENT_APPROVED: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  SETTLEMENT_COMMITTED: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
  MEMBER_INVITED: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
  MEMBER_JOINED: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
  MEMBER_LEFT: 'bg-amber-500/10 text-amber-500 border-amber-500/20',
  MEMBER_ROLE_CHANGED: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
};

const formatActionLabel = (act) => {
  return act
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
};

export default function AuditPage() {
  const { groupId } = useParams();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterAction, setFilterAction] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [expandedLog, setExpandedLog] = useState(null);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 30 });
      if (filterAction) params.append('action', filterAction);
      const { data } = await api.get(`/groups/${groupId}/audit?${params}`);
      
      setLogs(data.data || []);
      setTotal(data.pagination?.total || 0);
    } catch (err) {
      console.error('Failed to fetch audit logs:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (groupId) fetchLogs();
  }, [groupId, filterAction, page]);

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-border/40 pb-4">
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary" /> Audit Trail (Immutable)
          </h1>
          <p className="text-sm text-muted-foreground">
            A read-only log of every single action performed inside this group.
          </p>
        </div>

        <Select
          value={filterAction}
          onChange={(e) => { setFilterAction(e.target.value); setPage(1); }}
          className="text-xs max-w-xs h-9 py-1.5"
        >
          <option value="">All Actions</option>
          {Object.keys(AUDIT_COLORS).map((act) => (
            <option key={act} value={act}>
              {formatActionLabel(act)}
            </option>
          ))}
        </Select>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-16 rounded-2xl bg-muted animate-pulse" />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <div className="text-center py-20 bg-card/40 border border-dashed border-border rounded-2xl">
          <div className="text-4xl mb-3">🛡️</div>
          <h3 className="font-semibold text-foreground">No Audit Logs</h3>
          <p className="text-muted-foreground text-sm max-w-xs mx-auto mt-1">
            No activities recorded matching the selected filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="relative border-l border-border/80 ml-6 pl-6 space-y-6">
            {logs.map((log) => {
              const isExpanded = expandedLog === log.id;
              const hasValues = log.oldValue || log.newValue;

              return (
                <div key={log.id} className="relative group/item">
                  {/* Timeline dot */}
                  <span className="absolute -left-[31px] top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-background border border-border">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                  </span>

                  <Card className="border border-border/80 shadow-sm bg-card/60 hover:bg-card/90 hover:border-border transition-all overflow-hidden rounded-2xl">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={log.user?.name} size="sm" />
                          <div>
                            <p className="text-sm">
                              <span className="font-bold text-foreground">{log.user?.name}</span>
                              <span className="text-muted-foreground mx-1">performed</span>
                              <span className={`text-xs font-semibold px-2 py-0.5 border rounded-full ${
                                AUDIT_COLORS[log.action] || 'bg-muted text-muted-foreground border-border/40'
                              }`}>
                                {formatActionLabel(log.action)}
                              </span>
                            </p>
                            <p className="text-xs text-muted-foreground mt-0.5">
                              {formatRelativeTime(log.createdAt)} · {formatDate(log.createdAt)}
                            </p>
                          </div>
                        </div>

                        {hasValues && (
                          <Button
                            onClick={() => setExpandedLog(isExpanded ? null : log.id)}
                            variant="ghost"
                            size="xs"
                            className="gap-1.5 self-start sm:self-center h-8"
                          >
                            <Eye className="w-3.5 h-3.5" /> {isExpanded ? 'Hide' : 'Details'}
                          </Button>
                        )}
                      </div>

                      {isExpanded && hasValues && (
                        <div className="pt-3 border-t border-border/40 space-y-3 text-xs leading-relaxed animate-fade-in">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {log.oldValue && (
                              <div className="space-y-1.5">
                                <p className="font-semibold text-muted-foreground">Original Data:</p>
                                <pre className="p-3 bg-muted border border-border/40 rounded-xl overflow-x-auto text-[10px] font-mono leading-tight max-h-40">
                                  {JSON.stringify(log.oldValue, null, 2)}
                                </pre>
                              </div>
                            )}
                            {log.newValue && (
                              <div className="space-y-1.5">
                                <p className="font-semibold text-muted-foreground">Updated/New Data:</p>
                                <pre className="p-3 bg-muted border border-border/40 rounded-xl overflow-x-auto text-[10px] font-mono leading-tight max-h-40">
                                  {JSON.stringify(log.newValue, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                          
                          {/* Metadata */}
                          <div className="flex gap-4 text-[10px] text-muted-foreground/80 border-t border-border/20 pt-2.5">
                            {log.ipAddress && <p>IP: <span className="font-semibold text-foreground/80">{log.ipAddress}</span></p>}
                            {log.userAgent && <p className="truncate">User Agent: <span className="font-semibold text-foreground/80">{log.userAgent}</span></p>}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {total > 30 && (
            <div className="flex justify-center gap-2 pt-4">
              <Button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} size="sm" variant="outline">
                Prev
              </Button>
              <span className="text-xs text-muted-foreground self-center">
                Page {page} of {Math.ceil(total / 30)}
              </span>
              <Button onClick={() => setPage((p) => p + 1)} disabled={page >= Math.ceil(total / 30)} size="sm" variant="outline">
                Next
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
