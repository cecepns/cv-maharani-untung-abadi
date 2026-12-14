import React, { useState, useEffect } from 'react';
import { Plus, Layers, CheckCircle2, Box, Edit2, Trash2 } from 'lucide-react';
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

export default function IkatPage() {
  const [ikatList, setIkatList] = useState([]);
  const [spkList, setSpkList] = useState([]);
  const [finishingList, setFinishingList] = useState([]);
  const [cetakList, setCetakList] = useState([]);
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
    spk_id: '',
    tanggal_proses: new Date().toISOString().split('T')[0],
    operator_nama: 'Endang Sujana',
    isi_per_ikat: 25,
    jumlah_ikat: 120,
    sisa_pcs: 0,
    total_barang_jadi: 3000,
  });
  const [formLoading, setFormLoading] = useState(false);

  const fetchSPK = async () => {
    try {
      const res = await request.get(API_ENDPOINTS.PRODUKSI.SPK, { limit: 100 });
      if (res.success) setSpkList(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchIkat = async () => {
    try {
      setLoading(true);
      const res = await request.get(API_ENDPOINTS.PRODUKSI.IKAT, {
        page,
        limit,
        search,
      });
      if (res.success) {
        setIkatList(res.data);
        setPagination(res.pagination);
      }
    } catch (err) {
      toast.error('Gagal memuat proses ikat: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSPK();
    Promise.all([
      request.get(API_ENDPOINTS.PRODUKSI.FINISHING, { page: 1, limit: 100 }).catch(() => null),
      request.get(API_ENDPOINTS.PRODUKSI.CETAK, { page: 1, limit: 100 }).catch(() => null),
    ]).then(([finRes, cetRes]) => {
      if (finRes?.success) setFinishingList(finRes.data || []);
      if (cetRes?.success) setCetakList(cetRes.data || []);
    });
  }, []);

  useEffect(() => {
    fetchIkat();
  }, [page, limit, search]);

  const getQtyFromPrevStage = (spk) => {
    if (!spk) return 3000;
    const matchedFin = finishingList.find((f) => String(f.spk_id) === String(spk.id));
    if (matchedFin && Number(matchedFin.qty_bagus) > 0) {
      return Number(matchedFin.qty_bagus);
    }
    const matchedCetak = cetakList.find((c) => String(c.spk_id) === String(spk.id));
    if (matchedCetak && Number(matchedCetak.qty_bagus) > 0) {
      return Number(matchedCetak.qty_bagus);
    }
    return Number(spk.qty_target || 3000);
  };

  const handleOpenCreate = () => {
    setIsEditing(false);
    setEditingId(null);
    const spk = spkList.length ? spkList[0] : null;
    const target = getQtyFromPrevStage(spk);
    const isi = 25;
    const jmlIkat = Math.floor(target / isi);
    const sisa = target % isi;
    setFormData({
      spk_id: spk ? spk.id : '',
      tanggal_proses: new Date().toISOString().split('T')[0],
      operator_nama: 'Endang Sujana',
      isi_per_ikat: isi,
      jumlah_ikat: jmlIkat,
      sisa_pcs: sisa,
      total_barang_jadi: target,
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (i) => {
    setIsEditing(true);
    setEditingId(i.id);
    const isi = Number(i.isi_per_ikat || 25);
    const jml = Number(i.jumlah_ikat || i.total_ikat || 0);
    const total = Number(i.total_barang_jadi || i.total_pcs || 0);
    const sisa = Math.max(0, total - isi * jml);
    setFormData({
      spk_id: i.spk_id || '',
      tanggal_proses: i.tanggal_proses ? i.tanggal_proses.split('T')[0] : new Date().toISOString().split('T')[0],
      operator_nama: i.operator_nama || '',
      isi_per_ikat: isi,
      jumlah_ikat: jml,
      sisa_pcs: sisa,
      total_barang_jadi: total,
    });
    setIsModalOpen(true);
  };

  const confirmDelete = async () => {
    try {
      setDeleteLoading(true);
      await request.delete(API_ENDPOINTS.PRODUKSI.IKAT_DETAIL(deleteDialog.id));
      toast.success('Data proses ikat packing berhasil dihapus');
      setDeleteDialog({ isOpen: false, id: null, name: '' });
      fetchIkat();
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
      const jmlIkat = Number(formData.jumlah_ikat || 0);
      const totalPcs = Number(formData.total_barang_jadi || 0);
      const payload = {
        ...formData,
        isi_per_ikat: Number(formData.isi_per_ikat || 25),
        jumlah_ikat: jmlIkat,
        total_ikat: jmlIkat,
        total_barang_jadi: totalPcs,
        total_pcs: totalPcs,
      };
      if (isEditing) {
        await request.put(API_ENDPOINTS.PRODUKSI.IKAT_DETAIL(editingId), payload);
        toast.success('Proses ikat packing berhasil diperbarui');
      } else {
        await request.post(API_ENDPOINTS.PRODUKSI.IKAT, payload);
        toast.success('Proses ikat strapping selesai! Dus resmi masuk Gudang FG & SPK Tuntas!');
      }
      setIsModalOpen(false);
      fetchIkat();
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan proses ikat');
    } finally {
      setFormLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Produksi: Proses Ikat & Packing (Strapping)</h1>
          <p className="text-sm text-slate-500">
            Pengikatan dus jadi per kelipatan standar (misal 25 / 50 pcs per ikat), verifikasi kerapihan, dan serah terima ke gudang barang jadi.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Input Hasil Ikat & Packing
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
          placeholder="Cari nomor SPK, operator packing..."
          className="w-full sm:w-80"
        />
        <div className="text-xs text-slate-400 font-medium">
          Total: <span className="text-slate-800 font-bold">{pagination.total}</span> Batch Pengikatan Selesai
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingSpinner text="Memuat laporan ikat packing..." />
        ) : ikatList.length === 0 ? (
          <EmptyState title="Belum ada proses ikat" description="Catat proses pengikatan dus jadi untuk diserahterimakan ke gudang." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50/80 text-xs uppercase font-semibold text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-4">Nomor SPK & Tanggal</th>
                  <th className="px-6 py-4">Operator Packing</th>
                  <th className="px-6 py-4">Standar Isi per Ikat</th>
                  <th className="px-6 py-4">Jumlah Ikat Strapping</th>
                  <th className="px-6 py-4">Total Unit Barang Jadi</th>
                  <th className="px-6 py-4">Serah Terima Gudang FG</th>
                  <th className="px-6 py-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ikatList.map((i) => (
                  <tr key={i.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4 font-bold text-slate-900">
                      {i.nomor_spk}
                      <div className="text-xs font-normal text-slate-400 mt-0.5">{i.tanggal_proses}</div>
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-800">
                      {i.operator_nama}
                    </td>
                    <td className="px-6 py-4 text-xs font-bold text-slate-700">
                      {i.isi_per_ikat} Pcs / Ikat
                    </td>
                    <td className="px-6 py-4 font-bold text-purple-700">
                      {Number(i.jumlah_ikat || i.total_ikat || 0).toLocaleString('id-ID')} Ikat
                    </td>
                    <td className="px-6 py-4 font-black text-emerald-700 text-sm">
                      {Number(i.total_barang_jadi || i.total_pcs || 0).toLocaleString('id-ID')} Pcs
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant="success">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        Diterima Gudang FG
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(i)}
                          className="p-1.5 text-slate-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                          title="Edit Hasil Ikat"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteDialog({ isOpen: true, id: i.id, name: `Ikat SPK ${i.nomor_spk}` })}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Hapus Hasil Ikat"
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
        title={isEditing ? 'Edit Hasil Ikat & Packing Barang Jadi' : 'Input Hasil Ikat & Packing Barang Jadi'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Pilih SPK Produksi <span className="text-rose-500">*</span>
            </label>
            <SearchableSelect
              options={spkList.map((s) => ({
                value: s.id,
                label: `${s.nomor_spk} - ${s.nama_box} (${s.customer_nama})`,
              }))}
              value={formData.spk_id}
              onChange={(val) => {
                const spk = spkList.find((s) => String(s.id) === String(val));
                const total = getQtyFromPrevStage(spk);
                const isi = Math.max(1, Number(formData.isi_per_ikat) || 25);
                setFormData({
                  ...formData,
                  spk_id: val,
                  total_barang_jadi: total,
                  jumlah_ikat: Math.floor(total / isi),
                  sisa_pcs: total % isi,
                });
              }}
              placeholder="-- Cari SPK Produksi --"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Operator Packing / Ikat</label>
              <input
                type="text"
                value={formData.operator_nama}
                onChange={(e) => setFormData({ ...formData, operator_nama: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Proses Ikat</label>
              <DatePickerInput
                value={formData.tanggal_proses}
                onChange={(val) => setFormData({ ...formData, tanggal_proses: val })}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Unit Jadi (Pcs)</label>
              <input
                type="number"
                min="0"
                value={formData.total_barang_jadi}
                onChange={(e) => {
                  const total = Number(e.target.value) || 0;
                  const isi = Math.max(1, Number(formData.isi_per_ikat) || 1);
                  const jml = Math.floor(total / isi);
                  const sisa = total % isi;
                  setFormData({
                    ...formData,
                    total_barang_jadi: total,
                    jumlah_ikat: jml,
                    sisa_pcs: sisa,
                  });
                }}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-300 rounded-lg font-black text-emerald-700"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Isi per Ikat (Pcs)</label>
              <input
                type="number"
                min="1"
                value={formData.isi_per_ikat}
                onChange={(e) => {
                  const isi = Math.max(1, Number(e.target.value) || 1);
                  const total = Number(formData.total_barang_jadi) || 0;
                  const jml = Math.floor(total / isi);
                  const sisa = total % isi;
                  setFormData({
                    ...formData,
                    isi_per_ikat: isi,
                    jumlah_ikat: jml,
                    sisa_pcs: sisa,
                  });
                }}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jumlah Ikat (Genap)</label>
              <input
                type="number"
                min="0"
                value={formData.jumlah_ikat}
                onChange={(e) => {
                  const jml = Number(e.target.value) || 0;
                  const total = jml * (Number(formData.isi_per_ikat) || 0) + (Number(formData.sisa_pcs) || 0);
                  setFormData({ ...formData, jumlah_ikat: jml, total_barang_jadi: total });
                }}
                className="w-full px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg font-bold text-slate-800"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Sisa / Eceran (Pcs)</label>
              <input
                type="number"
                min="0"
                value={formData.sisa_pcs}
                onChange={(e) => {
                  const sisa = Number(e.target.value) || 0;
                  const total = (Number(formData.isi_per_ikat) || 0) * (Number(formData.jumlah_ikat) || 0) + sisa;
                  setFormData({ ...formData, sisa_pcs: sisa, total_barang_jadi: total });
                }}
                className="w-full px-2.5 py-1.5 text-xs bg-amber-50 border border-amber-300 rounded-lg font-bold text-amber-800"
                placeholder="0"
              />
            </div>
          </div>

          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 font-medium">
            Setelah disimpan, SPK otomatis dinyatakan Selesai dan total dus masuk ke Gudang Finished Goods (FG) siap dikirim.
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
              className="px-5 py-2 text-sm font-semibold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-sm disabled:opacity-50"
            >
              {formLoading ? 'Memproses...' : (isEditing ? 'Simpan Perubahan' : 'Selesaikan Ikat & Masuk Gudang FG')}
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
        title="Hapus Hasil Ikat Strapping"
        message={`Apakah Anda yakin ingin menghapus data laporan proses ikat "${deleteDialog.name}"?`}
        confirmText="Ya, Hapus"
        confirmVariant="danger"
      />
    </div>
  );
}
