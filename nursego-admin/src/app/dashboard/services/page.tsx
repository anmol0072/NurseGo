'use client';
import React, { useState, useEffect } from 'react';
import { Pencil, Trash2, Plus, Loader2 } from 'lucide-react';
import { API_URL, adminFetch } from '@/lib/api';

interface Service {
  id: string;
  name: string;
  basePrice: number;
  baseDistance: number;
  extraPerKm: number;
  taxRate: number;
}

export default function ServicesPage() {
  const [services, setServices] = useState<Service[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [basePrice, setBasePrice] = useState('');
  const [baseDistance, setBaseDistance] = useState('4');
  const [extraPerKm, setExtraPerKm] = useState('12');
  const [taxRate, setTaxRate] = useState('0.18');
  const [editing, setEditing] = useState<Service | null>(null);

  const fetchServices = async () => {
    try {
      const res = await fetch(`${API_URL}/api/services`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        setServices(data.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await adminFetch('/api/services', {
        method: 'POST',
        body: JSON.stringify({
          name,
          basePrice: Number(basePrice),
          baseDistance: Number(baseDistance),
          extraPerKm: Number(extraPerKm),
          taxRate: Number(taxRate),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setName('');
        setBasePrice('');
        fetchServices();
      } else {
        alert(data.message || 'Failed to add service');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      const res = await adminFetch(`/api/services/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editing.name,
          basePrice: Number(editing.basePrice),
          baseDistance: Number(editing.baseDistance),
          extraPerKm: Number(editing.extraPerKm),
          taxRate: Number(editing.taxRate),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setEditing(null);
        fetchServices();
      } else {
        alert(data.message || 'Failed to update service');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this service?')) return;
    try {
      const res = await adminFetch(`/api/services/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (res.ok && data.success) {
        fetchServices();
      } else {
        alert(data.message || 'Cannot delete this service.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto">
      <h1 className="text-3xl font-bold text-slate-900 mb-2">Manage Services & Pricing</h1>
      <p className="text-slate-500 mb-8">Add, edit prices/distances/GST, or delete healthcare services live across the app</p>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 mb-8">
        <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
          <Plus className="w-5 h-5 text-blue-600" />
          Add New Service
        </h2>
        <form onSubmit={handleAdd} className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Service Name</label>
            <input
              required
              type="text"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Post-Operative Care"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Base Price (₹)</label>
            <input
              required
              type="number"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              value={basePrice}
              onChange={(e) => setBasePrice(e.target.value)}
              placeholder="500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Base Dist (km)</label>
            <input
              type="number"
              step="0.5"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              value={baseDistance}
              onChange={(e) => setBaseDistance(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Extra ₹/km</label>
            <input
              type="number"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              value={extraPerKm}
              onChange={(e) => setExtraPerKm(e.target.value)}
            />
          </div>
          <button type="submit" className="px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-semibold">
            Add Service
          </button>
        </form>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Service Name</th>
              <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Base Price</th>
              <th className="px-6 py-4 font-semibold text-slate-700 text-sm">Distance / Extra</th>
              <th className="px-6 py-4 font-semibold text-slate-700 text-sm">GST Rate</th>
              <th className="px-6 py-4 font-semibold text-slate-700 text-sm text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {services.map((s) => (
              <tr key={s.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                <td className="px-6 py-4 text-slate-900 font-semibold">{s.name}</td>
                <td className="px-6 py-4 text-slate-800 font-bold">₹{s.basePrice}</td>
                <td className="px-6 py-4 text-slate-600 text-sm">
                  {s.baseDistance} km base • ₹{s.extraPerKm}/km
                </td>
                <td className="px-6 py-4 text-slate-600 text-sm">{Math.round((s.taxRate ?? 0.18) * 100)}%</td>
                <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                  <button
                    onClick={() => setEditing(s)}
                    className="inline-flex items-center px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold"
                  >
                    <Pencil className="w-3.5 h-3.5 mr-1" />
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(s.id)}
                    className="inline-flex items-center px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 rounded-lg text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5 mr-1" />
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {services.length === 0 && (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                  No services found. Add one above.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleUpdate} className="bg-white rounded-2xl p-6 max-w-md w-full space-y-4">
            <h2 className="text-xl font-bold text-slate-900">Edit Service</h2>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Service Name</label>
              <input
                required
                className="w-full px-3 py-2 border rounded-lg text-sm"
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Base Price (₹)</label>
              <input
                required
                type="number"
                className="w-full px-3 py-2 border rounded-lg text-sm"
                value={editing.basePrice}
                onChange={(e) => setEditing({ ...editing, basePrice: Number(e.target.value) })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Base Distance (km)</label>
                <input
                  type="number"
                  step="0.5"
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                  value={editing.baseDistance}
                  onChange={(e) => setEditing({ ...editing, baseDistance: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Extra ₹/km</label>
                <input
                  type="number"
                  className="w-full px-3 py-2 border rounded-lg text-sm"
                  value={editing.extraPerKm}
                  onChange={(e) => setEditing({ ...editing, extraPerKm: Number(e.target.value) })}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Tax Rate (e.g. 0.18 for 18%)</label>
              <input
                type="number"
                step="0.01"
                className="w-full px-3 py-2 border rounded-lg text-sm"
                value={editing.taxRate}
                onChange={(e) => setEditing({ ...editing, taxRate: Number(e.target.value) })}
              />
            </div>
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
