'use client';
import { useState, useEffect } from 'react';
import { Loader2, Pencil, Search, Ban, CheckCircle, Trash2 } from 'lucide-react';
import { adminFetch } from '@/lib/api';

interface Patient {
  id: string;
  role: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  uhid: string | null;
  bloodType: string | null;
  allergies: string | null;
  weight: string | null;
  isSubscribed: boolean;
  isBlacklisted?: boolean;
  walletBalance: number;
  createdAt: string;
  _count?: { patientBookings: number; patientConsults: number; documents: number };
}

export default function PatientsDatabasePage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Patient | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchPatients = async () => {
    try {
      const res = await adminFetch('/api/admin/patients');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setPatients(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch patients:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setBusyId(editing.id);
    try {
      const res = await adminFetch(`/api/admin/users/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editing.name,
          email: editing.email,
          phone: editing.phone,
          role: editing.role,
          walletBalance: editing.walletBalance,
          isSubscribed: editing.isSubscribed,
          isBlacklisted: Boolean(editing.isBlacklisted),
          bloodType: editing.bloodType,
          allergies: editing.allergies,
          weight: editing.weight,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setEditing(null);
        await fetchPatients();
      } else {
        alert(data.message || 'Update failed');
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleSuspend = async (p: Patient) => {
    setBusyId(p.id);
    try {
      const res = await adminFetch(`/api/admin/users/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isBlacklisted: !p.isBlacklisted }),
      });
      if (res.ok) await fetchPatients();
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (p: Patient) => {
    if (!confirm(`Permanently delete patient ${p.name || p.email || p.phone || p.id}? Their bookings & records will also be deleted.`)) {
      return;
    }
    setBusyId(p.id);
    try {
      const res = await adminFetch(`/api/admin/users/${p.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        await fetchPatients();
      } else {
        alert(data.message || 'Delete failed');
      }
    } finally {
      setBusyId(null);
    }
  };

  const filtered = patients.filter((p) => {
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      (p.name || '').toLowerCase().includes(q) ||
      (p.email || '').toLowerCase().includes(q) ||
      (p.phone || '').toLowerCase().includes(q) ||
      (p.uhid || '').toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Patients Database</h1>
          <p className="text-slate-500 mt-1">Manage patients, Care+ plans, wallet balances, suspensions &amp; account deletion</p>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, email, UHID..."
            className="pl-9 pr-4 py-2 border border-slate-300 rounded-lg bg-white text-sm w-64"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Patient &amp; Contact</th>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">UHID / Medical</th>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Wallet &amp; Care+</th>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Activity &amp; Status</th>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase text-right">Moderate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                  No patients found.
                </td>
              </tr>
            ) : (
              filtered.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-5 py-4">
                    <div className="font-semibold text-slate-900">{p.name || 'Unnamed'}</div>
                    <div className="text-xs text-slate-500">{p.email || 'No email'}</div>
                    <div className="text-xs text-slate-500">{p.phone || 'No phone'}</div>
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-600">
                    <div className="font-semibold text-slate-800">{p.uhid || '—'}</div>
                    <div>Blood: {p.bloodType || '—'} • Wt: {p.weight || '—'}</div>
                  </td>
                  <td className="px-5 py-4 text-sm">
                    <div className="font-bold text-slate-900">₹{Number(p.walletBalance || 0).toFixed(2)}</div>
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold ${
                        p.isSubscribed ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {p.isSubscribed ? 'Care+ Active' : 'Standard'}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-600 space-y-1">
                    <div>{p._count?.patientBookings ?? 0} bookings • {p._count?.patientConsults ?? 0} telehealth</div>
                    <div>
                      {p.isBlacklisted ? (
                        <span className="inline-flex px-2 py-0.5 rounded-full font-semibold bg-red-100 text-red-700">Suspended</span>
                      ) : (
                        <span className="inline-flex px-2 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-700">Active</span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      onClick={() => setEditing(p)}
                      className="inline-flex items-center px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                    >
                      <Pencil className="w-3.5 h-3.5 mr-1" />
                      Edit
                    </button>
                    <button
                      onClick={() => handleToggleSuspend(p)}
                      disabled={busyId === p.id}
                      className={`inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg ${
                        p.isBlacklisted
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                      }`}
                    >
                      {p.isBlacklisted ? (
                        <>
                          <CheckCircle className="w-3.5 h-3.5 mr-1" /> Unsuspend
                        </>
                      ) : (
                        <>
                          <Ban className="w-3.5 h-3.5 mr-1" /> Suspend
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => handleDelete(p)}
                      disabled={busyId === p.id}
                      className="inline-flex items-center px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg"
                      title="Delete Patient"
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

      {editing && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSave} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-3">
            <h2 className="text-xl font-bold text-slate-900">Edit &amp; Moderate User</h2>
            <input
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Name"
              value={editing.name || ''}
              onChange={(e) => setEditing({ ...editing, name: e.target.value })}
            />
            <input
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Email"
              value={editing.email || ''}
              onChange={(e) => setEditing({ ...editing, email: e.target.value })}
            />
            <input
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Phone"
              value={editing.phone || ''}
              onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Wallet Balance (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                  value={editing.walletBalance ?? 0}
                  onChange={(e) => setEditing({ ...editing, walletBalance: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Account Role</label>
                <select
                  className="w-full px-3 py-2 border rounded-lg text-sm bg-white"
                  value={editing.role || 'PATIENT'}
                  onChange={(e) => setEditing({ ...editing, role: e.target.value })}
                >
                  <option value="PATIENT">PATIENT</option>
                  <option value="NURSE">NURSE</option>
                </select>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={editing.isSubscribed}
                onChange={(e) => setEditing({ ...editing, isSubscribed: e.target.checked })}
              />
              Care+ Subscription Active
            </label>
            <label className="flex items-center gap-2 text-sm font-medium text-red-700">
              <input
                type="checkbox"
                checked={Boolean(editing.isBlacklisted)}
                onChange={(e) => setEditing({ ...editing, isBlacklisted: e.target.checked })}
              />
              Suspend / Block Account
            </label>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex-1 py-2.5 bg-slate-100 rounded-lg text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="flex-1 py-2.5 bg-blue-600 rounded-lg text-sm font-semibold text-white">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
