'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, ShieldCheck, CalendarCheck, IndianRupee, Settings, Loader2, Video } from 'lucide-react';
import { adminFetch } from '@/lib/api';

interface OverviewStats {
  totalPatients: number;
  totalNurses: number;
  pendingNurses: number;
  verifiedNurses: number;
  totalBookings: number;
  completedBookings: number;
  pendingTelehealth: number;
  totalServices: number;
  totalRevenue: number;
}

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminFetch('/api/admin/overview')
      .then((res) => res.json())
      .then((data) => {
        if (data.success) setStats(data.data);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900">Platform Overview</h1>
        <p className="text-slate-500 mt-1">Live PostgreSQL database metrics across NurseGo</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Link href="/dashboard/patients" className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:border-blue-300 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-slate-500">Registered Patients</span>
            <Users className="w-5 h-5 text-blue-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900">{stats?.totalPatients ?? 0}</div>
        </Link>

        <Link href="/dashboard/nurses" className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:border-blue-300 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-slate-500">Nurses (Verified / Pending)</span>
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900">
            {stats?.verifiedNurses ?? 0}{' '}
            <span className="text-base font-semibold text-amber-600">({stats?.pendingNurses ?? 0} pending)</span>
          </div>
        </Link>

        <Link href="/dashboard/bookings" className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:border-blue-300 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-slate-500">Bookings (Total / Done)</span>
            <CalendarCheck className="w-5 h-5 text-indigo-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900">
            {stats?.totalBookings ?? 0}{' '}
            <span className="text-base font-semibold text-emerald-600">({stats?.completedBookings ?? 0} completed)</span>
          </div>
        </Link>

        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-slate-500">Total Booking Volume</span>
            <IndianRupee className="w-5 h-5 text-green-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900">
            ₹{Number(stats?.totalRevenue ?? 0).toLocaleString()}
          </div>
        </div>

        <Link href="/dashboard/bookings" className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:border-blue-300 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-slate-500">Pending Telehealth</span>
            <Video className="w-5 h-5 text-purple-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900">{stats?.pendingTelehealth ?? 0}</div>
        </Link>

        <Link href="/dashboard/services" className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm hover:border-blue-300 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-semibold text-slate-500">Active Services</span>
            <Settings className="w-5 h-5 text-slate-600" />
          </div>
          <div className="text-3xl font-extrabold text-slate-900">{stats?.totalServices ?? 0}</div>
        </Link>
      </div>
    </div>
  );
}
