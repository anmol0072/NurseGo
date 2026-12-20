'use client';
import { useState, useEffect } from 'react';
import { ShieldCheck, Loader2, Pencil, Ban, CheckCircle, MapPin, Search } from 'lucide-react';
import { adminFetch } from '@/lib/api';

interface Nurse {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  incRegistrationNumber: string | null;
  experience: number | null;
  rating: number | null;
  skills: string | null;
  isVerified: boolean;
  isBlacklisted: boolean;
  currentLat: number | null;
  currentLng: number | null;
  createdAt: string;
  documents?: { id: string; type: string; url: string }[];
  _count?: { nurseBookings: number; nurseConsults: number };
}

export default function NursesDatabasePage() {
  const [nurses, setNurses] = useState<Nurse[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'pending' | 'all'>('pending');
  const [search, setSearch] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Nurse | null>(null);

  const fetchNurses = async () => {
    try {
      const res = await adminFetch('/api/admin/nurses');
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setNurses(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch nurses:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNurses();
  }, []);

  const handleApprove = async (id: string) => {
    setProcessingId(id);
    try {
      const res = await adminFetch(`/api/admin/nurses/${id}/verify`, { method: 'PUT' });
      const data = await res.json();
      if (data.success) {
        await fetchNurses();
      } else {
        alert(data.message || 'Failed to approve nurse');
      }
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleBlacklist = async (nurse: Nurse) => {
    setProcessingId(nurse.id);
    try {
      const res = await adminFetch(`/api/admin/nurses/${nurse.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ isBlacklisted: !nurse.isBlacklisted }),
      });
      if (res.ok) await fetchNurses();
    } finally {
      setProcessingId(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setProcessingId(editing.id);
    try {
      const res = await adminFetch(`/api/admin/users/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editing.name,
          email: editing.email,
          phone: editing.phone,
          incRegistrationNumber: editing.incRegistrationNumber,
          experience: editing.experience,
          skills: editing.skills,
          isVerified: editing.isVerified,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setEditing(null);
        await fetchNurses();
      } else {
        alert(data.message || 'Update failed');
      }
    } finally {
      setProcessingId(null);
    }
  };

  const filtered = nurses.filter((n) => {
    if (tab === 'pending' && n.isVerified) return false;
    const q = search.toLowerCase().trim();
    if (!q) return true;
    return (
      (n.name || '').toLowerCase().includes(q) ||
      (n.email || '').toLowerCase().includes(q) ||
      (n.phone || '').toLowerCase().includes(q) ||
      (n.incRegistrationNumber || '').toLowerCase().includes(q)
    );
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  const pendingCount = nurses.filter((n) => !n.isVerified).length;

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Nurses & Approvals</h1>
          <p className="text-slate-500 mt-1">Verify credentials, monitor live GPS, and edit nurse records</p>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, INC..."
            className="pl-9 pr-4 py-2 border border-slate-300 rounded-lg bg-white text-sm w-64"
          />
        </div>
      </div>

      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setTab('pending')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold ${
            tab === 'pending' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          Pending Approvals ({pendingCount})
        </button>
        <button
          onClick={() => setTab('all')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold ${
            tab === 'all' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          All Nurses Database ({nurses.length})
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Nurse & Contact</th>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">INC / Experience</th>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Skills & Docs</th>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Status / GPS</th>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                  No nurse records match this view.
                </td>
              </tr>
            ) : (
              filtered.map((nurse) => (
                <tr key={nurse.id} className="hover:bg-slate-50">
                  <td className="px-5 py-4">
                    <div className="font-semibold text-slate-900">{nurse.name || 'Unnamed Nurse'}</div>
                    <div className="text-xs text-slate-500">{nurse.email || 'No email'}</div>
                    <div className="text-xs text-slate-500">{nurse.phone || 'No phone'}</div>
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-700">
                    <div className="font-medium">{nurse.incRegistrationNumber || 'Not provided'}</div>
                    <div className="text-xs text-slate-500">
                      {nurse.experience ? `${nurse.experience} yrs` : '0 yrs'} • {nurse._count?.nurseBookings ?? 0} visits
                    </div>
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-600 max-w-xs">
                    <div className="truncate">{nurse.skills || 'Not listed'}</div>
                    {nurse.documents && nurse.documents.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {nurse.documents.map((doc) => (
                          <a
                            key={doc.id}
                            href={doc.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-blue-600 underline"
                          >
                            {doc.type}
                          </a>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-5 py-4 text-xs">
                    <div className="flex flex-col gap-1">
                      <span
                        className={`inline-flex items-center w-fit px-2.5 py-0.5 rounded-full font-semibold ${
                          nurse.isVerified ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                        }`}
                      >
                        {nurse.isVerified ? 'Verified' : 'Pending'}
                      </span>
                      {nurse.isBlacklisted && (
                        <span className="inline-flex w-fit px-2.5 py-0.5 rounded-full font-semibold bg-red-100 text-red-700">
                          Suspended
                        </span>
                      )}
                      {nurse.currentLat && nurse.currentLng && (
                        <span className="inline-flex items-center text-slate-500">
                          <MapPin className="w-3 h-3 mr-1 text-emerald-600" />
                          {nurse.currentLat.toFixed(4)}, {nurse.currentLng.toFixed(4)}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-4 text-right space-x-2 whitespace-nowrap">
                    {!nurse.isVerified && (
                      <button
                        onClick={() => handleApprove(nurse.id)}
                        disabled={processingId === nurse.id}
                        className="inline-flex items-center px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 mr-1" />
                        Approve
                      </button>
                    )}
                    <button
                      onClick={() => setEditing(nurse)}
                      className="inline-flex items-center px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                    >
                      <Pencil className="w-3.5 h-3.5 mr-1" />
                      Edit
                    </button>
                    <button
                      onClick={() => handleToggleBlacklist(nurse)}
                      className={`inline-flex items-center px-3 py-1.5 text-xs font-semibold rounded-lg ${
                        nurse.isBlacklisted
                          ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'bg-red-50 text-red-600 hover:bg-red-100'
                      }`}
                    >
                      {nurse.isBlacklisted ? (
                        <>
                          <CheckCircle className="w-3.5 h-3.5 mr-1" /> Unsuspend
                        </>
                      ) : (
                        <>
                          <Ban className="w-3.5 h-3.5 mr-1" /> Suspend
                        </>
                      )}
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
          <form onSubmit={handleSaveEdit} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4">
            <h2 className="text-xl font-bold text-slate-900">Edit Nurse Record</h2>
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
            <input
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="INC Registration Number"
              value={editing.incRegistrationNumber || ''}
              onChange={(e) => setEditing({ ...editing, incRegistrationNumber: e.target.value })}
            />
            <input
              type="number"
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Experience (Years)"
              value={editing.experience ?? ''}
              onChange={(e) => setEditing({ ...editing, experience: Number(e.target.value) })}
            />
            <input
              className="w-full px-3 py-2 border rounded-lg text-sm"
              placeholder="Skills"
              value={editing.skills || ''}
              onChange={(e) => setEditing({ ...editing, skills: e.target.value })}
            />
            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={editing.isVerified}
                onChange={(e) => setEditing({ ...editing, isVerified: e.target.checked })}
              />
              Verified Nurse
            </label>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex-1 py-2.5 bg-slate-100 rounded-lg text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 bg-blue-600 rounded-lg text-sm font-semibold text-white"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
