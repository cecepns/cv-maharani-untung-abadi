import React, { useState, useEffect } from 'react';
import { Plus, Truck, CheckCircle2, FileText, Check, Edit2, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { request } from '../../utils/request';
import { API_ENDPOINTS } from '../../utils/endpoints';
import SearchInput from '../../components/common/SearchInput';
import Pagination from '../../components/common/Pagination';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import Badge from '../../components/common/Badge';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import SearchableSelect from '../../components/common/SearchableSelect';
import DatePickerInput from '../../components/common/DatePickerInput';

export default function PenerimaanPage() {
  const [lpbList, setLpbList] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, id: null, name: '' });
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [formData, setFormData] = useState({
    po_id: '',
    tanggal_terima: new Date().toISOString().split('T')[0],
    no_sj_supplier: '',
    nama_penerima: 'Maman Suratman (Gudang)',
    catatan: 'Sheet tiba dalam kondisi kering & rapih',
  });
  const [receivedItems, setReceivedItems] = useState([]);
  const [formLoading, setFormLoading] = useState(false);

  const getSavedLpbItems = (lpbId) => {
    try {
      const raw = localStorage.getItem(`lpb_items_${lpbId}`);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };

  const buildItemsFromPo = (poId) => {
    const po = orders.find((o) => String(o.id) === String(poId));
    return (po?.items || []).map((it) => ({
      item_name: it.item_name || it.nama_barang || '-',
      qty_po: Number(it.qty ?? 0),
      qty_terima: Number(it.qty_terima ?? it.qty ?? 0),
      satuan: it.satuan || 'lbr',
    }));
  };

  const fetchOrders = async () => {
    try {
      const res = await request.get(API_ENDPOINTS.PURCHASING.ORDERS, { limit: 100 });
      if (res.success) setOrders(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchLPB = async () => {
    try {
      setLoading(true);
      const res = await request.get(API_ENDPOINTS.PURCHASING.PENERIMAAN, {
        page,
        limit,
        search,
      });
      if (res.success) {
        setLpbList(res.data);
        setPagination(res.pagination);
      }
    } catch (err) {
      toast.error('Gagal memuat LPB: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  useEffect(() => {
    fetchLPB();
  }, [page, limit, search]);

  const handleOpenCreate = () => {
    setIsEditing(false);
    setEditingId(null);
    const defaultPoId = orders.length ? orders[0].id : '';
    setFormData({
      po_id: defaultPoId,
      tanggal_terima: new Date().toISOString().split('T')[0],
      no_sj_supplier: 'SJ-SUPP-991',
      nama_penerima: 'Maman Suratman (Gudang)',
      catatan: 'Sheet lembaran diterima utuh dan dihitung bersama supir',
    });
    setReceivedItems(buildItemsFromPo(defaultPoId));
    setIsModalOpen(true);
  };

  const handleOpenEdit = (l) => {
    setIsEditing(true);
    setEditingId(l.id);
    setFormData({
      po_id: l.po_id || '',
      tanggal_terima: l.tanggal_terima ? l.tanggal_terima.split('T')[0] : new Date().toISOString().split('T')[0],
      no_sj_supplier: l.no_sj_supplier || l.nomor_sj_supplier || '',
      nama_penerima: l.nama_penerima || l.penerima_nama || '',
      catatan: l.catatan || '',
    });
    const saved = getSavedLpbItems(l.id);
    setReceivedItems(saved && saved.length > 0 ? saved : buildItemsFromPo(l.po_id));
    setIsModalOpen(true);
  };

  const confirmDelete = async () => {
    try {
      setDeleteLoading(true);
      await request.delete(API_ENDPOINTS.PURCHASING.PENERIMAAN_DETAIL(deleteDialog.id));
      toast.success('Data penerimaan barang berhasil dihapus');
      setDeleteDialog({ isOpen: false, id: null, name: '' });
      fetchLPB();
    } catch (err) {
      toast.error('Gagal menghapus: ' + err.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setFormLoading(true);
      if (isEditing) {
        await request.put(API_ENDPOINTS.PURCHASING.PENERIMAAN_DETAIL(editingId), { ...formData, items: receivedItems });
        if (receivedItems.length > 0) {
          localStorage.setItem(`lpb_items_${editingId}`, JSON.stringify(receivedItems));
        }
        toast.success('Laporan penerimaan barang berhasil diperbarui');
      } else {
        const res = await request.post(API_ENDPOINTS.PURCHASING.PENERIMAAN, { ...formData, items: receivedItems });
        if (res?.data?.id && receivedItems.length > 0) {
          localStorage.setItem(`lpb_items_${res.data.id}`, JSON.stringify(receivedItems));
        }
        toast.success('Penerimaan barang berhasil dicatat! Stok gudang telah bertambah');
      }
      setIsModalOpen(false);
      fetchLPB();
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan penerimaan');
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Laporan Penerimaan Barang (LPB)</h1>
          <p className="text-sm text-slate-500">
            Pemeriksaan kedatangan karton sheet & material, verifikasi nomor surat jalan supplier, dan mutasi masuk stok.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Input Penerimaan Barang (LPB)
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Cari no LPB, no PO, supplier, no SJ..."
          className="w-full sm:w-80"
        />
        <div className="text-xs text-slate-400 font-medium">
          Total: <span className="text-slate-800 font-bold">{pagination.total}</span> LPB Diterbitkan
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingSpinner text="Memuat laporan penerimaan..." />
        ) : lpbList.length === 0 ? (
          <EmptyState
            title="Tidak ada LPB"
            description="Belum ada pencatatan kedatangan barang dari supplier."
            action={
              <button
                onClick={handleOpenCreate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" /> Catat LPB Pertama
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50/80 text-xs uppercase font-semibold text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-4">Nomor LPB & Tanggal</th>
                  <th className="px-6 py-4">Supplier & Ref PO</th>
                  <th className="px-6 py-4">No SJ Supplier</th>
                  <th className="px-6 py-4">Item Diterima</th>
                  <th className="px-6 py-4">Penerima Gudang</th>
                  <th className="px-6 py-4">Status Verifikasi</th>
                  <th className="px-6 py-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {lpbList.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{l.nomor_lpb}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{l.tanggal_terima}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800">{l.supplier_nama || l.nama_supplier || 'Supplier'}</div>
                      <div className="text-xs font-mono text-brand-600 mt-0.5">{l.nomor_po}</div>
                    </td>
                    <td className="px-6 py-4 font-mono font-semibold text-slate-700 text-xs">
                      {l.no_sj_supplier}
                    </td>
                    <td className="px-6 py-4">
                      {(() => {
                        const po = orders.find((o) => String(o.id) === String(l.po_id));
                        const saved = getSavedLpbItems(l.id);
                        const items = saved && saved.length > 0
                          ? saved
                          : (l.items && l.items.length > 0 ? l.items : (po?.items || []));
                        if (items.length === 0) {
                          return <span className="text-xs text-slate-400 italic">-</span>;
                        }
                        return items.map((it, idx) => (
                          <div key={idx} className="text-xs text-slate-700">
                            <span className="font-bold text-slate-900">
                              {Number(it.qty_terima ?? it.qty ?? 0).toLocaleString('id-ID')}
                            </span>{' '}
                            {it.satuan || 'lbr'} • {it.item_name || it.nama_barang || '-'}
                          </div>
                        ));
                      })()}
                    </td>
                    <td className="px-6 py-4 text-xs font-medium text-slate-800">
                      {l.nama_penerima}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant="success">
                        <Check className="w-3 h-3 mr-1" />
                        Masuk Gudang
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(l)}
                          className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                          title="Edit LPB"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteDialog({ isOpen: true, id: l.id, name: l.nomor_lpb })}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Hapus LPB"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={page}
          totalPages={pagination.totalPages}
          totalItems={pagination.total}
          limit={limit}
          onPageChange={(newPage) => setPage(newPage)}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(1);
          }}
        />
      </div>

      {/* Modal Form */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={isEditing ? 'Edit Laporan Penerimaan Barang (LPB)' : 'Input Laporan Penerimaan Barang (LPB)'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Pilih Purchase Order (PO) <span className="text-rose-500">*</span>
            </label>
            <SearchableSelect
              value={formData.po_id}
              onChange={(val) => {
                setFormData({ ...formData, po_id: val });
                setReceivedItems(buildItemsFromPo(val));
              }}
              options={orders.map((po) => ({
                value: po.id,
                label: `${po.nomor_po} - ${po.supplier_nama || po.nama_supplier || 'Supplier'} (Rp ${Number(po.total_nilai).toLocaleString('id-ID')})`,
              }))}
              placeholder="Cari & pilih nomor PO..."
            />

            {formData.po_id && (
              <div className="mt-2.5 p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2 text-xs">
                <div className="font-bold text-emerald-950">
                  Jumlah Barang Diterima (Sesuai Surat Jalan Supplier):
                </div>
                {receivedItems.length > 0 ? (
                  <div className="space-y-1.5">
                    {receivedItems.map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-3 text-slate-700 bg-white/90 px-2.5 py-2 rounded-lg border border-emerald-100">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-800 truncate">{it.item_name}</div>
                          <div className="text-[10px] text-slate-500">
                            Qty PO: {Number(it.qty_po || 0).toLocaleString('id-ID')} {it.satuan}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[11px] text-slate-500">Diterima:</span>
                          <input
                            type="number"
                            min="0"
                            value={it.qty_terima}
                            onChange={(e) => {
                              const val = Number(e.target.value) || 0;
                              setReceivedItems((prev) =>
                                prev.map((row, i) => (i === idx ? { ...row, qty_terima: val } : row))
                              );
                            }}
                            className="w-24 px-2 py-1 text-xs font-bold text-emerald-800 bg-white border border-emerald-300 rounded-lg text-right"
                          />
                          <span className="text-[11px] font-semibold text-slate-600">{it.satuan}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-slate-500 italic">Tidak ada rincian item pada PO ini.</div>
                )}
                <p className="text-[11px] text-emerald-700">
                  Ubah angka <strong>Diterima</strong> jika jumlah fisik dari SJ supplier berbeda dengan PO (misal PO 2.000, datang 2.100).
                </p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Penerimaan</label>
              <DatePickerInput
                value={formData.tanggal_terima}
                onChange={(val) => setFormData({ ...formData, tanggal_terima: val })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">No. Surat Jalan Supplier</label>
              <input
                type="text"
                required
                value={formData.no_sj_supplier}
                onChange={(e) => setFormData({ ...formData, no_sj_supplier: e.target.value })}
                placeholder="SJ-FSR-99812"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Staff Penerima Gudang</label>
            <input
              type="text"
              value={formData.nama_penerima}
              onChange={(e) => setFormData({ ...formData, nama_penerima: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan Kondisi Fisik</label>
            <textarea
              rows={2}
              value={formData.catatan}
              onChange={(e) => setFormData({ ...formData, catatan: e.target.value })}
              placeholder="Sheet tidak basah, flute tidak gepeng/rusak..."
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={formLoading}
              className="px-5 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm disabled:opacity-50"
            >
              {formLoading ? 'Menyimpan...' : (isEditing ? 'Simpan Perubahan' : 'Simpan LPB & Tambah Stok')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        onClose={() => setDeleteDialog({ isOpen: false, id: null, name: '' })}
        onConfirm={confirmDelete}
        isLoading={deleteLoading}
        title="Hapus Laporan Penerimaan Barang"
        message={`Apakah Anda yakin ingin menghapus dokumen penerimaan "${deleteDialog.name}"?`}
        confirmText="Ya, Hapus"
        confirmVariant="danger"
      />
    </div>
  );
}
