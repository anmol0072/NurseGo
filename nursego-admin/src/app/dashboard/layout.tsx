'use client';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Settings, Activity, Users, ShieldCheck, ShieldAlert, CalendarCheck, LogOut, LayoutDashboard } from 'lucide-react';
import { clearAdminToken, getAdminToken } from '@/lib/api';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { href: '/dashboard/nurses', label: 'Nurses & Approvals', icon: ShieldCheck },
  { href: '/dashboard/patients', label: 'Patients Database', icon: Users },
  { href: '/dashboard/bookings', label: 'Bookings & Telehealth', icon: CalendarCheck },
  { href: '/dashboard/services', label: 'Services & Pricing', icon: Settings },
  { href: '/dashboard/moderation', label: 'Reviews & Docs', icon: ShieldAlert },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    if (!getAdminToken()) {
      router.replace('/');
    } else {
      setAuthorized(true);
    }
  }, [router]);

  const handleLogout = () => {
    clearAdminToken();
    router.replace('/');
  };

  if (!authorized) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50 text-slate-500">
        Checking admin session...
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="w-64 bg-white border-r border-slate-200 flex flex-col shrink-0">
        <div className="p-6 border-b border-slate-200 flex items-center gap-2">
          <Activity className="w-6 h-6 text-blue-600" />
          <h2 className="text-xl font-bold text-slate-900">NurseGo Admin</h2>
        </div>
        <nav className="flex-1 p-4 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? 'bg-blue-50 text-blue-700 font-semibold'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-5 h-5 mr-3" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-slate-200">
          <button
            onClick={handleLogout}
            className="flex items-center w-full px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4 mr-3" />
            Sign Out
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-auto p-8">{children}</main>
    </div>
  );
}
