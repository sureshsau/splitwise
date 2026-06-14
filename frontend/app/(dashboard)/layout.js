'use client';
// app/(dashboard)/layout.js
import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useRouter } from 'next/navigation';
import { fetchCurrentUser } from '@/store/slices/authSlice';
import { fetchGroups } from '@/store/slices/groupSlice';
import { fetchNotifications } from '@/store/slices/notificationSlice';
import { Sidebar } from '@/components/layout/Sidebar';
import { Header } from '@/components/layout/Header';
import { cn } from '@/lib/utils';
import { usePathname } from 'next/navigation';

function getPageTitle(pathname) {
  if (pathname === '/dashboard') return 'Dashboard';
  if (pathname.startsWith('/dashboard/groups/new')) return 'Create Group';
  if (pathname.includes('/expenses')) return 'Expenses';
  if (pathname.includes('/settlements')) return 'Settlements';
  if (pathname.includes('/import')) return 'CSV Import';
  if (pathname.includes('/chat')) return 'Group Chat';
  if (pathname.includes('/members')) return 'Members';
  if (pathname.includes('/reports')) return 'Reports';
  if (pathname.includes('/audit')) return 'Audit Logs';
  if (pathname.startsWith('/dashboard/groups')) return 'Groups';
  if (pathname.startsWith('/dashboard/notifications')) return 'Notifications';
  return 'SplitWise';
}

export default function DashboardLayout({ children }) {
  const dispatch = useDispatch();
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isInitialized } = useSelector((s) => s.auth);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    dispatch(fetchCurrentUser());
    dispatch(fetchGroups());
    dispatch(fetchNotifications());
  }, [dispatch]);

  useEffect(() => {
    if (isInitialized && !isAuthenticated) {
      router.push('/login');
    }
  }, [isInitialized, isAuthenticated, router]);

  if (!isInitialized) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-2xl gradient-brand flex items-center justify-center shadow-lg animate-pulse">
            <span className="text-white text-xl">💸</span>
          </div>
          <div className="flex gap-1">
            {[0,1,2].map((i) => (
              <div key={i} className="w-2 h-2 rounded-full bg-primary animate-bounce"
                style={{ animationDelay: `${i * 0.15}s` }} />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return null;

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop Sidebar */}
      <div className="hidden lg:block flex-shrink-0">
        <div className="sticky top-0 h-screen">
          <Sidebar />
        </div>
      </div>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="fixed inset-y-0 left-0 z-50 lg:hidden">
            <Sidebar onClose={() => setSidebarOpen(false)} />
          </div>
        </>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          title={getPageTitle(pathname)}
          onMenuClick={() => setSidebarOpen(true)}
        />
        <main className="flex-1 overflow-auto p-4 md:p-6 animate-fade-in">
          {children}
        </main>
      </div>
    </div>
  );
}
