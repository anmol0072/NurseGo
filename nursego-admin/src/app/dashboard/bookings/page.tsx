'use client';
import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { adminFetch } from '@/lib/api';

export default function BookingsAndTelehealthPage() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [consults, setConsults] = useState<any[]>([]);
  const [tab, setTab] = useState<'bookings' | 'telehealth'>('bookings');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      adminFetch('/api/admin/bookings').then((r) => r.json()),
      adminFetch('/api/admin/telehealth').then((r) => r.json()),
    ])
      .then(([bData, tData]) => {
        if (bData.success) setBookings(bData.data || []);
        if (tData.success) setConsults(tData.data || []);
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
    <div className="max-w-7xl mx-auto">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-slate-900">Bookings & Telehealth</h1>
        <p className="text-slate-500 mt-1">Real-time view of all home visits and nurse telehealth consultations</p>
      </div>

      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setTab('bookings')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold ${
            tab === 'bookings' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          Home Bookings ({bookings.length})
        </button>
        <button
          onClick={() => setTab('telehealth')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold ${
            tab === 'telehealth' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          Telehealth Requests ({consults.length})
        </button>
      </div>

      {tab === 'bookings' ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Service & Date</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Patient</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Nurse</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Amount & Payment</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    No bookings in database yet.
                  </td>
                </tr>
              ) : (
                bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-900">{b.service?.name || 'Service'}</div>
                      <div className="text-xs text-slate-500">{new Date(b.createdAt).toLocaleString()}</div>
                      {b.address && <div className="text-xs text-slate-400 truncate max-w-xs">{b.address}</div>}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-700">
                      <div>{b.patient?.name || 'Guest'}</div>
                      <div className="text-xs text-slate-500">{b.patient?.phone || b.patient?.email}</div>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-700">
                      {b.nurse ? b.nurse.name : <span className="text-slate-400">Unassigned</span>}
                    </td>
                    <td className="px-5 py-4 text-sm">
                      <div className="font-bold text-slate-900">₹{Number(b.totalAmount || 0).toFixed(2)}</div>
                      <div className="text-xs text-slate-500">{b.paymentMethod} • {b.paymentStatus}</div>
                    </td>
                    <td className="px-5 py-4 text-xs font-semibold">
                      <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">{b.status}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Slot & Patient</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Symptoms</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Assigned Nurse</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Advice</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {consults.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    No telehealth consultation requests yet.
                  </td>
                </tr>
              ) : (
                consults.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-slate-900">{c.patient?.name || 'Patient'}</div>
                      <div className="text-xs text-slate-500">{c.preferredDate} • {c.preferredSlot}</div>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-700 max-w-xs">{c.symptoms}</td>
                    <td className="px-5 py-4 text-sm text-slate-700">{c.nurse?.name || 'Waiting'}</td>
                    <td className="px-5 py-4 text-xs text-slate-600 max-w-xs">{c.advice || '—'}</td>
                    <td className="px-5 py-4 text-xs font-semibold">
                      <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">{c.status}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
