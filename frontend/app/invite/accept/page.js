'use client';
// app/invite/accept/page.js
import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useSelector, useDispatch } from 'react-redux';
import api from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { toast } from '@/components/ui/Toaster';
import { fetchGroups } from '@/store/slices/groupSlice';

function AcceptInviteContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const dispatch = useDispatch();
  const token = searchParams.get('token');
  const { user, isAuthenticated } = useSelector((s) => s.auth);

  const [status, setStatus] = useState('loading'); // 'loading' | 'prompt' | 'success' | 'error'
  const [groupInfo, setGroupInfo] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setErrorMessage('Missing invitation token.');
      return;
    }

    if (!isAuthenticated) {
      setStatus('prompt');
      return;
    }

    const accept = async () => {
      try {
        const { data } = await api.get(`/groups/invitations/${token}/accept`);
        setGroupInfo(data.data);
        setStatus('success');
        toast.success(data.message || 'Joined group successfully!');
        
        // Refresh group list in Redux
        dispatch(fetchGroups());
        
        // Redirect after a short delay
        setTimeout(() => {
          router.push(`/dashboard/dashboard/groups/${data.data.id}`);
        }, 2000);
      } catch (err) {
        setStatus('error');
        setErrorMessage(err.response?.data?.message || 'Failed to accept invitation. The link may be invalid, expired, or sent to a different email.');
      }
    };

    accept();
  }, [token, isAuthenticated, router, dispatch]);

  const handleRedirectLogin = () => {
    router.push(`/login?redirect=/invite/accept?token=${token}`);
  };

  return (
    <Card className="w-full max-w-md bg-card/85 backdrop-blur-md border border-border/80 shadow-2xl p-6 rounded-3xl text-center space-y-6 animate-fade-in z-10">
      {status === 'loading' && (
        <div className="space-y-4 py-4">
          <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto" />
          <h2 className="text-2xl font-bold">Joining Group</h2>
          <p className="text-muted-foreground text-sm">Please wait while we process your invitation...</p>
        </div>
      )}

      {status === 'prompt' && (
        <div className="space-y-5 py-4">
          <div className="w-16 h-16 bg-primary/10 border border-primary/30 rounded-2xl flex items-center justify-center mx-auto text-primary">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
            </svg>
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold">You&apos;ve Been Invited!</h2>
            <p className="text-muted-foreground text-sm">
              You need to log in or create an account to accept this group invitation.
            </p>
          </div>
          <Button onClick={handleRedirectLogin} className="w-full">
            Log In to Accept
          </Button>
        </div>
      )}

      {status === 'success' && (
        <div className="space-y-5 py-4">
          <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-center mx-auto text-emerald-500">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold">Welcome to {groupInfo?.name || 'Group'}!</h2>
            <p className="text-emerald-500 font-semibold text-sm">Successfully Joined</p>
            <p className="text-muted-foreground text-xs">Redirecting you to the group dashboard...</p>
          </div>
        </div>
      )}

      {status === 'error' && (
        <div className="space-y-5 py-4">
          <div className="w-16 h-16 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center justify-center mx-auto text-red-500">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold">Invitation Error</h2>
            <p className="text-red-400 text-sm">{errorMessage}</p>
          </div>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={() => router.push('/dashboard/dashboard')} className="flex-1">
              Go to Dashboard
            </Button>
            <Button onClick={handleRedirectLogin} className="flex-1">
              Log In
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

export default function AcceptInvitePage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4 relative overflow-hidden">
      {/* Background Glows */}
      <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full bg-primary/10 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-96 h-96 rounded-full bg-purple-500/10 blur-[120px] pointer-events-none" />

      <Suspense fallback={
        <div className="w-full max-w-md bg-card/80 backdrop-blur-md border border-border p-8 rounded-3xl shadow-2xl text-center space-y-4">
          <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto" />
          <h2 className="text-2xl font-bold">Loading</h2>
        </div>
      }>
        <AcceptInviteContent />
      </Suspense>
    </div>
  );
}
