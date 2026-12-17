import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Edit3,
  Plus,
  PlusCircle,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ServiceItem, ServiceStatus } from '../types/memo';
import { filterServices, formatTk } from '../utils/memoMath';

interface ServiceDashboardProps {
  services: ServiceItem[];
  isDefaultAdmin?: boolean;
  onAddService: (service: Omit<ServiceItem, 'uid'>) => void;
  onUpdateService: (service: ServiceItem) => void;
  onDeleteService: (uid: string) => void;
  onAddToActiveMemo: (service: ServiceItem) => void;
}

interface ServiceFormState {
  servId: string;
  category: string;
  name: string;
  description: string;
  price: string;
  room: string;
  status: ServiceStatus;
}

const EMPTY_FORM: ServiceFormState = {
  servId: '',
  category: 'PATHOLOGY',
  name: '',
  description: '',
  price: '0',
  room: '301',
  status: 'Active',
};

export const ServiceDashboard: React.FC<ServiceDashboardProps> = ({
  services,
  isDefaultAdmin = true,
  onAddService,
  onUpdateService,
  onDeleteService,
  onAddToActiveMemo,
}) => {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [roomFilter, setRoomFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [form, setForm] = useState<ServiceFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [addedBanner, setAddedBanner] = useState('');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(services.map((s) => s.category)));
    return ['All', ...unique];
  }, [services]);

  const rooms = useMemo(() => {
    const unique = Array.from(new Set(services.map((s) => s.room.trim() || 'Unassigned'))).sort();
    return ['All', ...unique];
  }, [services]);

  const filtered = useMemo(
    () =>
      filterServices(services, {
        query,
        category: categoryFilter,
        status: statusFilter,
        room: roomFilter,
      }),
    [services, query, categoryFilter, statusFilter, roomFilter]
  );

  const stats = useMemo(() => {
    const activeCount = services.filter((s) => s.status === 'Active').length;
    const categoryCount = new Set(services.map((s) => s.category)).size;
    return {
      total: services.length,
      active: activeCount,
      inactive: services.length - activeCount,
      categories: categoryCount,
    };
  }, [services]);

  const openAddModal = () => {
    const maxId = services.reduce((max, s) => Math.max(max, s.servId), 979);
    setEditingUid(null);
    setForm({
      ...EMPTY_FORM,
      servId: String(maxId + 1),
      category: categoryFilter !== 'All' ? categoryFilter : 'PATHOLOGY',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (svc: ServiceItem) => {
    setEditingUid(svc.uid);
    setForm({
      servId: String(svc.servId),
      category: svc.category,
      name: svc.name,
      description: svc.description,
      price: String(svc.price),
      room: svc.room,
      status: svc.status,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = form.name.trim();
    const trimmedCat = form.category.trim();
    const parsedId = parseInt(form.servId.trim(), 10);
    const parsedPrice = Number(form.price);

    if (!trimmedName) {
      setFormError('Service / Test Name is required.');
      return;
    }
    if (!trimmedCat) {
      setFormError('Category is required.');
      return;
    }
    if (!Number.isFinite(parsedId) || parsedId <= 0) {
      setFormError('Serv ID must be a positive number.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setFormError('Price must be 0 or higher.');
      return;
    }

    if (editingUid) {
      onUpdateService({
        uid: editingUid,
        servId: parsedId,
        category: trimmedCat,
        name: trimmedName,
        description: form.description.trim(),
        price: parsedPrice,
        room: form.room.trim(),
        status: form.status,
      });
    } else {
      onAddService({
        servId: parsedId,
        category: trimmedCat,
        name: trimmedName,
        description: form.description.trim(),
        price: parsedPrice,
        room: form.room.trim(),
        status: form.status,
      });
    }
    setModalOpen(false);
  };

  const exportCsv = () => {
    const header = ['Serv ID', 'Category', 'Service Name', 'Description', 'Price (Tk)', 'Room', 'Status'];
    const rows = filtered.map((s) => [
      s.servId,
      `"${s.category.replace(/"/g, '""')}"`,
      `"${s.name.replace(/"/g, '""')}"`,
      `"${s.description.replace(/"/g, '""')}"`,
      s.price,
      `"${s.room.replace(/"/g, '""')}"`,
      s.status,
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pongu_service_list_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleQuickAddMemo = (svc: ServiceItem) => {
    onAddToActiveMemo(svc);
    setAddedBanner(`Added "${svc.name}" (${formatTk(svc.price)}) to active memo.`);
    setTimeout(() => setAddedBanner(''), 3000);
  };

  return (
    <div className="space-y-5">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Services &amp; Tests</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.total}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Active Catalog Items</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {stats.active}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Departments / Categories</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {stats.categories}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Matching Filter</p>
          <p className="mt-1 font-mono text-2xl font-bold text-sky-600 dark:text-sky-400 tabular-nums">
            {filtered.length}
          </p>
        </div>
      </div>

      {/* Filter & Action Toolbar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              Diagnostic &amp; Hospital Service List
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Effective Date: 16-Dec-2026 · Add, edit, filter, or send any service directly to a memo
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            {isDefaultAdmin && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Add New Test / Service
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search services table"
              placeholder="Search by Serv ID, test name, description, or room..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-9 pr-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="Filter by room"
              value={roomFilter}
              onChange={(e) => setRoomFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            >
              {rooms.map((rm) => (
                <option key={rm} value={rm}>
                  {rm === 'All' ? 'All Rooms' : `Room ${rm}`}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg" role="group" aria-label="Filter by status">
            {(['All', 'Active', 'Inactive'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {addedBanner && (
          <div role="status" className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{addedBanner}</span>
          </div>
        )}

        {/* High-Density Service Table */}
        <div className="mt-4 overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <th className="py-2.5 px-3 w-20">Serv ID</th>
                <th className="py-2.5 px-3 w-40">Category</th>
                <th className="py-2.5 px-3">Service Name</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3 w-28 text-right">Price</th>
                <th className="py-2.5 px-3 w-20 text-center">Room</th>
                <th className="py-2.5 px-3 w-24">Status</th>
                <th className="py-2.5 px-3 w-44 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    No services matched your search or filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((svc) => (
                  <tr
                    key={svc.uid}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="py-2 px-3 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                      {svc.servId}
                    </td>
                    <td className="py-2 px-3 text-xs text-slate-600 dark:text-slate-400">
                      {svc.category}
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                      {svc.name}
                    </td>
                    <td className="py-2 px-3 text-xs text-slate-500 dark:text-slate-400">
                      {svc.description || '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                      {formatTk(svc.price)}
                    </td>
                    <td className="py-2 px-3 text-center font-mono text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                      {svc.room || '—'}
                    </td>
                    <td className="py-2 px-3 text-xs font-semibold">
                      {isDefaultAdmin ? (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateService({
                              ...svc,
                              status: svc.status === 'Active' ? 'Inactive' : 'Active',
                            })
                          }
                          aria-label={`Toggle status for ${svc.name}`}
                          className={`hover:underline ${
                            svc.status === 'Active'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {svc.status}
                        </button>
                      ) : (
                        <span
                          className={
                            svc.status === 'Active'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {svc.status}
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleQuickAddMemo(svc)}
                          title="Add to active memo"
                          aria-label={`Add ${svc.name} to memo`}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-sky-700 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/50 transition-colors whitespace-nowrap"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          Memo
                        </button>
                        {isDefaultAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(svc)}
                              aria-label={`Edit ${svc.name}`}
                              className="p-1.5 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteService(svc.uid)}
                              aria-label={`Delete ${svc.name}`}
                              className="p-1.5 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Add / Edit Service Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 id="service-modal-title" className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingUid ? 'Edit Service / Test' : 'Add New Service / Test'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close service modal"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="svc-id" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Serv ID *
                  </label>
                  <input
                    id="svc-id"
                    type="number"
                    min={1}
                    value={form.servId}
                    onChange={(e) => setForm({ ...form, servId: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="svc-cat" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Category *
                  </label>
                  <input
                    id="svc-cat"
                    list="pongu-service-categories"
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  />
                  <datalist id="pongu-service-categories">
                    {categories
                      .filter((c) => c !== 'All')
                      .map((c) => (
                        <option key={c} value={c} />
                      ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label htmlFor="svc-name" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Service / Test Name *
                </label>
                <input
                  id="svc-name"
                  type="text"
                  placeholder="e.g. Vitamin B12"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="svc-desc" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Description / Note
                </label>
                <input
                  id="svc-desc"
                  type="text"
                  placeholder="Optional details (e.g. Per Day, Collection Charge)"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label htmlFor="svc-price" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Price (Tk) *
                  </label>
                  <input
                    id="svc-price"
                    type="number"
                    min={0}
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="svc-room" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Room
                  </label>
                  <input
                    id="svc-room"
                    type="text"
                    value={form.room}
                    onChange={(e) => setForm({ ...form, room: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="svc-status" className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    id="svc-status"
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as ServiceStatus })}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>
              </div>

              {formError && (
                <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                  {formError}
                </p>
              )}

              <div className="pt-3 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 dark:bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-sky-500"
                >
                  {editingUid ? 'Save Changes' : 'Add Service'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
