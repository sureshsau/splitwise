'use client';
// app/(dashboard)/dashboard/groups/[groupId]/reports/page.js
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useSelector } from 'react-redux';
import api from '@/lib/api';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { formatCurrency } from '@/lib/utils';
import { toast } from '@/components/ui/Toaster';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
import { Sparkles, BarChart3, PieChartIcon, TrendingUp, Download, CheckCircle, HelpCircle } from 'lucide-react';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#06b6d4', '#84cc16', '#6b7280'];

export default function ReportsPage() {
  const { groupId } = useParams();
  const { user } = useSelector((s) => s.auth);
  
  const [summary, setSummary] = useState(null);
  const [categories, setCategories] = useState([]);
  const [monthly, setMonthly] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // AI assistant states
  const [aiReport, setAiReport] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const loadReports = async () => {
    setLoading(true);
    try {
      const [sumRes, catRes, monRes, memRes] = await Promise.all([
        api.get(`/groups/${groupId}/reports/summary`),
        api.get(`/groups/${groupId}/reports/category-wise`),
        api.get(`/groups/${groupId}/reports/monthly`),
        api.get(`/groups/${groupId}/reports/member-wise`),
      ]);
      setSummary(sumRes.data.data);
      setCategories(catRes.data.data || []);
      setMonthly(monRes.data.data || []);
      setMembers(memRes.data.data || []);
    } catch (err) {
      console.error('Failed to load reports:', err);
      toast.error('Failed to load group reports');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (groupId) loadReports();
  }, [groupId]);

  // Generates a natural language explanation of splits using rule-based calculations
  const handleGenerateAIExplanation = () => {
    setAiLoading(true);
    setAiReport(null);

    setTimeout(() => {
      try {
        const myData = members.find((m) => m.user?.id === user?.id);
        const myPaid = myData ? myData.totalPaid : 0;
        const myOwed = myData ? myData.totalOwed : 0;
        const net = myPaid - myOwed;
        
        let explanationText = '';
        if (!myData) {
          explanationText = `Hi ${user?.name || 'there'}! It looks like you don't have any active expense history in this group yet. Add an expense or settle up to trigger insights.`;
        } else {
          const formattedPaid = formatCurrency(myPaid);
          const formattedOwed = formatCurrency(myOwed);
          const formattedNet = formatCurrency(Math.abs(net));

          explanationText = `### 🌟 AI Expense Insight for ${user?.name}

Here is a personalized breakdown of your financial stand in this group:

- **Total Contribution:** You directly paid **${formattedPaid}** toward group expenses.
- **Your share:** Your consumption share of group expenses is **${formattedOwed}**.
- **Net Position:** ${
            net >= 0 
              ? `You are **owed ${formattedNet}** overall. You have contributed more than your share!` 
              : `You **owe ${formattedNet}** overall. You consumed more than you contributed.`
          }

#### 📊 Spend Breakdown & Recommendations:
`;
          // Find largest category
          if (categories.length > 0) {
            explanationText += `- **Group Top Category:** **${categories[0].category}** represents the highest group expenditure at **${formatCurrency(categories[0].total)}**.\n`;
          }

          // Suggest actions
          const others = members.filter((m) => m.user?.id !== user?.id);
          if (others.length > 0) {
            explanationText += `\n#### 💡 Actionable Advice:\n`;
            if (net < 0) {
              explanationText += `- Consider using the **"Settle Up"** tab to pay off your share. Simplifying payments helps maintain positive group dynamics.\n`;
            } else {
              explanationText += `- You are in credit! Let other members know they can settle up with you when they verify their statements.\n`;
            }
          }
        }

        setAiReport(explanationText);
      } catch (err) {
        toast.error('AI analysis encountered an error');
      } finally {
        setAiLoading(false);
      }
    }, 1200);
  };

  const handleExportPDF = () => {
    toast.success('Exporting PDF... Download will start shortly.');
    // Simulated trigger
    window.open(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/groups/${groupId}/reports/export/pdf`, '_blank');
  };

  const handleExportExcel = () => {
    toast.success('Exporting Excel... Download will start shortly.');
    // Simulated trigger
    window.open(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/groups/${groupId}/reports/export/excel`, '_blank');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-24 rounded-2xl bg-muted animate-pulse" />
          ))}
        </div>
        <div className="h-96 rounded-2xl bg-muted animate-pulse" />
      </div>
    );
  }

  const categoryChartData = categories.map((cat) => ({
    name: cat.category,
    value: parseFloat(cat.total),
  }));

  const memberChartData = members.map((mem) => ({
    name: mem.user?.name,
    Paid: parseFloat(mem.totalPaid),
    Consumed: parseFloat(mem.totalOwed),
  }));

  const monthlyChartData = monthly.map((mon) => ({
    name: mon.month,
    Amount: parseFloat(mon.total),
  }));

  return (
    <div className="space-y-6">
      {/* Header toolbar */}
      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-border/40 pb-4">
        <div>
          <h1 className="text-xl font-bold">Group Analytics & Reports</h1>
          <p className="text-sm text-muted-foreground">Visual spend breakdowns and audit summaries.</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleExportPDF} size="xs" variant="outline" className="gap-1.5">
            <Download className="w-3.5 h-3.5" /> PDF
          </Button>
          <Button onClick={handleExportExcel} size="xs" variant="outline" className="gap-1.5">
            <Download className="w-3.5 h-3.5" /> Excel
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-card/50 border border-border/80 p-5 rounded-2xl flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Total Group Spend</p>
            <p className="text-2xl font-bold text-foreground mt-1">{formatCurrency(summary?.totalAmount || 0)}</p>
            <p className="text-[10px] text-muted-foreground mt-1">Across {summary?.totalExpenses} recorded bills</p>
          </div>
          <div className="w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center text-primary">
            <TrendingUp className="w-6 h-6" />
          </div>
        </Card>

        <Card className="bg-card/50 border border-border/80 p-5 rounded-2xl flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Avg Per Person</p>
            <p className="text-2xl font-bold text-foreground mt-1">
              {formatCurrency(summary?.memberCount > 0 ? (summary?.totalAmount || 0) / summary.memberCount : 0)}
            </p>
            <p className="text-[10px] text-muted-foreground mt-1">Divided among {summary?.memberCount} members</p>
          </div>
          <div className="w-12 h-12 bg-emerald-500/10 rounded-2xl flex items-center justify-center text-emerald-500">
            <BarChart3 className="w-6 h-6" />
          </div>
        </Card>

        <Card className="bg-card/50 border border-border/80 p-5 rounded-2xl flex items-center justify-between">
          <div>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-wider">Settled Payments</p>
            <p className="text-2xl font-bold text-foreground mt-1">{summary?.settledCount || 0}</p>
            <p className="text-[10px] text-muted-foreground mt-1">Committed transactions in database</p>
          </div>
          <div className="w-12 h-12 bg-purple-500/10 rounded-2xl flex items-center justify-center text-purple-500">
            <CheckCircle className="w-6 h-6" />
          </div>
        </Card>
      </div>

      {/* AI Assistant Section */}
      <Card className="border border-border/80 shadow-md bg-gradient-to-r from-primary/5 via-purple-500/5 to-pink-500/5 rounded-2xl overflow-hidden">
        <CardContent className="p-6 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 bg-primary/20 rounded-xl flex items-center justify-center text-primary">
                <Sparkles className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <h3 className="font-bold text-foreground">AI Balance Explainer</h3>
                <p className="text-xs text-muted-foreground">Get natural-language audit insights regarding your spending and balances.</p>
              </div>
            </div>
            <Button onClick={handleGenerateAIExplanation} isLoading={aiLoading} size="sm" className="shadow-lg">
              Analyze with AI
            </Button>
          </div>

          {aiReport && (
            <div className="p-4 rounded-xl bg-card border border-border/80 text-sm leading-relaxed text-foreground animate-slide-up whitespace-pre-line font-medium">
              {aiReport}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Visual Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Member-wise bar chart */}
        <Card className="border border-border/80 shadow-md bg-card/60 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-border/40 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-primary" />
            <h3 className="font-bold">Member Comparison (Paid vs Owed)</h3>
          </div>
          <CardContent className="p-5">
            {memberChartData.length === 0 ? (
              <p className="text-center py-20 text-muted-foreground text-sm">No member data to display.</p>
            ) : (
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={memberChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" stroke="#888888" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#888888" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
                    <Legend iconType="circle" />
                    <Bar dataKey="Paid" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Consumed" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Category breakdown pie chart */}
        <Card className="border border-border/80 shadow-md bg-card/60 rounded-2xl overflow-hidden">
          <div className="p-5 border-b border-border/40 flex items-center gap-2">
            <PieChartIcon className="w-5 h-5 text-primary" />
            <h3 className="font-bold">Category Distribution</h3>
          </div>
          <CardContent className="p-5 flex flex-col sm:flex-row items-center justify-center gap-6">
            {categoryChartData.length === 0 ? (
              <p className="text-center py-20 text-muted-foreground text-sm">No category data to display.</p>
            ) : (
              <>
                <div className="h-60 w-60 flex-shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="value"
                      >
                        {categoryChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => `${val.toLocaleString()} INR`} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex-1 space-y-2.5 max-h-60 overflow-y-auto pr-2">
                  {categoryChartData.map((item, idx) => (
                    <div key={item.name} className="flex items-center justify-between text-xs font-semibold">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                        <span className="text-foreground">{item.name}</span>
                      </div>
                      <span className="text-muted-foreground">{formatCurrency(item.value)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Monthly spend line chart */}
        <Card className="border border-border/80 shadow-md bg-card/60 rounded-2xl overflow-hidden lg:col-span-2">
          <div className="p-5 border-b border-border/40 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            <h3 className="font-bold">Monthly Spending Trend</h3>
          </div>
          <CardContent className="p-5">
            {monthlyChartData.length === 0 ? (
              <p className="text-center py-20 text-muted-foreground text-sm">No historical monthly data to display.</p>
            ) : (
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthlyChartData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" stroke="#888888" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="#888888" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip />
                    <Line type="monotone" dataKey="Amount" stroke="#3b82f6" strokeWidth={3} dot={{ fill: '#3b82f6', r: 4 }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
