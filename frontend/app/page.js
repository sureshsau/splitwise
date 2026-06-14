'use client';
// app/page.js
import Link from 'next/link';
import { Sparkles, ArrowRight, ShieldCheck, MessageSquareText, FileSpreadsheet, RefreshCw, Landmark, Bot } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground relative overflow-hidden flex flex-col justify-between">
      {/* Background Glows */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-primary/10 blur-[150px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-[500px] h-[500px] rounded-full bg-purple-500/10 blur-[150px] pointer-events-none" />

      {/* Header */}
      <header className="border-b border-border/40 backdrop-blur-md bg-background/50 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-purple-600 flex items-center justify-center text-white font-bold text-sm shadow-md">
              S
            </div>
            <span className="font-bold tracking-tight text-lg bg-clip-text text-transparent bg-gradient-to-r from-foreground to-foreground/80">
              SplitWise Pro
            </span>
          </div>

          <div className="flex items-center gap-4">
            <Link href="/login">
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Link href="/register">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col justify-center max-w-5xl mx-auto px-6 py-16 space-y-16 z-10">
        <div className="text-center space-y-6 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-xs font-semibold text-primary animate-pulse">
            <Sparkles className="w-3.5 h-3.5" /> Next-Gen Expense Sharing
          </div>
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-none bg-clip-text text-transparent bg-gradient-to-b from-foreground to-muted-foreground">
            Simplify Group Expenses, Elevated with AI.
          </h1>
          <p className="text-muted-foreground text-base sm:text-xl max-w-xl mx-auto leading-relaxed">
            A next-generation shared expense management platform combining traditional splits, WhatsApp-style group chat, AI balance audit logs, and automatic CSV importing.
          </p>

          <div className="flex gap-4 items-center justify-center pt-4">
            <Link href="/register">
              <Button size="lg" className="gap-2 shadow-xl hover:scale-105 transition-transform duration-300">
                Create Free Account <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-card/50 border border-border/80 p-6 rounded-2xl space-y-3 shadow-md hover:border-primary/30 transition-colors">
            <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
              <Bot className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-foreground">AI Balance Explainer</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Understand exact transactions behind your balances in plain English. No more math confusion.
            </p>
          </div>

          <div className="bg-card/50 border border-border/80 p-6 rounded-2xl space-y-3 shadow-md hover:border-primary/30 transition-colors">
            <div className="w-10 h-10 bg-purple-500/10 rounded-xl flex items-center justify-center text-purple-500">
              <MessageSquareText className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-foreground">WhatsApp Group Chat</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Real-time discussions and context threads directly beside your bill ledger and settlement updates.
            </p>
          </div>

          <div className="bg-card/50 border border-border/80 p-6 rounded-2xl space-y-3 shadow-md hover:border-primary/30 transition-colors">
            <div className="w-10 h-10 bg-emerald-500/10 rounded-xl flex items-center justify-center text-emerald-500">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-foreground">CSV Import Wizard</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Upload spreadsheets, resolve 10+ detected anomalies row-by-row in-memory, and commit with zero errors.
            </p>
          </div>

          <div className="bg-card/50 border border-border/80 p-6 rounded-2xl space-y-3 shadow-md hover:border-primary/30 transition-colors">
            <div className="w-10 h-10 bg-blue-500/10 rounded-xl flex items-center justify-center text-blue-500">
              <Landmark className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-foreground">Approval Workflow</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Manual payments require voter validations. Commit logs update balances immediately once fully approved.
            </p>
          </div>

          <div className="bg-card/50 border border-border/80 p-6 rounded-2xl space-y-3 shadow-md hover:border-primary/30 transition-colors">
            <div className="w-10 h-10 bg-amber-500/10 rounded-xl flex items-center justify-center text-amber-500">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-foreground">Immutable Auditing</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              A complete, read-only timeline traces every creation, edit, acceptance, role change, and deletion.
            </p>
          </div>

          <div className="bg-card/50 border border-border/80 p-6 rounded-2xl space-y-3 shadow-md hover:border-primary/30 transition-colors">
            <div className="w-10 h-10 bg-pink-500/10 rounded-xl flex items-center justify-center text-pink-500">
              <RefreshCw className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-foreground">Multi-Currency</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Support for multiple regional currencies with automatic calculated conversion based on standard rates.
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 py-8 text-center text-xs text-muted-foreground">
        <p>© 2026 SplitWise Pro. All rights reserved.</p>
      </footer>
    </div>
  );
}
