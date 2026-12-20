'use client';
import { useState, useEffect } from 'react';
import { Loader2, Star, FileText, Trash2, ExternalLink } from 'lucide-react';
import { adminFetch } from '@/lib/api';

export default function AppModerationPage() {
  const [reviews, setReviews] = useState<any[]>([]);
  const [documents, setDocuments] = useState<any[]>([]);
  const [tab, setTab] = useState<'reviews' | 'documents'>('reviews');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      const [rData, dData] = await Promise.all([
        adminFetch('/api/admin/reviews').then((r) => r.json()),
        adminFetch('/api/admin/documents').then((r) => r.json()),
      ]);
      if (rData.success) setReviews(rData.data || []);
      if (dData.success) setDocuments(dData.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleDeleteReview = async (id: string) => {
    if (!confirm('Delete this patient review? Nurse rating will be recalculated automatically.')) return;
    const res = await adminFetch(`/api/admin/reviews/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) loadData();
    else alert(data.message || 'Delete failed');
  };

  const handleDeleteDoc = async (id: string) => {
    if (!confirm('Delete this uploaded document permanently?')) return;
    const res = await adminFetch(`/api/admin/documents/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) loadData();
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
        <h1 className="text-3xl font-bold text-slate-900">Reviews &amp; Document Moderation</h1>
        <p className="text-slate-500 mt-1">Moderate nurse ratings/reviews and inspect or remove uploaded KYC documents &amp; prescriptions</p>
      </div>

      <div className="flex gap-2 mb-6">
        <button
          onClick={() => setTab('reviews')}
          className={`inline-flex items-center px-4 py-2 rounded-lg text-sm font-semibold ${
            tab === 'reviews' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          <Star className="w-4 h-4 mr-1.5" /> Patient Reviews ({reviews.length})
        </button>
        <button
          onClick={() => setTab('documents')}
          className={`inline-flex items-center px-4 py-2 rounded-lg text-sm font-semibold ${
            tab === 'documents' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
          }`}
        >
          <FileText className="w-4 h-4 mr-1.5" /> Uploaded Documents ({documents.length})
        </button>
      </div>

      {tab === 'reviews' ? (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Nurse</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Patient &amp; Service</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Rating</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Comment</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reviews.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    No patient reviews yet.
                  </td>
                </tr>
              ) : (
                reviews.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 text-sm font-semibold text-slate-900">
                      {r.nurse?.name || r.nurse?.email || 'Nurse'}
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-600">
                      <div className="font-semibold text-slate-800">{r.booking?.patient?.name || 'Patient'}</div>
                      <div>{r.booking?.service?.name || 'Service'}</div>
                    </td>
                    <td className="px-5 py-4 text-sm font-bold text-amber-600">{r.rating} / 5</td>
                    <td className="px-5 py-4 text-sm text-slate-700 max-w-md">{r.comment || '—'}</td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => handleDeleteReview(r.id)}
                        className="inline-flex items-center px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete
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
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Owner</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Document Type</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">File Link</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase">Uploaded</th>
                <th className="px-5 py-4 text-xs font-semibold text-slate-600 uppercase text-right">Remove</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {documents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                    No uploaded documents yet.
                  </td>
                </tr>
              ) : (
                documents.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 text-sm">
                      <div className="font-semibold text-slate-900">{d.user?.name || 'User'}</div>
                      <div className="text-xs text-slate-500">{d.user?.role} • {d.user?.email || d.user?.phone || ''}</div>
                    </td>
                    <td className="px-5 py-4 text-xs font-semibold text-blue-700">{d.type}</td>
                    <td className="px-5 py-4 text-xs">
                      <a
                        href={d.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center text-blue-600 hover:underline font-medium"
                      >
                        View Document <ExternalLink className="w-3 h-3 ml-1" />
                      </a>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-500">{new Date(d.createdAt).toLocaleDateString()}</td>
                    <td className="px-5 py-4 text-right">
                      <button
                        onClick={() => handleDeleteDoc(d.id)}
                        className="inline-flex items-center px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete
                      </button>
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
