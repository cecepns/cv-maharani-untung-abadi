import React, { useState, useEffect } from 'react';
import { Plus, Printer, Receipt, CheckCircle, Clock, Trash2, Edit2, FileText, Calendar, Building } from 'lucide-react';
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
import PrintInvoice from '../../components/print/PrintInvoice';
import SearchableSelect from '../../components/common/SearchableSelect';
import DatePickerInput from '../../components/common/DatePickerInput';

export default function InvoicesPage() {
  const [invoices, setInvoices] = useState([]);
  const [salesOrders, setSalesOrders] = useState([]);
  const [suratJalanList, setSuratJalanList] = useState([]);
  const [spkList, setSpkList] = useState([]);
  const [ikatList, setIkatList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    so_id: '',
    tanggal_invoice: new Date().toISOString().split('T')[0],
    jatuh_tempo: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
    qty_ditagih: 0,
    harga_satuan_ditagih: 0,
    subtotal: 0,
    ppn: 0,
    total_tagihan: 0,
  });
  const [formLoading, setFormLoading] = useState(false);

  // Print Preview
  const [printData, setPrintData] = useState(null);

  // Confirm Delete
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, id: null, name: '' });
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchDropdowns = async () => {
    try {
      const res = await request.get(API_ENDPOINTS.MARKETING.SALES_ORDERS, { limit: 100 });
      if (res.success) setSalesOrders(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const res = await request.get(API_ENDPOINTS.MARKETING.INVOICES, {
        page,
        limit,
        search,
      });
      if (res.success) {
        setInvoices(res.data);
        setPagination(res.pagination);
      }
    } catch (err) {
      toast.error('Gagal memuat Nota Penjualan: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDropdowns();
    Promise.all([
      request.get(API_ENDPOINTS.MARKETING.SURAT_JALAN, { page: 1, limit: 100 }).catch(() => null),
      request.get(API_ENDPOINTS.PRODUKSI.SPK, { page: 1, limit: 100 }).catch(() => null),
      request.get(API_ENDPOINTS.PRODUKSI.IKAT, { page: 1, limit: 100 }).catch(() => null),
    ]).then(([sjRes, spkRes, ikatRes]) => {
      if (sjRes?.success) setSuratJalanList(sjRes.data || []);
      if (spkRes?.success) setSpkList(spkRes.data || []);
      if (ikatRes?.success) setIkatList(ikatRes.data || []);
    });
  }, []);

  useEffect(() => {
    fetchInvoices();
  }, [page, limit, search]);

  const handleOpenCreate = () => {
    setIsEditing(false);
    setEditingId(null);
    if (suratJalanList.length > 0) {
      const sj = suratJalanList[0];
      const so = salesOrders.find((s) => String(s.id) === String(sj.so_id));
      const sjQty = (sj.items || []).reduce((sum, it) => sum + Number(it.qty_kirim || it.qty || 0), 0);
      const soQty = Number(so?.items?.[0]?.qty || so?.qty_order || 0);
      const harga =
        Number(so?.items?.[0]?.harga_satuan || 0) ||
        (soQty > 0 ? Math.round(Number(so?.subtotal || so?.total_nilai || 0) / soQty) : 0);
      const qty = sjQty > 0 ? sjQty : soQty;
      const sub = qty * harga;
      const p = Number(so?.ppn || 0) > 0 ? Math.round(sub * 0.11) : 0;
      setFormData({
        sj_id: `sj_${sj.id}`,
        so_id: sj.so_id,
        customer_id: sj.customer_id || so?.customer_id,
        tanggal_invoice: new Date().toISOString().split('T')[0],
        jatuh_tempo: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        qty_ditagih: qty,
        harga_satuan_ditagih: harga,
        subtotal: sub,
        ppn: p,
        total_tagihan: sub + p,
      });
    } else {
      const firstSO = salesOrders.length ? salesOrders[0] : null;
      const billing = firstSO ? getActualBillingForSO(firstSO) : { sub: 0, p: 0, total: 0, qty: 0 };
      const harga = billing.qty > 0 ? Math.round(billing.sub / billing.qty) : 0;
      setFormData({
        sj_id: '',
        so_id: firstSO ? firstSO.id : '',
        customer_id: firstSO ? firstSO.customer_id : '',
        tanggal_invoice: new Date().toISOString().split('T')[0],
        jatuh_tempo: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
        qty_ditagih: billing.qty,
        harga_satuan_ditagih: harga,
        subtotal: billing.sub,
        ppn: billing.p,
        total_tagihan: billing.total,
      });
    }
    setIsModalOpen(true);
  };

  const handleOpenEdit = (inv) => {
    setIsEditing(true);
    setEditingId(inv.id);
    setFormData({
      so_id: inv.so_id,
      customer_id: inv.customer_id,
      tanggal_invoice: inv.tanggal_invoice,
      jatuh_tempo: inv.jatuh_tempo,
      subtotal: Number(inv.subtotal || 0),
      ppn: Number(inv.ppn || 0),
      total_tagihan: Number(inv.total_tagihan || 0),
    });
    setIsModalOpen(true);
  };

  const getActualBillingForSO = (so) => {
    if (!so) return { sub: 0, p: 0, total: 0, qty: 0 };
    const matchedSj = suratJalanList.find(
      (sj) => String(sj.so_id) === String(so.id) || (sj.nomor_so && so.nomor_so && sj.nomor_so === so.nomor_so)
    );
    const sjQty = (matchedSj?.items || []).reduce((sum, it) => sum + Number(it.qty_kirim || it.qty || 0), 0);

    const soCust = (so.nama_customer || so.customer_nama || '').trim().toLowerCase();
    const soBox = (so.items?.[0]?.nama_barang || so.nama_box || '').trim().toLowerCase();
    const matchedSpk = spkList.find(
      (s) =>
        String(s.so_id) === String(so.id) ||
        (s.customer_nama &&
          soCust &&
          (s.customer_nama.toLowerCase().includes(soCust) || soCust.includes(s.customer_nama.toLowerCase())) &&
          s.nama_box &&
          soBox &&
          (s.nama_box.toLowerCase().includes(soBox) || soBox.includes(s.nama_box.toLowerCase())))
    );
    const ikatQty = matchedSpk
      ? ikatList
          .filter((ik) => String(ik.spk_id) === String(matchedSpk.id))
          .reduce((sum, ik) => sum + Number(ik.total_barang_jadi || ik.total_pcs || 0), 0)
      : 0;

    const actualQty = sjQty > 0 ? sjQty : ikatQty;
    const soQty = Number(so.items?.[0]?.qty || so.qty_order || 0);
    const hargaSatuan =
      Number(so.items?.[0]?.harga_satuan || 0) ||
      (soQty > 0 ? Number(so.subtotal || so.total_nilai || 0) / soQty : 0);
    if (actualQty > 0 && hargaSatuan > 0) {
      const sub = actualQty * hargaSatuan;
      const hasPpn = Number(so.ppn || 0) > 0;
      const p = hasPpn ? Math.round(sub * 0.11) : 0;
      return { sub, p, total: sub + p, qty: actualQty };
    }
    const sub = Number(so.subtotal || 0);
    const p = Number(so.ppn || 0);
    const total = Number(so.total_nilai || sub + p);
    return { sub, p, total, qty: Number(so.items?.[0]?.qty || 0) };
  };

  useEffect(() => {
    if (isModalOpen && !isEditing && formData.so_id && salesOrders.length > 0) {
      const so = salesOrders.find((s) => String(s.id) === String(formData.so_id));
      if (so) {
        const { sub, p, total, qty } = getActualBillingForSO(so);
        const harga = qty > 0 ? Math.round(sub / qty) : 0;
        setFormData((prev) => ({
          ...prev,
          qty_ditagih: qty,
          harga_satuan_ditagih: harga,
          subtotal: sub,
          ppn: p,
          total_tagihan: total,
        }));
      }
    }
  }, [suratJalanList, spkList, ikatList, isModalOpen, isEditing]);

  const handleSOSelect = (soId) => {
    const so = salesOrders.find((s) => s.id === parseInt(soId, 10));
    if (so) {
      const { sub, p, total, qty } = getActualBillingForSO(so);
      const harga = qty > 0 ? Math.round(sub / qty) : 0;
      setFormData({
        ...formData,
        so_id: so.id,
        customer_id: so.customer_id,
        qty_ditagih: qty,
        harga_satuan_ditagih: harga,
        subtotal: sub,
        ppn: p,
        total_tagihan: total,
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.so_id) {
      toast.error('Pilih Sales Order terlebih dahulu!');
      return;
    }
    const payload = {
      ...formData,
      subtotal: Number(formData.subtotal || 0),
      ppn: Number(formData.ppn || 0),
      total_tagihan: Number(formData.total_tagihan || 0),
    };
    try {
      setFormLoading(true);
      if (isEditing) {
        await request.put(API_ENDPOINTS.MARKETING.INVOICE_DETAIL(editingId), payload);
        toast.success('Invoice berhasil diperbarui');
      } else {
        const res = await request.post(API_ENDPOINTS.MARKETING.INVOICES, payload);
        toast.success('Nota Penjualan berhasil diterbitkan');
        if (res.data) {
          setPrintData(res.data);
        }
      }
      setIsModalOpen(false);
      fetchInvoices();
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan Invoice');
    } finally {
      setFormLoading(false);
    }
  };

  const confirmDelete = async () => {
    try {
      setDeleteLoading(true);
      await request.delete(API_ENDPOINTS.MARKETING.INVOICE_DETAIL(deleteDialog.id));
      toast.success('Invoice berhasil dihapus');
      setDeleteDialog({ isOpen: false, id: null, name: '' });
      fetchInvoices();
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus invoice');
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Nota Penjualan (Invoices)</h1>
          <p className="text-sm text-slate-500">
            Faktur penjualan dus karton, jatuh tempo, sisa tagihan piutang, dan cetak invoice resmi.
          </p>
        </div>
        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Terbitkan Nota Penjualan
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
          placeholder="Cari No Invoice, No SO, customer..."
          className="w-full sm:w-80"
        />
        <div className="text-xs text-slate-400 font-medium">
          Total: <span className="text-slate-800 font-bold">{pagination.total}</span> Invoice Diterbitkan
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingSpinner text="Memuat daftar faktur penjualan..." />
        ) : invoices.length === 0 ? (
          <EmptyState
            title="Tidak ada Invoice"
            description="Belum ada data faktur penjualan yang tersimpan."
            action={
              <button
                onClick={handleOpenCreate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" /> Buat Invoice Sekarang
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50/80 text-xs uppercase font-semibold text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-4">Nomor & Tanggal</th>
                  <th className="px-6 py-4">Customer & Ref SO</th>
                  <th className="px-6 py-4">Jatuh Tempo</th>
                  <th className="px-6 py-4">Total Tagihan</th>
                  <th className="px-6 py-4">Sisa Piutang</th>
                  <th className="px-6 py-4">Status Bayar</th>
                  <th className="px-6 py-4 text-center">Aksi & Cetak</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{inv.nomor_invoice}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{inv.tanggal_invoice}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800">{inv.nama_customer || inv.customer_nama || 'Customer'}</div>
                      <div className="text-xs font-mono text-brand-600 mt-0.5">{inv.nomor_so}</div>
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-700">
                      {inv.jatuh_tempo}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">
                        Rp {Number(inv.total_tagihan).toLocaleString('id-ID')}
                      </div>
                      <div className="text-[11px] mt-0.5">
                        {Number(inv.ppn) > 0 ? (
                          <span className="inline-flex items-center px-1.5 py-0.2 rounded font-semibold bg-blue-50 text-blue-700 text-[10px]">
                            PPN 11%: Rp {Number(inv.ppn).toLocaleString('id-ID')}
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-1.5 py-0.2 rounded font-semibold bg-slate-100 text-slate-600 text-[10px]">
                            Non-PPN (0%)
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 font-bold text-rose-600">
                      Rp {Number(inv.sisa_tagihan).toLocaleString('id-ID')}
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={inv.status_bayar === 'Lunas' ? 'success' : 'danger'}>
                        {inv.status_bayar}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => setPrintData(inv)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-brand-50 hover:bg-brand-100 text-brand-700 text-xs font-semibold rounded-lg transition-colors"
                          title="Cetak Invoice"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Cetak
                        </button>
                        <button
                          onClick={() => handleOpenEdit(inv)}
                          className="p-1.5 text-slate-400 hover:text-brand-600 hover:bg-brand-50 rounded-lg transition-colors"
                          title="Edit Invoice"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteDialog({ isOpen: true, id: inv.id, name: inv.nomor_invoice })}
                          className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Hapus Invoice"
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

      {/* Modal Terbitkan / Edit Invoice */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={isEditing ? 'Edit Nota Penjualan / Invoice' : 'Terbitkan Nota Penjualan / Invoice'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Pilih Surat Jalan (DO) / Sales Order (SO) <span className="text-rose-500">*</span>
            </label>
            <SearchableSelect
              value={formData.sj_id || (formData.so_id ? `so_${formData.so_id}` : '')}
              onChange={(val) => {
                if (String(val).startsWith('sj_')) {
                  const sjId = String(val).replace('sj_', '');
                  const sj = suratJalanList.find((x) => String(x.id) === sjId);
                  if (sj) {
                    const so = salesOrders.find((s) => String(s.id) === String(sj.so_id));
                    const sjQty = (sj.items || []).reduce((sum, it) => sum + Number(it.qty_kirim || it.qty || 0), 0);
                    const soQty = Number(so?.items?.[0]?.qty || so?.qty_order || 0);
                    const harga =
                      Number(so?.items?.[0]?.harga_satuan || 0) ||
                      (soQty > 0 ? Math.round(Number(so?.subtotal || so?.total_nilai || 0) / soQty) : 0);
                    const qty = sjQty > 0 ? sjQty : soQty;
                    const sub = qty * harga;
                    const hasPpn = Number(so?.ppn || 0) > 0;
                    const p = hasPpn ? Math.round(sub * 0.11) : 0;
                    setFormData({
                      ...formData,
                      sj_id: val,
                      so_id: sj.so_id,
                      customer_id: sj.customer_id || so?.customer_id,
                      qty_ditagih: qty,
                      harga_satuan_ditagih: harga,
                      subtotal: sub,
                      ppn: p,
                      total_tagihan: sub + p,
                    });
                  }
                } else {
                  const soId = String(val).replace('so_', '');
                  setFormData((prev) => ({ ...prev, sj_id: '' }));
                  handleSOSelect(soId);
                }
              }}
              options={[
                ...suratJalanList.map((sj) => {
                  const so = salesOrders.find((s) => String(s.id) === String(sj.so_id));
                  const sjQty = (sj.items || []).reduce((sum, it) => sum + Number(it.qty_kirim || it.qty || 0), 0);
                  const soQty = Number(so?.items?.[0]?.qty || so?.qty_order || 0);
                  const harga =
                    Number(so?.items?.[0]?.harga_satuan || 0) ||
                    (soQty > 0 ? Math.round(Number(so?.subtotal || so?.total_nilai || 0) / soQty) : 0);
                  const qty = sjQty > 0 ? sjQty : soQty;
                  const sub = qty * harga;
                  const hasPpn = Number(so?.ppn || 0) > 0;
                  const total = sub + (hasPpn ? Math.round(sub * 0.11) : 0);
                  return {
                    value: `sj_${sj.id}`,
                    label: `${sj.nomor_sj} - ${sj.customer_nama || sj.nama_customer || so?.customer_nama || 'Customer'} (${qty.toLocaleString('id-ID')} Pcs • Rp ${total.toLocaleString('id-ID')})`,
                  };
                }),
                ...salesOrders.map((so) => {
                  const { total, qty } = getActualBillingForSO(so);
                  return {
                    value: `so_${so.id}`,
                    label: `${so.nomor_so} - ${so.nama_customer || so.customer_nama || 'Customer'} (${qty > 0 ? `${qty.toLocaleString('id-ID')} Pcs • ` : ''}Rp ${total.toLocaleString('id-ID')})`,
                  };
                }),
              ]}
              placeholder="Cari & pilih Surat Jalan (DO) atau Sales Order..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tanggal Invoice</label>
              <DatePickerInput
                value={formData.tanggal_invoice}
                onChange={(val) => setFormData({ ...formData, tanggal_invoice: val })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Jatuh Tempo Pembayaran</label>
              <DatePickerInput
                value={formData.jatuh_tempo}
                onChange={(val) => setFormData({ ...formData, jatuh_tempo: val })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Qty Ditagih (Pcs) — Bisa Diedit
              </label>
              <input
                type="number"
                min="0"
                value={formData.qty_ditagih}
                onChange={(e) => {
                  const raw = e.target.value;
                  const qty = Number(raw) || 0;
                  const harga = Number(formData.harga_satuan_ditagih) || 0;
                  const sub = qty * harga;
                  const hasPpn = Number(formData.ppn || 0) > 0;
                  const p = hasPpn ? Math.round(sub * 0.11) : 0;
                  setFormData({
                    ...formData,
                    qty_ditagih: raw,
                    subtotal: sub,
                    ppn: p,
                    total_tagihan: sub + p,
                  });
                }}
                className="w-full px-3 py-2 text-sm font-bold text-slate-900 bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Harga Satuan (Rp / Pcs)
              </label>
              <input
                type="number"
                min="0"
                value={formData.harga_satuan_ditagih}
                onChange={(e) => {
                  const raw = e.target.value;
                  const harga = Number(raw) || 0;
                  const qty = Number(formData.qty_ditagih) || 0;
                  const sub = qty * harga;
                  const hasPpn = Number(formData.ppn || 0) > 0;
                  const p = hasPpn ? Math.round(sub * 0.11) : 0;
                  setFormData({
                    ...formData,
                    harga_satuan_ditagih: raw,
                    subtotal: sub,
                    ppn: p,
                    total_tagihan: sub + p,
                  });
                }}
                className="w-full px-3 py-2 text-sm font-bold text-slate-900 bg-white border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Subtotal DPP:</span>
              <span className="font-semibold text-slate-800">Rp {Number(formData.subtotal || 0).toLocaleString('id-ID')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">PPN (11%):</span>
              <span className="font-semibold text-slate-800">Rp {Number(formData.ppn || 0).toLocaleString('id-ID')}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-sm">
              <span className="text-slate-900">Total Tagihan Invoice:</span>
              <span className="text-brand-700">Rp {Number(formData.total_tagihan || 0).toLocaleString('id-ID')}</span>
            </div>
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
              className="px-5 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 rounded-xl shadow-sm disabled:opacity-50"
            >
              {formLoading ? 'Memproses...' : isEditing ? 'Simpan Perubahan' : 'Terbitkan & Cetak Invoice'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Print Preview Modal */}
      <PrintInvoice data={printData} onClose={() => setPrintData(null)} />

      {/* Confirm Delete */}
      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        onClose={() => setDeleteDialog({ isOpen: false, id: null, name: '' })}
        onConfirm={confirmDelete}
        isLoading={deleteLoading}
        title="Hapus Invoice"
        message={`Apakah Anda yakin ingin menghapus Nota Penjualan "${deleteDialog.name}"?`}
      />
    </div>
  );
}
