'use client';
import { useState, useEffect } from 'react';
import { ShieldCheck, Loader2, Pencil, Ban, CheckCircle, MapPin, Search, ExternalLink, Compass, Trash2 } from 'lucide-react';
import { adminFetch } from '@/lib/api';

interface Nurse {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  incRegistrationNumber: string | null;
  experience: number | null;
  rating: number | null;
  skills: string | null;
  isVerified: boolean;
  isBlacklisted: boolean;
  currentLat: number | null;
  currentLng: number | null;
  createdAt: string;
  updatedAt?: string;
  documents?: { id: string; type: string; url: string }[];
  _count?: { nurseBookings: number; nurseConsults: number };
}

export default function NursesDatabasePage() {
  const [nurses, setNurses] = useState<Nurse[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'pending' | 'all'>('all');
  const [search, setSearch] = useState('');
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<Nurse | null>(null);
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [lookingUpGps, setLookingUpGps] = useState(false);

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

  const openEditModal = (nurse: Nurse) => {
    setEditing({ ...nurse });
    setLatInput(nurse.currentLat !== null && nurse.currentLat !== undefined ? String(nurse.currentLat) : '');
    setLngInput(nurse.currentLng !== null && nurse.currentLng !== undefined ? String(nurse.currentLng) : '');
  };

  const handleLookupGps = async () => {
    if (!editing?.address?.trim()) {
      alert('Please enter an address or city/area first (e.g. "Bhago Majra, Kharar").');
      return;
    }
    setLookingUpGps(true);
    try {
      const res = await adminFetch(`/api/admin/geocode?address=${encodeURIComponent(editing.address.trim())}`);
      const data = await res.json();
      if (data.success && typeof data.lat === 'number' && typeof data.lng === 'number') {
        setLatInput(String(data.lat.toFixed(6)));
        setLngInput(String(data.lng.toFixed(6)));
      } else {
        alert(data.message || 'Location not found. Try adding city/state (e.g. "Kharar, Punjab").');
      }
    } catch {
      alert('Failed to lookup GPS coordinates.');
    } finally {
      setLookingUpGps(false);
    }
  };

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

  const handleDeleteNurse = async (nurse: Nurse) => {
    if (!confirm(`Permanently remove ${nurse.name || nurse.email || nurse.phone || 'this nurse'}? This cannot be undone.`)) {
      return;
    }
    setProcessingId(nurse.id);
    try {
      const res = await adminFetch(`/api/admin/users/${nurse.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        if (editing?.id === nurse.id) setEditing(null);
        await fetchNurses();
      } else {
        alert(data.message || 'Delete failed');
      }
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
          address: editing.address,
          currentLat: latInput.trim() === '' ? null : Number(latInput),
          currentLng: lngInput.trim() === '' ? null : Number(lngInput),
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
      (n.address || '').toLowerCase().includes(q) ||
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
          <h1 className="text-3xl font-bold text-slate-900">Nurses & Live Locations</h1>
          <p className="text-slate-500 mt-1">Verify credentials, manage nurse addresses & live GPS coordinates on patient maps</p>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone, area, INC..."
            className="pl-9 pr-4 py-2 border border-slate-300 rounded-lg bg-white text-sm w-72"
          />
        </div>
      </div>

      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setTab('all')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold ${
            tab === 'all' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          All Nurses Database ({nurses.length})
        </button>
        <button
          onClick={() => setTab('pending')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold ${
            tab === 'pending' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          Pending Approvals ({pendingCount})
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Nurse & Contact</th>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">INC / Experience</th>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Location & Live GPS</th>
              <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Status</th>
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
              filtered.map((nurse) => {
                const hasGps = typeof nurse.currentLat === 'number' && typeof nurse.currentLng === 'number';
                return (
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
                      <div className="text-xs text-slate-500 truncate max-w-[200px] mt-0.5">{nurse.skills || 'No skills listed'}</div>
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
                      <div className="font-medium text-slate-800 mb-1">
                        {nurse.address || <span className="text-slate-400">No address saved</span>}
                      </div>
                      {hasGps ? (
                        <div className="space-y-1">
                          <div className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 mr-1.5 animate-pulse" />
                            Live GPS: {nurse.currentLat!.toFixed(4)}, {nurse.currentLng!.toFixed(4)}
                          </div>
                          <div>
                            <a
                              href={`https://maps.google.com/?q=${nurse.currentLat},${nurse.currentLng}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center text-blue-600 hover:underline font-medium"
                            >
                              Open in Google Maps <ExternalLink className="w-3 h-3 ml-1" />
                            </a>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => openEditModal(nurse)}
                          className="inline-flex items-center text-amber-700 bg-amber-50 hover:bg-amber-100 px-2.5 py-1 rounded-md font-semibold"
                        >
                          <MapPin className="w-3 h-3 mr-1" />
                          No GPS — Set Location
                        </button>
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
                        onClick={() => openEditModal(nurse)}
                        className="inline-flex items-center px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                      >
                        <Pencil className="w-3.5 h-3.5 mr-1" />
                        Edit / Location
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
                      <button
                        onClick={() => handleDeleteNurse(nurse)}
                        disabled={processingId === nurse.id}
                        className="inline-flex items-center px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white"
                        title="Delete Nurse Account"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleSaveEdit} className="bg-white rounded-2xl p-6 max-w-lg w-full space-y-3 max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-bold text-slate-900">Edit Nurse & Live Location</h2>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name</label>
                <input
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                  value={editing.name || ''}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Phone</label>
                <input
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                  value={editing.phone || ''}
                  onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
              <input
                className="w-full px-3 py-2 border rounded-lg text-sm"
                value={editing.email || ''}
                onChange={(e) => setEditing({ ...editing, email: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">INC Reg Number</label>
                <input
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                  value={editing.incRegistrationNumber || ''}
                  onChange={(e) => setEditing({ ...editing, incRegistrationNumber: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Experience (Years)</label>
                <input
                  type="number"
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                  value={editing.experience ?? ''}
                  onChange={(e) => setEditing({ ...editing, experience: Number(e.target.value) })}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Skills</label>
              <input
                className="w-full px-3 py-2 border rounded-lg text-sm"
                value={editing.skills || ''}
                onChange={(e) => setEditing({ ...editing, skills: e.target.value })}
              />
            </div>

            <div className="border-t pt-3 mt-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Address / Service Area</label>
              <div className="flex gap-2">
                <input
                  className="flex-1 px-3 py-2 border rounded-lg text-sm"
                  placeholder="e.g. Bhago Majra, Kharar, Punjab"
                  value={editing.address || ''}
                  onChange={(e) => setEditing({ ...editing, address: e.target.value })}
                />
                <button
                  type="button"
                  onClick={handleLookupGps}
                  disabled={lookingUpGps}
                  className="inline-flex items-center px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold whitespace-nowrap"
                >
                  <Compass className="w-3.5 h-3.5 mr-1" />
                  {lookingUpGps ? 'Finding...' : 'Lookup GPS'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Live Latitude</label>
                <input
                  type="number"
                  step="any"
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                  placeholder="e.g. 30.7572"
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Live Longitude</label>
                <input
                  type="number"
                  step="any"
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                  placeholder="e.g. 76.6109"
                  value={lngInput}
                  onChange={(e) => setLngInput(e.target.value)}
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={editing.isVerified}
                  onChange={(e) => setEditing({ ...editing, isVerified: e.target.checked })}
                />
                Verified Nurse (Visible on Patient Map when GPS set)
              </label>
              <button
                type="button"
                onClick={() => {
                  setLatInput('');
                  setLngInput('');
                }}
                className="text-xs text-red-600 hover:underline font-semibold"
              >
                Clear GPS (Set Offline)
              </button>
            </div>

            <div className="flex gap-3 pt-3">
              <button
                type="button"
                onClick={() => handleDeleteNurse(editing)}
                className="px-4 py-2.5 bg-red-50 hover:bg-red-100 rounded-lg text-sm font-semibold text-red-600"
              >
                Delete
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="flex-1 py-2.5 bg-slate-100 rounded-lg text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button type="submit" className="flex-1 py-2.5 bg-blue-600 rounded-lg text-sm font-semibold text-white">
                Save & Sync Live
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
