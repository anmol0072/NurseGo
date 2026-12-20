'use client';
import { useState, useEffect } from 'react';
import { Loader2, Pencil, Trash2 } from 'lucide-react';
import { adminFetch } from '@/lib/api';

export default function BookingsAndTelehealthPage() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [consults, setConsults] = useState<any[]>([]);
  const [nurses, setNurses] = useState<any[]>([]);
  const [tab, setTab] = useState<'bookings' | 'telehealth'>('bookings');
  const [loading, setLoading] = useState(true);
  const [editingBooking, setEditingBooking] = useState<any | null>(null);
  const [editingConsult, setEditingConsult] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);

  const loadAll = async () => {
    try {
      const [bData, tData, nData] = await Promise.all([
        adminFetch('/api/admin/bookings').then((r) => r.json()),
        adminFetch('/api/admin/telehealth').then((r) => r.json()),
        adminFetch('/api/admin/nurses').then((r) => r.json()),
      ]);
      if (bData.success) setBookings(bData.data || []);
      if (tData.success) setConsults(tData.data || []);
      if (nData.success) setNurses(nData.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBooking) return;
    setSaving(true);
    try {
      const res = await adminFetch(`/api/admin/bookings/${editingBooking.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: editingBooking.status,
          paymentStatus: editingBooking.paymentStatus,
          nurseId: editingBooking.nurseId || null,
          totalAmount: Number(editingBooking.totalAmount || 0),
        }),
      });
      const data = await res.json();
      if (data.success) {
        setEditingBooking(null);
        await loadAll();
      } else {
        alert(data.message || 'Failed to update booking');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBooking = async (id: string) => {
    if (!confirm('Permanently delete this booking?')) return;
    const res = await adminFetch(`/api/admin/bookings/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) loadAll();
    else alert(data.message || 'Delete failed');
  };

  const handleSaveConsult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingConsult) return;
    setSaving(true);
    try {
      const res = await adminFetch(`/api/admin/telehealth/${editingConsult.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: editingConsult.status,
          nurseId: editingConsult.nurseId || null,
          advice: editingConsult.advice || '',
          nurseNotes: editingConsult.nurseNotes || '',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setEditingConsult(null);
        await loadAll();
      } else {
        alert(data.message || 'Failed to update consultation');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConsult = async (id: string) => {
    if (!confirm('Permanently delete this telehealth request?')) return;
    const res = await adminFetch(`/api/admin/telehealth/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) loadAll();
    else alert(data.message || 'Delete failed');
  };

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
        <h1 className="text-3xl font-bold text-slate-900">Bookings &amp; Telehealth Moderation</h1>
        <p className="text-slate-500 mt-1">Assign nurses, update status/payments, edit telehealth advice, or delete bookings</p>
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
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Service &amp; Date</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Patient</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Nurse</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Amount &amp; Payment</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Status</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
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
                    <td className="px-5 py-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => setEditingBooking({ ...b, nurseId: b.nurseId || b.nurse?.id || '' })}
                        className="inline-flex items-center px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                      >
                        <Pencil className="w-3.5 h-3.5 mr-1" /> Manage
                      </button>
                      <button
                        onClick={() => handleDeleteBooking(b.id)}
                        className="inline-flex items-center px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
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
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Slot &amp; Patient</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Symptoms</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Assigned Nurse</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Advice</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Status</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {consults.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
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
                    <td className="px-5 py-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => setEditingConsult({ ...c, nurseId: c.nurseId || c.nurse?.id || '' })}
                        className="inline-flex items-center px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                      >
                        <Pencil className="w-3.5 h-3.5 mr-1" /> Manage
                      </button>
                      <button
                        onClick={() => handleDeleteConsult(c.id)}
                        className="inline-flex items-center px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {editingBooking && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSaveBooking} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-3">
            <h2 className="text-xl font-bold text-slate-900">Manage Home Booking</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Booking Status</label>
              <select
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
                value={editingBooking.status}
                onChange={(e) => setEditingBooking({ ...editingBooking, status: e.target.value })}
              >
                <option value="PENDING">PENDING</option>
                <option value="ACCEPTED">ACCEPTED</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Status</label>
              <select
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
                value={editingBooking.paymentStatus}
                onChange={(e) => setEditingBooking({ ...editingBooking, paymentStatus: e.target.value })}
              >
                <option value="PENDING">PENDING</option>
                <option value="SUCCESS">SUCCESS</option>
                <option value="FAILED">FAILED</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Assign Nurse</label>
              <select
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
                value={editingBooking.nurseId || ''}
                onChange={(e) => setEditingBooking({ ...editingBooking, nurseId: e.target.value })}
              >
                <option value="">Unassigned</option>
                {nurses.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name || n.email || n.phone} {n.isVerified ? '(Verified)' : '(Pending)'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Total Amount (₹)</label>
              <input
                type="number"
                step="0.01"
                className="w-full px-3 py-2 border rounded-lg text-sm"
                value={editingBooking.totalAmount ?? 0}
                onChange={(e) => setEditingBooking({ ...editingBooking, totalAmount: e.target.value })}
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingBooking(null)}
                className="flex-1 py-2.5 bg-slate-100 rounded-lg text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" disabled={saving} className="flex-1 py-2.5 bg-blue-600 rounded-lg text-sm font-semibold text-white">
                {saving ? 'Saving...' : 'Save Booking'}
              </button>
            </div>
          </form>
        </div>
      )}

      {editingConsult && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSaveConsult} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-3">
            <h2 className="text-xl font-bold text-slate-900">Manage Telehealth Consult</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Status</label>
              <select
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
                value={editingConsult.status}
                onChange={(e) => setEditingConsult({ ...editingConsult, status: e.target.value })}
              >
                <option value="PENDING">PENDING</option>
                <option value="ACCEPTED">ACCEPTED</option>
                <option value="IN_CALL">IN_CALL</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="CANCELLED">CANCELLED</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Assign Nurse</label>
              <select
                className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
                value={editingConsult.nurseId || ''}
                onChange={(e) => setEditingConsult({ ...editingConsult, nurseId: e.target.value })}
              >
                <option value="">Waiting / Unassigned</option>
                {nurses.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.name || n.email || n.phone}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Clinical Advice</label>
              <textarea
                rows={3}
                className="w-full px-3 py-2 border rounded-lg text-sm"
                value={editingConsult.advice || ''}
                onChange={(e) => setEditingConsult({ ...editingConsult, advice: e.target.value })}
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingConsult(null)}
                className="flex-1 py-2.5 bg-slate-100 rounded-lg text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" disabled={saving} className="flex-1 py-2.5 bg-blue-600 rounded-lg text-sm font-semibold text-white">
                {saving ? 'Saving...' : 'Save Consult'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
