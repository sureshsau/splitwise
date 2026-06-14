'use client';
// app/(auth)/register/page.js
import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { registerUser } from '@/store/slices/authSlice';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { toast } from '@/components/ui/Toaster';
import { Wallet, Eye, EyeOff, CheckCircle, XCircle } from 'lucide-react';

function PasswordStrength({ password }) {
  const checks = [
    { label: '8+ characters', ok: password.length >= 8 },
    { label: 'Uppercase letter', ok: /[A-Z]/.test(password) },
    { label: 'Number', ok: /[0-9]/.test(password) },
    { label: 'Special character', ok: /[!@#$%^&*]/.test(password) },
  ];
  return (
    <div className="grid grid-cols-2 gap-1 mt-2">
      {checks.map(({ label, ok }) => (
        <div key={label} className={`flex items-center gap-1 text-xs ${ok ? 'text-emerald-500' : 'text-muted-foreground'}`}>
          {ok ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
          {label}
        </div>
      ))}
    </div>
  );
}

export default function RegisterPage() {
  const dispatch = useDispatch();
  const router = useRouter();
  const { isLoading } = useSelector((s) => s.auth);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const result = await dispatch(registerUser(form));
    if (registerUser.fulfilled.match(result)) {
      setSuccess(true);
    } else {
      toast.error(result.payload || 'Registration failed');
    }
  };

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-8">
        <div className="text-center max-w-md">
          <div className="w-20 h-20 bg-emerald-500/10 rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-10 h-10 text-emerald-500" />
          </div>
          <h2 className="text-3xl font-bold mb-3">Check your email! 📧</h2>
          <p className="text-muted-foreground mb-6">
            We&apos;ve sent a verification link to <strong>{form.email}</strong>.
            Click the link to activate your account.
          </p>
          <Link href="/login" className="btn-primary inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-white font-semibold gradient-brand">
            Go to Login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-8">
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-9 h-9 rounded-xl gradient-brand flex items-center justify-center">
            <Wallet className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-xl">SplitWise</span>
        </div>

        <h2 className="text-3xl font-bold mb-2">Create your account</h2>
        <p className="text-muted-foreground mb-8">Start splitting expenses with your groups</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Full name" placeholder="Suresh Kumar" value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <Input label="Email address" type="email" placeholder="you@example.com"
            value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <div>
            <Input
              label="Password"
              type={showPw ? 'text' : 'password'}
              placeholder="Create a strong password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
              rightIcon={
                <button type="button" onClick={() => setShowPw(!showPw)}>
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
            />
            {form.password && <PasswordStrength password={form.password} />}
          </div>

          <Button type="submit" isLoading={isLoading} className="w-full" size="lg">
            Create Account
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground mt-6">
          Already have an account?{' '}
          <Link href="/login" className="text-primary font-semibold hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
