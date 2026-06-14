'use client';
// app/(dashboard)/dashboard/groups/[groupId]/import/page.js
// CSV Import Wizard — 4 steps: Upload → Preview → Review Anomalies → Commit
import { useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import api from '@/lib/api';
import { toast } from '@/components/ui/Toaster';
import { Button } from '@/components/ui/Button';
import { Badge, StatusBadge } from '@/components/ui/Badge';
import { Card, CardContent } from '@/components/ui/Card';
import { formatCurrency } from '@/lib/utils';
import {
  Upload, FileText, AlertTriangle, CheckCircle, XCircle,
  AlertCircle, SkipForward, Play, ChevronRight, Info,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const STEPS = ['Upload', 'Preview', 'Review Anomalies', 'Simulate', 'Commit'];

const severityIcons = {
  ERROR: <XCircle className="w-4 h-4 text-red-500 flex-shrink-0" />,
  WARNING: <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />,
  INFO: <Info className="w-4 h-4 text-blue-500 flex-shrink-0" />,
};

export default function ImportPage() {
  const { groupId } = useParams();
  const [step, setStep] = useState(0);
  const [job, setJob] = useState(null);
  const [simulation, setSimulation] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [file, setFile] = useState(null);

  const handleFileDrop = useCallback((e) => {
    e.preventDefault();
    setIsDragging(false);
    const f = e.dataTransfer?.files[0] || e.target?.files[0];
    if (f && f.name.endsWith('.csv')) setFile(f);
    else toast.error('Please upload a CSV file');
  }, []);

  const handleUpload = async () => {
    if (!file) return;
    setIsLoading(true);
    try {
      const form = new FormData();
      form.append('csv', file);
      const { data } = await api.post(`/groups/${groupId}/imports/upload`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setJob(data.data);
      setStep(1);
      toast.success(`Analyzed ${data.data.totalRows} rows successfully`);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Upload failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSimulate = async () => {
    setIsLoading(true);
    try {
      const { data } = await api.get(`/groups/${groupId}/imports/${job.id}/simulate`);
      setSimulation(data.data);
      setStep(3);
    } catch (e) {
      toast.error('Simulation failed');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdateRow = async (rowId, status) => {
    try {
      await api.patch(`/groups/${groupId}/imports/${job.id}/rows/${rowId}`, { status });
      setJob((prev) => ({
        ...prev,
        rows: prev.rows.map((r) => r.id === rowId ? { ...r, status } : r),
      }));
    } catch (e) {
      toast.error('Failed to update row');
    }
  };

  const handleCommit = async () => {
    setIsLoading(true);
    try {
      const { data } = await api.post(`/groups/${groupId}/imports/${job.id}/commit`);
      setJob(data.data);
      setStep(4);
      toast.success(`✅ Imported ${data.data.importedRows} expenses!`);
    } catch (e) {
      toast.error('Import failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Step indicator */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {STEPS.map((s, i) => (
          <div key={s} className="flex items-center gap-2 flex-shrink-0">
            <div className={cn(
              'w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all',
              i < step ? 'gradient-brand text-white' :
              i === step ? 'border-2 border-primary text-primary' :
              'border-2 border-border text-muted-foreground'
            )}>
              {i < step ? '✓' : i + 1}
            </div>
            <span className={cn('text-sm font-medium', i === step ? 'text-primary' : 'text-muted-foreground')}>{s}</span>
            {i < STEPS.length - 1 && <ChevronRight className="w-4 h-4 text-muted-foreground" />}
          </div>
        ))}
      </div>

      {/* Step 0: Upload */}
      {step === 0 && (
        <div className="space-y-4">
          <div
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleFileDrop}
            className={cn(
              'border-2 border-dashed rounded-2xl p-12 text-center transition-all duration-200',
              isDragging ? 'border-primary bg-primary/5 scale-[1.01]' : 'border-border hover:border-primary/50 hover:bg-muted/50'
            )}
          >
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <Upload className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-lg font-semibold mb-2">
              {file ? file.name : 'Drop your CSV file here'}
            </h3>
            <p className="text-muted-foreground text-sm mb-4">
              {file ? `${(file.size / 1024).toFixed(1)} KB — Ready to upload` : 'or click to browse. Max 50MB.'}
            </p>
            <label className="btn-secondary cursor-pointer inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors">
              <FileText className="w-4 h-4" />
              Browse Files
              <input type="file" accept=".csv" onChange={handleFileDrop} className="hidden" />
            </label>
          </div>

          {/* CSV format hint */}
          <Card>
            <CardContent className="pt-4">
              <p className="text-sm font-semibold mb-2">Expected CSV columns:</p>
              <div className="font-mono text-xs bg-muted rounded-lg p-3 text-muted-foreground overflow-x-auto">
                title, amount, date, paid_by, category, description
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                Example: <span className="font-mono">Electricity Bill, 2400, 2024-11-01, suresh@demo.com, UTILITIES, Monthly bill</span>
              </p>
            </CardContent>
          </Card>

          <Button onClick={handleUpload} disabled={!file} isLoading={isLoading} className="w-full" size="lg">
            <Upload className="w-4 h-4" /> Analyze CSV
          </Button>
        </div>
      )}

      {/* Step 1: Preview */}
      {step === 1 && job && (
        <div className="space-y-4">
          {/* Summary cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Total Rows', value: job.totalRows, color: 'text-foreground' },
              { label: 'Valid', value: job.totalRows - job.errorRows - job.duplicateRows - job.warningRows, color: 'text-emerald-500' },
              { label: 'Warnings', value: job.warningRows, color: 'text-amber-500' },
              { label: 'Errors + Duplicates', value: job.errorRows + job.duplicateRows, color: 'text-red-500' },
            ].map(({ label, value, color }) => (
              <div key={label} className="rounded-xl border border-border bg-card p-4 text-center">
                <p className={cn('text-2xl font-bold', color)}>{value}</p>
                <p className="text-xs text-muted-foreground mt-1">{label}</p>
              </div>
            ))}
          </div>

          <div className="flex gap-3">
            <Button onClick={() => setStep(2)} variant="primary" size="lg" className="flex-1">
              Review Anomalies <ChevronRight className="w-4 h-4" />
            </Button>
            {job.errorRows + job.duplicateRows === 0 && (
              <Button onClick={handleSimulate} variant="outline" size="lg" className="flex-1">
                <Play className="w-4 h-4" /> Skip to Simulate
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Step 2: Review Anomalies */}
      {step === 2 && job && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Review {job.rows?.filter((r) => r.status !== 'VALID' && r.status !== 'SKIPPED').length || 0} flagged rows</h3>
            <Button onClick={handleSimulate} isLoading={isLoading} size="sm">
              Proceed to Simulate
            </Button>
          </div>

          {job.rows?.map((row) => {
            const anomalies = Array.isArray(row.anomalies) ? row.anomalies : [];
            if (anomalies.length === 0) return null;

            return (
              <div key={row.id} className={cn(
                'rounded-xl border p-4 space-y-3',
                row.status === 'ERROR' || row.status === 'DUPLICATE' ? 'anomaly-error' :
                row.status === 'WARNING' ? 'anomaly-warning' : 'border-border'
              )}>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono text-muted-foreground">Row {row.rowIndex + 1}</span>
                    <StatusBadge status={row.status} />
                    <span className="text-sm font-medium">{row.parsedData?.title || 'Untitled'}</span>
                    {row.parsedData?.amount && <span className="text-sm text-muted-foreground">₹{row.parsedData.amount}</span>}
                  </div>
                  <div className="flex gap-2">
                    {row.status !== 'VALID' && (
                      <Button onClick={() => handleUpdateRow(row.id, 'VALID')} size="xs" variant="success">
                        <CheckCircle className="w-3 h-3" /> Accept
                      </Button>
                    )}
                    {row.status !== 'SKIPPED' && (
                      <Button onClick={() => handleUpdateRow(row.id, 'SKIPPED')} size="xs" variant="outline">
                        <SkipForward className="w-3 h-3" /> Skip
                      </Button>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  {anomalies.map((a, i) => (
                    <div key={i} className="flex items-start gap-2 text-sm">
                      {severityIcons[a.severity]}
                      <div className="flex-1">
                        <p className="text-foreground">{a.description}</p>
                        {a.suggestedAction && (
                          <p className="text-xs text-muted-foreground mt-0.5">💡 {a.suggestedAction}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Step 3: Simulate */}
      {step === 3 && simulation && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-muted/30 p-6">
            <h3 className="font-semibold mb-1">Simulation Preview</h3>
            <p className="text-sm text-muted-foreground mb-4">
              No data has been committed yet. This shows what will happen after import.
            </p>
            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="text-center p-4 rounded-xl bg-card border border-border">
                <p className="text-2xl font-bold text-primary">{simulation.rowsToImport}</p>
                <p className="text-xs text-muted-foreground mt-1">Rows to Import</p>
              </div>
              <div className="text-center p-4 rounded-xl bg-card border border-border">
                <p className="text-2xl font-bold text-emerald-500">{formatCurrency(simulation.totalAmount)}</p>
                <p className="text-xs text-muted-foreground mt-1">Total Amount</p>
              </div>
            </div>

            <h4 className="font-medium text-sm mb-3">Balance Changes After Import:</h4>
            <div className="space-y-2">
              {simulation.balanceChanges?.map((b) => (
                <div key={b.userId} className="flex items-center gap-3">
                  <div className="w-24 text-sm font-medium truncate">{b.name}</div>
                  <div className="flex-1 bg-border rounded-full h-2 overflow-hidden">
                    <div
                      className={cn('h-full rounded-full transition-all', b.change >= 0 ? 'bg-emerald-500' : 'bg-red-500')}
                      style={{ width: `${Math.min(Math.abs(b.change) / 100, 100)}%` }}
                    />
                  </div>
                  <span className={cn('text-sm font-semibold w-20 text-right', b.change >= 0 ? 'text-emerald-500' : 'text-red-500')}>
                    {b.change >= 0 ? '+' : ''}{formatCurrency(b.change)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <Button onClick={handleCommit} isLoading={isLoading} size="lg" variant="success" className="w-full">
            <CheckCircle className="w-5 h-5" /> Commit Import
          </Button>
        </div>
      )}

      {/* Step 4: Success */}
      {step === 4 && job && (
        <div className="text-center py-12">
          <div className="w-20 h-20 gradient-success rounded-full flex items-center justify-center mx-auto mb-6 shadow-xl shadow-emerald-500/30">
            <CheckCircle className="w-10 h-10 text-white" />
          </div>
          <h3 className="text-2xl font-bold mb-2">Import Complete! 🎉</h3>
          <p className="text-muted-foreground mb-6">Your expenses have been successfully imported</p>
          <div className="grid grid-cols-3 gap-4 max-w-sm mx-auto mb-8">
            {[
              { label: 'Imported', value: job.importedRows, color: 'text-emerald-500' },
              { label: 'Skipped', value: job.skippedRows, color: 'text-amber-500' },
              { label: 'Total', value: job.totalRows, color: 'text-foreground' },
            ].map(({ label, value, color }) => (
              <div key={label} className="p-3 rounded-xl bg-muted border border-border text-center">
                <p className={cn('text-xl font-bold', color)}>{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
          <Button onClick={() => { setStep(0); setJob(null); setFile(null); }} variant="outline">
            Import Another File
          </Button>
        </div>
      )}
    </div>
  );
}
