import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, Layers, AlertCircle, Sliders, Info, CheckCircle2, RotateCcw, Calculator, ArrowRight, ExternalLink } from 'lucide-react';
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

const DEFAULT_TIPE = [
  { id: 1, kode: 'B/F', nama_tipe: 'B/F (B-Flute Single Wall ~3mm)', kategori: 'Corrugated', keterangan: 'Standard box packaging umum' },
  { id: 2, kode: 'C/F', nama_tipe: 'C/F (C-Flute Single Wall ~4mm)', kategori: 'Corrugated', keterangan: 'Daya tumpuk kuat beban berat' },
  { id: 3, kode: 'E/F', nama_tipe: 'E/F (E-Flute Micro Single Wall ~1.5mm)', kategori: 'Corrugated', keterangan: 'Kotak pizza, hampers & box halus' },
  { id: 4, kode: 'B/C', nama_tipe: 'B/C (Double Wall Dua Gelombang ~7mm)', kategori: 'Corrugated', keterangan: 'Dus sparepart mesin & buah ekspor' },
  { id: 5, kode: 'Duplex', nama_tipe: 'Duplex (Karton Box Makanan/Farmasi)', kategori: 'Paperboard Solid', keterangan: 'Coated white back grey (250-450 gsm)' },
  { id: 6, kode: 'Ivory', nama_tipe: 'Ivory (Karton Food Grade / Kosmetik)', kategori: 'Paperboard Solid', keterangan: 'White both sides premium higienis' },
  { id: 7, kode: 'Kraft', nama_tipe: 'Kraft (Kertas Coklat Polos)', kategori: 'Paperboard Solid', keterangan: 'Kraft liner / dus eco-friendly' },
];

export default function BahanSheetPage() {
  const navigate = useNavigate();
  const [sheetList, setSheetList] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [salesOrders, setSalesOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  // Tipe Bahan State (Duplex, Ivory, B/F, C/F, dll.)
  const [tipeList, setTipeList] = useState(DEFAULT_TIPE);
  const [isTipeModalOpen, setIsTipeModalOpen] = useState(false);
  const [isEditingTipe, setIsEditingTipe] = useState(false);
  const [tipeFormData, setTipeFormData] = useState({
    id: null,
    kode: '',
    nama_tipe: '',
    kategori: 'Corrugated',
    keterangan: '',
  });
  const [tipeFormLoading, setTipeFormLoading] = useState(false);
  const [deleteTipeDialog, setDeleteTipeDialog] = useState({ isOpen: false, id: null, kode: '' });
  const [deleteTipeLoading, setDeleteTipeLoading] = useState(false);

  // GSM Helper per flute / solid paperboard
  const getGsmFromFlute = (flute) => {
    if (flute === 'B/F') return 420;
    if (flute === 'C/F') return 435;
    if (flute === 'E/F') return 410;
    if (flute === 'B/C') return 680;
    if (flute === 'Duplex') return 310;
    if (flute === 'Ivory') return 300;
    if (flute === 'Kraft') return 275;
    return 420;
  };

  // Modal Sheet State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    id: null,
    kode_sheet: '',
    nama_sheet: '',
    supplier_id: '',
    flute: 'B/F',
    substansi: 'K125/M125/K125',
    panjang_mm: 1000,
    lebar_mm: 1200,
    stok_lembar: 3000,
    harga_per_lembar: 3100,
    nilai_index: '',
    metode_index: 'm2',
    min_stok: 500,
  });
  const [formLoading, setFormLoading] = useState(false);

  // Slot Kalkulator Index di Modal Sheet
  const [showIndexSlot, setShowIndexSlot] = useState(false);
  const [slotMetode, setSlotMetode] = useState('m2'); // 'm2' | 'kg'
  const [slotNilaiIndex, setSlotNilaiIndex] = useState('');
  const [slotGsm, setSlotGsm] = useState(420);
  const [slotUseRollWidth, setSlotUseRollWidth] = useState(true);
  const [slotRollOuts, setSlotRollOuts] = useState(1);
  const [slotRollWidthMm, setSlotRollWidthMm] = useState(1850);
  const [slotIsManualRoll, setSlotIsManualRoll] = useState(false);
  const [slotPosisiPersen, setSlotPosisiPersen] = useState(15); // Default +15% posisi harga beli supplier

  const getRecommendedSheetRoll = (lebarMm, outs) => {
    const l = Number(lebarMm) || 0;
    const o = Math.max(1, Number(outs) || 1);
    if (!l) return 1000;
    // Minimal buangan roll 2 cm (20 mm), kelipatan 50 mm
    return Math.max(1000, Math.ceil((l * o + 20) / 50) * 50);
  };

  useEffect(() => {
    if (slotUseRollWidth && !slotIsManualRoll && formData.lebar_mm) {
      setSlotRollWidthMm(getRecommendedSheetRoll(formData.lebar_mm, slotRollOuts));
    }
  }, [formData.lebar_mm, slotRollOuts, slotUseRollWidth, slotIsManualRoll]);

  // Standalone Simulator & Kalkulator Index Sheet Modal
  const [isCalcModalOpen, setIsCalcModalOpen] = useState(false);
  const [calcBoxMode, setCalcBoxMode] = useState(false);
  const [calcBoxDimensions, setCalcBoxDimensions] = useState({ p: 400, l: 200, t: 130 });
  const [calcForm, setCalcForm] = useState({
    panjang_mm: 1243,
    lebar_mm: 342,
    qty_lembar: 1000,
    flute: 'B/F',
    substansi: 'K125/M125/K125',
    gsm: 420,
    metode: 'm2', // 'm2' | 'kg'
    nilai_index: 7000,
  });

  const handleApplyBoxToSheetCalc = (p, l, t, flute) => {
    const P_box = Number(p) || 0;
    const L_box = Number(l) || 0;
    const T_box = Number(t) || 0;
    // Sesuai Catatan Resmi Client:
    // EF (+39/+9), BF (+43/+12), CF (+47/+13), BCF (+63/+24)
    let panjangExtra = 43;
    let lebarExtra = 12;
    if (flute === 'C/F') { panjangExtra = 47; lebarExtra = 13; }
    else if (flute === 'B/C' || flute === 'B/C Double Wall') { panjangExtra = 63; lebarExtra = 24; }
    else if (flute === 'E/F') { panjangExtra = 39; lebarExtra = 9; }
    else if (flute === 'Duplex' || flute === 'Ivory') { panjangExtra = 25; lebarExtra = 5; }

    const P_sheet = ((P_box + L_box) * 2) + panjangExtra;
    const L_sheet = L_box + T_box + lebarExtra;

    setCalcForm((prev) => ({
      ...prev,
      panjang_mm: P_sheet,
      lebar_mm: L_sheet
    }));
    toast.success(`Ukuran sheet otomatis dihitung: ${L_sheet} x ${P_sheet} mm (LxP)`);
  };

  // Confirm Delete Sheet
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, id: null, name: '' });
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchSuppliers = async () => {
    try {
      const res = await request.get(API_ENDPOINTS.PURCHASING.SUPPLIERS, { limit: 100 });
      if (res.success) setSuppliers(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchTipeList = async () => {
    try {
      const res = await request.get(API_ENDPOINTS.PURCHASING.TIPE_SHEET, { all: 'true' });
      if (res.success && Array.isArray(res.data) && res.data.length > 0) {
        setTipeList(res.data);
      }
    } catch (err) {
      console.error('Fetch tipe sheet:', err);
    }
  };

  const fetchSheets = async () => {
    try {
      setLoading(true);
      const res = await request.get(API_ENDPOINTS.PURCHASING.BAHAN_SHEET, {
        page,
        limit,
        search,
      });
      if (res.success) {
        setSheetList(res.data);
        setPagination(res.pagination);
      }
    } catch (err) {
      toast.error('Gagal memuat bahan sheet: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSuppliers();
    fetchTipeList();
    request
      .get(API_ENDPOINTS.MARKETING.SALES_ORDERS, { limit: 100 })
      .then((res) => {
        if (res?.success) setSalesOrders(res.data || []);
      })
      .catch(() => {});
    request
      .get(API_ENDPOINTS.MARKETING.PRODUCTS, { limit: 100 })
      .then((res) => {
        if (res?.success) setProducts(res.data || []);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchSheets();
  }, [page, limit, search]);

  const handleOpenCreate = () => {
    setIsEditing(false);
    const initialFlute = tipeList.length ? tipeList[0].kode : 'B/F';
    setFormData({
      id: null,
      kode_sheet: '',
      nama_sheet: '',
      supplier_id: suppliers.length ? suppliers[0].id : '',
      flute: initialFlute,
      substansi: 'K125/M125/K125',
      panjang_mm: 1000,
      lebar_mm: 1200,
      stok_lembar: 3000,
      harga_per_lembar: 3100,
      nilai_index: '',
      metode_index: 'm2',
      min_stok: 500,
    });
    setSlotMetode('m2');
    setSlotNilaiIndex('');
    setSlotGsm(getGsmFromFlute(initialFlute));
    setSlotUseRollWidth(true);
    setSlotRollOuts(1);
    setSlotIsManualRoll(false);
    setSlotRollWidthMm(getRecommendedSheetRoll(1200, 1));
    setSlotPosisiPersen(15);
    setShowIndexSlot(false);
    setIsModalOpen(true);
  };

  const handleApplyOffcutTemplate = () => {
    setFormData((prev) => ({
      ...prev,
      nama_sheet: prev.nama_sheet.startsWith('[OFFCUT]') ? prev.nama_sheet : `[OFFCUT] Sisa Potongan Sheet ${prev.panjang_mm}x${prev.lebar_mm}`,
      harga_per_lembar: 0,
    }));
    toast.success('Template Sisa Potongan diterapkan (Harga Beli Rp 0 untuk efisiensi SPK)');
  };

  const handleOpenEdit = (item) => {
    setIsEditing(true);
    setFormData({
      id: item.id,
      kode_sheet: item.kode_sheet,
      nama_sheet: item.nama_sheet,
      supplier_id: item.supplier_id || (suppliers.length ? suppliers[0].id : ''),
      flute: item.flute || 'B/F',
      substansi: item.substansi || 'K125/M125/K125',
      panjang_mm: item.panjang_mm || 1000,
      lebar_mm: item.lebar_mm || 1200,
      stok_lembar: item.stok_lembar || 0,
      harga_per_lembar: item.harga_per_lembar || 0,
      nilai_index: item.nilai_index || '',
      metode_index: item.metode_index || 'm2',
      min_stok: item.min_stok || 500,
    });
    setSlotMetode(item.metode_index || 'm2');
    setSlotNilaiIndex(item.nilai_index ? String(item.nilai_index) : '');
    setSlotGsm(getGsmFromFlute(item.flute || 'B/F'));
    setShowIndexSlot(Boolean(item.nilai_index));
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nama_sheet.trim()) {
      toast.error('Nama sheet wajib diisi!');
      return;
    }

    try {
      setFormLoading(true);
      if (isEditing) {
        await request.put(API_ENDPOINTS.PURCHASING.BAHAN_SHEET_DETAIL(formData.id), formData);
        toast.success('Bahan sheet berhasil diperbarui');
      } else {
        await request.post(API_ENDPOINTS.PURCHASING.BAHAN_SHEET, formData);
        toast.success('Bahan sheet baru berhasil ditambahkan');
      }
      setIsModalOpen(false);
      fetchSheets();
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan bahan sheet');
    } finally {
      setFormLoading(false);
    }
  };

  const confirmDelete = async () => {
    try {
      setDeleteLoading(true);
      await request.delete(API_ENDPOINTS.PURCHASING.BAHAN_SHEET_DETAIL(deleteDialog.id));
      toast.success('Bahan sheet berhasil dihapus');
      setDeleteDialog({ isOpen: false, id: null, name: '' });
      fetchSheets();
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus sheet');
    } finally {
      setDeleteLoading(false);
    }
  };

  // ----------------------------------------------------
  // Tipe Bahan CRUD Handlers
  // ----------------------------------------------------
  const handleResetTipeForm = () => {
    setIsEditingTipe(false);
    setTipeFormData({
      id: null,
      kode: '',
      nama_tipe: '',
      kategori: 'Corrugated',
      keterangan: '',
    });
  };

  const handleEditTipe = (t) => {
    setIsEditingTipe(true);
    setTipeFormData({
      id: t.id,
      kode: t.kode,
      nama_tipe: t.nama_tipe,
      kategori: t.kategori || 'Corrugated',
      keterangan: t.keterangan || '',
    });
  };

  const handleSaveTipe = async (e) => {
    e.preventDefault();
    if (!tipeFormData.kode.trim() || !tipeFormData.nama_tipe.trim()) {
      toast.error('Kode dan Nama Tipe Bahan wajib diisi!');
      return;
    }

    try {
      setTipeFormLoading(true);
      if (isEditingTipe) {
        await request.put(API_ENDPOINTS.PURCHASING.TIPE_SHEET_DETAIL(tipeFormData.id), tipeFormData);
        toast.success(`Tipe bahan ${tipeFormData.kode} berhasil diperbarui`);
      } else {
        await request.post(API_ENDPOINTS.PURCHASING.TIPE_SHEET, tipeFormData);
        toast.success(`Tipe bahan baru ${tipeFormData.kode} berhasil ditambahkan`);
      }
      handleResetTipeForm();
      fetchTipeList();
    } catch (err) {
      toast.error(err.message || 'Gagal menyimpan tipe bahan');
    } finally {
      setTipeFormLoading(false);
    }
  };

  const confirmDeleteTipe = async () => {
    try {
      setDeleteTipeLoading(true);
      await request.delete(API_ENDPOINTS.PURCHASING.TIPE_SHEET_DETAIL(deleteTipeDialog.id));
      toast.success(`Tipe bahan ${deleteTipeDialog.kode} berhasil dihapus`);
      setDeleteTipeDialog({ isOpen: false, id: null, kode: '' });
      fetchTipeList();
    } catch (err) {
      toast.error(err.message || 'Gagal menghapus tipe bahan');
    } finally {
      setDeleteTipeLoading(false);
    }
  };

  const getFluteBadgeVariant = (flute) => {
    if (flute === 'Duplex') return 'purple';
    if (flute === 'Ivory') return 'success';
    if (flute === 'Kraft') return 'default';
    return 'warning';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Master Bahan Baku Sheet & Karton</h1>
          <p className="text-sm text-slate-500">
            Karton lembaran corrugated (B/F, C/F, E/F, B/C), Duplex, Ivory, ukuran (P x L mm), substansi, dan stok lembar.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            onClick={() => setIsCalcModalOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-sm font-semibold shadow-sm transition-all"
            title="Kalkulator & Simulator Index Supplier (Rp/m² atau Rp/kg)"
          >
            <Calculator className="w-4 h-4 text-emerald-600" />
            Kalkulator Index Sheet
          </button>
          <button
            onClick={() => {
              handleResetTipeForm();
              setIsTipeModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-sm font-semibold shadow-sm transition-all"
          >
            <Sliders className="w-4 h-4 text-amber-600" />
            Kelola Tipe Bahan (Duplex/Ivory/Flute)
          </button>
          <button
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-all"
          >
            <Plus className="w-4 h-4" />
            Tambah Bahan Sheet
          </button>
        </div>
      </div>

      {/* Info Banner Alur Sisa Potongan / Offcut Layak Pakai */}
      <div className="bg-gradient-to-r from-amber-50/80 via-orange-50/40 to-white p-4 rounded-2xl border border-amber-200/60 shadow-sm flex items-start gap-3.5">
        <div className="p-2 bg-amber-500/10 rounded-xl text-amber-700 mt-0.5">
          <Info className="w-5 h-5" />
        </div>
        <div className="text-xs text-slate-600 space-y-1">
          <div className="font-bold text-slate-800 text-sm flex items-center gap-2">
            <span>Alur Pengelolaan Sisa Potongan Sheet (Offcut Layak Pakai)</span>
            <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-100 text-emerald-800 rounded-full">
              SOP Efisiensi Produksi
            </span>
          </div>
          <p className="leading-relaxed">
            Jika proses potong SPK menyisakan lembaran sheet yang masih lebar (misal <strong>3/4 terpakai</strong> untuk box utama, dan <strong>1/4 sisa layak pakai</strong> untuk box kecil / partisi), catat sisa tersebut di sini dengan nama diawali <code className="bg-amber-100/80 px-1.5 py-0.5 rounded text-amber-900 font-semibold font-mono">[OFFCUT]</code> dan harga beli <strong>Rp 0</strong>. Saat PPIC membuat SPK baru untuk box ukuran kecil, bahan sisa offcut ini langsung dapat dipilih di menu SPK!
          </p>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <SearchInput
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Cari kode sheet, nama, flute/duplex/ivory, substansi..."
          className="w-full sm:w-80"
        />
        <div className="text-xs text-slate-400 font-medium">
          Total: <span className="text-slate-800 font-bold">{pagination.total}</span> Ukuran Sheet & Karton Terdaftar
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <LoadingSpinner text="Memuat stok lembaran sheet & karton..." />
        ) : sheetList.length === 0 ? (
          <EmptyState
            title="Bahan sheet tidak ditemukan"
            description="Belum ada ukuran sheet karton yang tersimpan."
            action={
              <button
                onClick={handleOpenCreate}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-700 bg-amber-50 hover:bg-amber-100 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Sheet Baru
              </button>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50/80 text-xs uppercase font-semibold text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="px-6 py-4 min-w-[240px] whitespace-nowrap">Kode & Deskripsi Sheet</th>
                  <th className="px-6 py-4 min-w-[170px] whitespace-nowrap">Ukuran (P x L mm)</th>
                  <th className="px-6 py-4 min-w-[150px] whitespace-nowrap">Tipe & Substansi</th>
                  <th className="px-6 py-4 min-w-[180px] whitespace-nowrap">Supplier Utama</th>
                  <th className="px-6 py-4 min-w-[160px] whitespace-nowrap">Harga Beli / Lembar</th>
                  <th className="px-6 py-4 min-w-[140px] whitespace-nowrap">Stok Lembar</th>
                  <th className="px-6 py-4 min-w-[100px] text-center whitespace-nowrap">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sheetList.map((s) => {
                  const isLow = Number(s.stok_lembar) <= Number(s.min_stok);
                  const isOffcut = s.nama_sheet.toUpperCase().includes('[OFFCUT]');
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">{s.nama_sheet}</span>
                          {isOffcut && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 rounded whitespace-nowrap">
                              Sisa Offcut
                            </span>
                          )}
                        </div>
                        <div className="inline-block text-xs font-mono font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60 mt-1 whitespace-nowrap">
                          {s.kode_sheet}
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono font-bold text-slate-800 text-xs whitespace-nowrap">
                        {s.panjang_mm} x {s.lebar_mm} mm
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge variant={getFluteBadgeVariant(s.flute)} className="whitespace-nowrap">{s.flute}</Badge>
                        <div className="text-xs font-medium text-slate-600 mt-1 whitespace-nowrap">{s.substansi}</div>
                      </td>
                      <td className="px-6 py-4 text-slate-700 font-medium whitespace-nowrap">
                        {s.supplier_nama || 'PT. Fajar Surya Wisesa'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-bold text-slate-900">Rp {Number(s.harga_per_lembar).toLocaleString('id-ID')}</div>
                        {s.nilai_index ? (
                          <div className="text-[10px] text-emerald-700 font-semibold font-mono mt-0.5 whitespace-nowrap">
                            Idx: Rp {Number(s.nilai_index).toLocaleString('id-ID')}/{s.metode_index === 'kg' ? 'kg' : 'm²'}
                          </div>
                        ) : null}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`text-base font-extrabold ${isLow ? 'text-rose-600' : 'text-emerald-700'}`}>
                          {Number(s.stok_lembar).toLocaleString('id-ID')} Lbr
                        </span>
                        {isLow ? (
                          <div className="text-[10px] text-rose-500 font-semibold mt-0.5 whitespace-nowrap">Stok menipis</div>
                        ) : (
                          <div className="text-[10px] text-slate-400 mt-0.5 whitespace-nowrap">Min: {s.min_stok} Lbr</div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenEdit(s)}
                            className="p-1.5 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors cursor-pointer"
                            title="Edit Sheet"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteDialog({ isOpen: true, id: s.id, name: s.nama_sheet })}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                            title="Hapus Sheet"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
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

      {/* Modal Form Tambah / Edit Sheet */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={isEditing ? 'Ubah Data Bahan Sheet & Karton' : 'Tambah Bahan Sheet & Karton Baru'}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {!isEditing && (products.length > 0 || salesOrders.length > 0) && (
            <div className="p-3 bg-brand-50/70 border border-brand-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 gap-3">
              {products.length > 0 && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-emerald-900">
                    📦 Ambil dari Katalog Box & Sheet (Estimasi)
                  </label>
                  <SearchableSelect
                    value=""
                    onChange={(val) => {
                      const prod = products.find((p) => String(p.id) === String(val));
                      if (prod) {
                        const pBox = Number(prod.panjang_mm || prod.panjang || 0);
                        const lBox = Number(prod.lebar_mm || prod.lebar || 0);
                        const tBox = Number(prod.tinggi_mm || prod.tinggi || 0);
                        const flute = prod.tipe_flute || formData.flute || 'B/F';
                        let pExtra = 43;
                        let lExtra = 12;
                        if (flute.includes('C/F') || flute.includes('CF')) { pExtra = 47; lExtra = 13; }
                        else if (flute.includes('B/C') || flute.includes('BC')) { pExtra = 63; lExtra = 24; }
                        else if (flute.includes('E/F') || flute.includes('EF')) { pExtra = 39; lExtra = 9; }
                        const pSheet = Number(prod.panjang_sheet) || (pBox && lBox ? (pBox + lBox) * 2 + pExtra : 1000);
                        const lSheet = Number(prod.lebar_sheet) || (lBox && tBox ? lBox + tBox + lExtra : 1200);
                        setFormData((prev) => ({
                          ...prev,
                          nama_sheet: `KARTON SHEET ${prod.nama_barang || prod.nama_box || ''} (${pSheet}x${lSheet})`.trim(),
                          flute,
                          substansi: prod.substansi || prev.substansi,
                          panjang_mm: pSheet,
                          lebar_mm: lSheet,
                          stok_lembar: 0,
                        }));
                        toast.success(`Ukuran sheet ${pSheet}×${lSheet} mm dari "${prod.nama_barang}" dimuat!`);
                      }
                    }}
                    options={products.map((p) => ({
                      value: p.id,
                      label: `${p.nama_barang || p.nama_box} ${p.customer_nama ? `(${p.customer_nama})` : ''} — ${p.lebar_sheet || '?'}×${p.panjang_sheet || '?'} mm`,
                    }))}
                    placeholder="-- Pilih dari Katalog Box & Sheet --"
                  />
                </div>
              )}

              {salesOrders.length > 0 && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-brand-900">
                    ⚡ Ambil dari Sales Order (SO)
                  </label>
                  <SearchableSelect
                    value=""
                    onChange={(val) => {
                      const so = salesOrders.find((o) => String(o.id) === String(val));
                      if (so) {
                        const firstItem = so.items?.[0] || {};
                        const matchedProd = products.find(
                          (p) =>
                            (firstItem.product_id && String(p.id) === String(firstItem.product_id)) ||
                            (firstItem.nama_barang && p.nama_barang?.toLowerCase() === firstItem.nama_barang.toLowerCase())
                        );
                        const namaBox = firstItem.nama_barang || so.nama_box || so.nama_barang || 'Box';
                        const flute = matchedProd?.tipe_flute || so.tipe_flute || formData.flute;
                        const substansi = matchedProd?.substansi || so.substansi || formData.substansi;
                        const pSheet = Number(matchedProd?.panjang_sheet || so.panjang_sheet || so.panjang || 1000);
                        const lSheet = Number(matchedProd?.lebar_sheet || so.lebar_sheet || so.lebar || 1200);
                        setFormData((prev) => ({
                          ...prev,
                          nama_sheet: `KARTON SHEET ${namaBox} (${lSheet}x${pSheet})`.trim(),
                          flute,
                          substansi,
                          panjang_mm: pSheet,
                          lebar_mm: lSheet,
                          stok_lembar: 0,
                        }));
                        toast.success(`Data sheet dari ${so.nomor_so} (${lSheet}×${pSheet} mm) dimuat!`);
                      }
                    }}
                    options={salesOrders.map((so) => {
                      const itemNama = so.items?.[0]?.nama_barang || so.nama_box || so.nama_barang || 'Box';
                      return {
                        value: so.id,
                        label: `${so.nomor_so} - ${so.customer_nama || 'Customer'} (${itemNama})`,
                      };
                    })}
                    placeholder="-- Pilih SO --"
                  />
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Sheet</label>
              <input
                type="text"
                value={formData.kode_sheet}
                onChange={(e) => setFormData({ ...formData, kode_sheet: e.target.value })}
                placeholder="BBS-005 (Otomatis jika kosong)"
                className="w-full px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700">Tipe Bahan / Flute</label>
                <button
                  type="button"
                  onClick={() => setIsTipeModalOpen(true)}
                  className="text-[11px] text-amber-700 hover:underline font-semibold"
                >
                  + Kelola Tipe
                </button>
              </div>
              <SearchableSelect
                options={(tipeList.length > 0 ? tipeList : DEFAULT_TIPE).map((t) => ({
                  value: t.kode,
                  label: `${t.kode} - ${t.nama_tipe} (${t.kategori || 'Corrugated'})`,
                }))}
                value={formData.flute}
                onChange={(val) => setFormData({ ...formData, flute: val })}
                placeholder="-- Pilih Tipe / Flute --"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                Nama Lembaran Sheet <span className="text-rose-500">*</span>
              </label>
              <button
                type="button"
                onClick={handleApplyOffcutTemplate}
                className="text-[11px] text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2 py-0.5 rounded font-semibold transition-colors"
                title="Tandai sebagai sisa potongan SPK layak pakai dengan harga Rp 0"
              >
                + Template Sisa Offcut
              </button>
            </div>
            <input
              type="text"
              required
              value={formData.nama_sheet}
              onChange={(e) => setFormData({ ...formData, nama_sheet: e.target.value })}
              placeholder="Contoh: Karton Sheet B/F 1000x1200 / [OFFCUT] Sheet 1000x250"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Panjang (mm)</label>
              <input
                type="number"
                value={formData.panjang_mm}
                onChange={(e) => setFormData({ ...formData, panjang_mm: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lebar (mm)</label>
              <input
                type="number"
                value={formData.lebar_mm}
                onChange={(e) => setFormData({ ...formData, lebar_mm: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Substansi / Gramatur</label>
              <input
                type="text"
                value={formData.substansi}
                onChange={(e) => setFormData({ ...formData, substansi: e.target.value })}
                placeholder="K125/M125/K125 atau 310 gsm"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Supplier Sheet</label>
              <SearchableSelect
                options={suppliers.map((s) => ({
                  value: s.id,
                  label: s.nama_supplier,
                }))}
                value={formData.supplier_id}
                onChange={(val) => setFormData({ ...formData, supplier_id: val })}
                placeholder="-- Pilih Supplier Sheet --"
              />
            </div>
          </div>

          {/* Slot Hitung Otomatis dari Index Supplier */}
          <div className="bg-gradient-to-r from-emerald-50/90 to-teal-50/60 p-3.5 rounded-2xl border border-emerald-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-emerald-600 text-white rounded-lg">
                  <Calculator className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                    Slot Hitung Otomatis dari Index Supplier
                    <span className="text-[10px] px-1.5 py-0.5 bg-emerald-200 text-emerald-900 rounded font-semibold">Fitur Cerdas</span>
                  </div>
                  <div className="text-[11px] text-emerald-700">Hitung harga lembar berdasarkan index Rp/m² atau Rp/kg supplier</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIndexSlot(!showIndexSlot)}
                className="text-xs font-semibold text-emerald-800 bg-white hover:bg-emerald-100 px-2.5 py-1 rounded-lg border border-emerald-300 transition-colors"
              >
                {showIndexSlot ? 'Tutup Slot' : 'Buka Slot Index'}
              </button>
            </div>

            {showIndexSlot && (
              <div className="mt-3 pt-3 border-t border-emerald-200/70 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-emerald-950 mb-1">Metode Index</label>
                    <SearchableSelect
                      options={[
                        { value: 'm2', label: 'Index Luas (Rp / m²)' },
                        { value: 'kg', label: 'Index Berat Tonase (Rp / kg)' },
                      ]}
                      value={slotMetode}
                      onChange={(val) => setSlotMetode(val)}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-emerald-950 mb-1">
                      Nilai Index ({slotMetode === 'kg' ? 'Rp/kg' : 'Rp/m²'})
                    </label>
                    <input
                      type="number"
                      placeholder={slotMetode === 'kg' ? 'Contoh: 12000' : 'Contoh: 4450'}
                      value={slotNilaiIndex}
                      onChange={(e) => setSlotNilaiIndex(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-300 rounded-xl font-semibold"
                    />
                  </div>
                  {slotMetode === 'kg' ? (
                    <div>
                      <label className="block text-[11px] font-semibold text-emerald-950 mb-1">Estimasi GSM (gr/m²)</label>
                      <input
                        type="number"
                        value={slotGsm}
                        onChange={(e) => setSlotGsm(Number(e.target.value) || 0)}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-300 rounded-xl"
                      />
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-semibold text-emerald-950 mb-1">
                        Posisi Beli Supplier (%)
                      </label>
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          step="any"
                          value={slotPosisiPersen}
                          onChange={(e) => setSlotPosisiPersen(e.target.value)}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-emerald-300 rounded-xl font-bold text-amber-800"
                          placeholder="Contoh: 7.5 atau 15"
                        />
                        <span className="text-xs font-bold text-emerald-900">%</span>
                      </div>
                    </div>
                  )}
                </div>

                {slotMetode === 'kg' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-emerald-950 mb-1">
                        Posisi Beli Supplier (%)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          step="any"
                          value={slotPosisiPersen}
                          onChange={(e) => setSlotPosisiPersen(e.target.value)}
                          className="w-24 px-2.5 py-1.5 text-xs bg-white border border-emerald-300 rounded-xl font-bold text-amber-800"
                          placeholder="7.5"
                        />
                        <span className="text-xs font-bold text-emerald-900">%</span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Preset cepat Posisi Beli Supplier & Pengaturan Roll */}
                <div className="p-2.5 bg-white/80 border border-emerald-200 rounded-xl space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 cursor-pointer font-semibold text-emerald-950">
                      <input
                        type="checkbox"
                        checked={slotUseRollWidth}
                        onChange={(e) => setSlotUseRollWidth(e.target.checked)}
                        className="w-4 h-4 text-emerald-600 rounded"
                      />
                      <span>Hitung Pakai Lebar Roll Supplier (Min Buangan 2 cm)</span>
                    </label>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-slate-500 mr-1">Posisi %:</span>
                      {[0, 10, 15, 20].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setSlotPosisiPersen(pct)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border transition-colors ${
                            Number(slotPosisiPersen) === pct
                              ? 'bg-amber-600 text-white border-amber-600'
                              : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {pct === 0 ? '0%' : `+${pct}%`}
                        </button>
                      ))}
                    </div>
                  </div>

                  {slotUseRollWidth && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 border-t border-emerald-100">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-600 mb-1">Jumlah Out</label>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={slotRollOuts}
                          onChange={(e) => setSlotRollOuts(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-full px-2.5 py-1 text-xs font-bold bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[10px] font-semibold text-slate-600">Lebar Roll (mm)</label>
                          <button
                            type="button"
                            onClick={() => {
                              setSlotRollWidthMm(getRecommendedSheetRoll(formData.lebar_mm, slotRollOuts));
                              setSlotIsManualRoll(false);
                            }}
                            className="text-[10px] text-emerald-700 font-bold hover:underline"
                          >
                            ⚡ Auto
                          </button>
                        </div>
                        <input
                          type="number"
                          min="500"
                          max="4000"
                          step="10"
                          value={slotRollWidthMm}
                          onChange={(e) => {
                            setSlotRollWidthMm(Number(e.target.value) || 0);
                            setSlotIsManualRoll(true);
                          }}
                          className="w-full px-2.5 py-1 text-xs font-bold bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1 flex flex-col justify-center bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-500">Sisa Buangan:</span>
                        {(() => {
                          const totalL = (Number(formData.lebar_mm) || 0) * slotRollOuts;
                          const buangan = (Number(slotRollWidthMm) || 0) - totalL;
                          return (
                            <span className={`text-[11px] font-bold font-mono ${buangan < 20 ? 'text-rose-600' : 'text-emerald-700'}`}>
                              {buangan} mm ({(buangan / 10).toFixed(1)} cm)
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  )}
                </div>

                {/* Hasil Kalkulasi Slot */}
                {(() => {
                  const p_m = Number(formData.panjang_mm || 0) / 1000;
                  const l_m = Number(formData.lebar_mm || 0) / 1000;
                  const luas_net_m2 = p_m * l_m;
                  const outs = Math.max(1, Number(slotRollOuts) || 1);
                  const roll_m = (Number(slotRollWidthMm) || 0) / 1000;
                  const luas_tagihan_m2 = slotUseRollWidth && roll_m > 0
                    ? (roll_m * p_m) / outs
                    : luas_net_m2;

                  const valIndex = Number(slotNilaiIndex || 0);
                  let basePrice = 0;
                  let berat_kg = 0;

                  if (slotMetode === 'm2') {
                    basePrice = Math.round(luas_tagihan_m2 * valIndex);
                  } else {
                    berat_kg = luas_tagihan_m2 * (Number(slotGsm || 0) / 1000);
                    basePrice = Math.round(berat_kg * valIndex);
                  }

                  const posPct = Number(slotPosisiPersen) || 0;
                  const posSelisih = Math.round(basePrice * (posPct / 100));
                  const calculatedPrice = basePrice + posSelisih;

                  return (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/95 p-3 rounded-xl border border-emerald-200">
                      <div className="text-xs text-slate-700 space-y-1">
                        <div className="text-[11px] text-slate-500">
                          Luas Bersih: <span className="font-semibold text-slate-700">{luas_net_m2.toFixed(4)} m²</span>
                          {slotUseRollWidth && (
                            <span className="ml-2">
                              • Tagihan Roll ({(roll_m * 100).toFixed(0)} cm): <span className="font-semibold text-brand-700">{luas_tagihan_m2.toFixed(4)} m²</span>
                            </span>
                          )}
                          {slotMetode === 'kg' && (
                            <span className="ml-2">
                              • Berat: <span className="font-semibold">{(berat_kg * 1000).toFixed(0)} gr</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-600">
                          Harga Dasar: <span className="font-bold text-slate-800">Rp {basePrice.toLocaleString('id-ID')}</span>
                          {posPct !== 0 && (
                            <span className="ml-2 text-amber-700 font-semibold">
                              ({posPct > 0 ? `+${posPct}%` : `${posPct}%`}: {posSelisih >= 0 ? '+' : ''}Rp {posSelisih.toLocaleString('id-ID')})
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500 bg-slate-50 px-2 py-1 rounded border border-slate-200/80">
                          Rumus: {slotUseRollWidth && roll_m > 0
                            ? `((${roll_m.toFixed(2)}m × ${p_m.toFixed(3)}m)${outs > 1 ? ` ÷ ${outs}` : ''})`
                            : `(${l_m.toFixed(3)}m × ${p_m.toFixed(3)}m)`}
                          {slotMetode === 'kg' ? ` × (${slotGsm}gr ÷ 1000)` : ''} × Rp {valIndex.toLocaleString('id-ID')}
                          {posPct !== 0 ? ` ${posPct > 0 ? '+' : ''}${posPct}%` : ''} = Rp {calculatedPrice.toLocaleString('id-ID')}
                        </div>
                        <div className="text-emerald-950 font-bold">
                          Harga Beli Supplier: <span className="text-sm text-emerald-700">Rp {calculatedPrice.toLocaleString('id-ID')}</span> / lembar
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={calculatedPrice <= 0}
                        onClick={() => {
                          setFormData((prev) => ({
                            ...prev,
                            harga_per_lembar: calculatedPrice,
                            nilai_index: valIndex,
                            metode_index: slotMetode,
                          }));
                          toast.success(`Harga Beli Rp ${calculatedPrice.toLocaleString('id-ID')} berhasil diterapkan ke form`);
                        }}
                        className="px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 rounded-lg shadow-sm whitespace-nowrap"
                      >
                        Terapkan ke Harga Beli
                      </button>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Harga Beli / Lembar</label>
              <input
                type="number"
                value={formData.harga_per_lembar}
                onChange={(e) => setFormData({ ...formData, harga_per_lembar: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl font-bold text-slate-900"
              />
              <span className="text-[10px] text-slate-400 italic">Bisa diketik manual jika harga nego / 0 jika offcut</span>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Stok Lembar</label>
              <input
                type="number"
                value={formData.stok_lembar}
                onChange={(e) => setFormData({ ...formData, stok_lembar: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
              <span className="text-[10px] text-slate-400 italic">Stok fisik di gudang (isi 0 jika baru mau PO)</span>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Batas Min Stok</label>
              <input
                type="number"
                value={formData.min_stok}
                onChange={(e) => setFormData({ ...formData, min_stok: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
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
              className="px-5 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-sm disabled:opacity-50"
            >
              {formLoading ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan' : 'Tambah Sheet'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Kelola Master Tipe Bahan (Duplex / Ivory / Corrugated) */}
      <Modal
        isOpen={isTipeModalOpen}
        onClose={() => setIsTipeModalOpen(false)}
        title="Kelola Master Tipe Bahan Sheet & Karton"
        size="lg"
      >
        <div className="space-y-6">
          {/* Form Tambah/Edit Tipe */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                {isEditingTipe ? `Edit Tipe Bahan: ${tipeFormData.kode}` : 'Tambah Pilihan Tipe Bahan Baru'}
              </h3>
              {isEditingTipe && (
                <button
                  type="button"
                  onClick={handleResetTipeForm}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Batal Edit
                </button>
              )}
            </div>
            <form onSubmit={handleSaveTipe} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kode Singkat <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Duplex / Ivory / E/F"
                    value={tipeFormData.kode}
                    onChange={(e) => setTipeFormData({ ...tipeFormData, kode: e.target.value })}
                    className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama / Deskripsi Lengkap <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Karton Duplex Coated 310g"
                    value={tipeFormData.nama_tipe}
                    onChange={(e) => setTipeFormData({ ...tipeFormData, nama_tipe: e.target.value })}
                    className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
                  <SearchableSelect
                    options={[
                      { value: 'Corrugated', label: 'Corrugated (Bergelombang)' },
                      { value: 'Paperboard Solid', label: 'Paperboard Solid (Duplex/Ivory/Art Paper)' },
                      { value: 'Lainnya', label: 'Lainnya' },
                    ]}
                    value={tipeFormData.kategori}
                    onChange={(val) => setTipeFormData({ ...tipeFormData, kategori: val })}
                  />
                </div>
              </div>
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <input
                  type="text"
                  placeholder="Keterangan kegunaan (contoh: Kemasan box makanan, dus farmasi, atau box pizza)"
                  value={tipeFormData.keterangan}
                  onChange={(e) => setTipeFormData({ ...tipeFormData, keterangan: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-xl"
                />
                <button
                  type="submit"
                  disabled={tipeFormLoading}
                  className="w-full sm:w-auto px-4 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-xl shadow-sm whitespace-nowrap disabled:opacity-50"
                >
                  {tipeFormLoading ? 'Menyimpan...' : isEditingTipe ? 'Simpan Perubahan' : '+ Tambah Tipe'}
                </button>
              </div>
            </form>
          </div>

          {/* List Tipe Bahan Terdaftar */}
          <div>
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
              Daftar Tipe Bahan Terdaftar ({tipeList.length})
            </h3>
            <div className="border border-slate-200 rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 text-slate-700 uppercase font-semibold border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Kode</th>
                    <th className="px-4 py-2.5">Nama Tipe</th>
                    <th className="px-4 py-2.5">Kategori</th>
                    <th className="px-4 py-2.5">Keterangan</th>
                    <th className="px-4 py-2.5 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tipeList.map((t) => (
                    <tr key={t.id || t.kode} className="hover:bg-slate-50/60">
                      <td className="px-4 py-2.5 font-bold text-slate-900 font-mono">
                        <Badge variant={getFluteBadgeVariant(t.kode)}>{t.kode}</Badge>
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-800">{t.nama_tipe}</td>
                      <td className="px-4 py-2.5 text-slate-600">{t.kategori || 'Corrugated'}</td>
                      <td className="px-4 py-2.5 text-slate-500 italic max-w-xs truncate">{t.keterangan || '-'}</td>
                      <td className="px-4 py-2.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleEditTipe(t)}
                            className="p-1 text-slate-400 hover:text-amber-600 hover:bg-amber-50 rounded"
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteTipeDialog({ isOpen: true, id: t.id, kode: t.kode })}
                            className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded"
                            title="Hapus"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              onClick={() => setIsTipeModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
            >
              Selesai & Tutup
            </button>
          </div>
        </div>
      </Modal>

      {/* Modal Kalkulator & Simulator Index Sheet Supplier */}
      <Modal
        isOpen={isCalcModalOpen}
        onClose={() => setIsCalcModalOpen(false)}
        title="Kalkulator & Simulator Index Sheet Supplier"
        size="lg"
      >
        <div className="space-y-5">
          <div className="bg-emerald-50/70 p-3.5 rounded-2xl border border-emerald-200 text-xs text-emerald-950 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-emerald-600 text-white rounded-xl mt-0.5 shrink-0">
                <Calculator className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm text-emerald-900 mb-0.5">Rumus Index Harga Supplier Corrugated</div>
                <p className="text-emerald-800 leading-relaxed text-[11px]">
                  Hitung harga sheet dari <strong>Index Luas (Rp / m²)</strong> atau <strong>Index Berat Tonase (Rp / kg)</strong>.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => { setIsCalcModalOpen(false); navigate('/marketing/estimasi-harga'); }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-xs font-bold transition-colors shrink-0 shadow-2xs"
            >
              Kalkulator Harga Dus (Margin/Diskon) <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Toggle: Hitung dari Box vs Input Sheet Langsung */}
          <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Pilihan Input Dimensi:
              </span>
              <div className="flex items-center gap-1.5 bg-white p-1 border border-slate-200 rounded-lg">
                <button
                  type="button"
                  onClick={() => setCalcBoxMode(false)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded ${!calcBoxMode ? 'bg-slate-800 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  Sheet Langsung (P x L)
                </button>
                <button
                  type="button"
                  onClick={() => setCalcBoxMode(true)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded ${calcBoxMode ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  Dari Ukuran Box (P x L x T)
                </button>
              </div>
            </div>

            {calcBoxMode && (
              <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-200 items-end">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Panjang Box (mm)</label>
                  <input
                    type="number"
                    value={calcBoxDimensions.p}
                    onChange={(e) => setCalcBoxDimensions({ ...calcBoxDimensions, p: Number(e.target.value) || 0 })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Lebar Box (mm)</label>
                  <input
                    type="number"
                    value={calcBoxDimensions.l}
                    onChange={(e) => setCalcBoxDimensions({ ...calcBoxDimensions, l: Number(e.target.value) || 0 })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Tinggi Box (mm)</label>
                  <input
                    type="number"
                    value={calcBoxDimensions.t}
                    onChange={(e) => setCalcBoxDimensions({ ...calcBoxDimensions, t: Number(e.target.value) || 0 })}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-bold"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyBoxToSheetCalc(calcBoxDimensions.p, calcBoxDimensions.l, calcBoxDimensions.t, calcForm.flute)}
                  className="px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg text-xs font-bold transition-colors"
                >
                  Hitung Sheet Otomatis
                </button>
              </div>
            )}
          </div>

          {/* Form Input Kalkulator */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Panjang Sheet (mm)</label>
              <input
                type="number"
                value={calcForm.panjang_mm}
                onChange={(e) => setCalcForm({ ...calcForm, panjang_mm: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Lebar Sheet (mm)</label>
              <input
                type="number"
                value={calcForm.lebar_mm}
                onChange={(e) => setCalcForm({ ...calcForm, lebar_mm: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Rencana Beli (Qty Lembar)</label>
              <input
                type="number"
                value={calcForm.qty_lembar}
                onChange={(e) => setCalcForm({ ...calcForm, qty_lembar: Number(e.target.value) || 0 })}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Tipe Bahan / Flute</label>
              <SearchableSelect
                options={(tipeList.length > 0 ? tipeList : DEFAULT_TIPE).map((t) => ({
                  value: t.kode,
                  label: `${t.kode} - ${t.nama_tipe}`,
                }))}
                value={calcForm.flute}
                onChange={(val) => {
                  const newFlute = val;
                  const newGsm = getGsmFromFlute(newFlute);
                  setCalcForm({ ...calcForm, flute: newFlute, gsm: newGsm });
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Metode Index Supplier</label>
              <SearchableSelect
                options={[
                  { value: 'm2', label: 'Index Luas (Rp / m²)' },
                  { value: 'kg', label: 'Index Berat Tonase (Rp / kg)' },
                ]}
                value={calcForm.metode}
                onChange={(val) => setCalcForm({ ...calcForm, metode: val })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nilai Index ({calcForm.metode === 'kg' ? 'Rp/kg' : 'Rp/m²'})
              </label>
              <input
                type="number"
                value={calcForm.nilai_index}
                onChange={(e) => setCalcForm({ ...calcForm, nilai_index: Number(e.target.value) || 0 })}
                placeholder={calcForm.metode === 'kg' ? 'Contoh: 12000' : 'Contoh: 2800'}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl font-semibold text-emerald-800"
              />
            </div>
          </div>

          {calcForm.metode === 'kg' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-3 bg-slate-50 border border-slate-200 rounded-xl">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Substansi Kertas</label>
                <input
                  type="text"
                  value={calcForm.substansi}
                  onChange={(e) => setCalcForm({ ...calcForm, substansi: e.target.value })}
                  placeholder="K125/M125/K125"
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Total Gramatur / GSM Gabungan (gr/m²)
                </label>
                <input
                  type="number"
                  value={calcForm.gsm}
                  onChange={(e) => setCalcForm({ ...calcForm, gsm: Number(e.target.value) || 0 })}
                  className="w-full px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                />
                <span className="text-[10px] text-slate-400">
                  Estimasi otomatis: B/F (~420g), C/F (~435g), E/F (~410g), B/C (~680g), Duplex (~310g)
                </span>
              </div>
            </div>
          )}

          {/* Hasil Kalkulasi Detail */}
          {(() => {
            const p_m = (calcForm.panjang_mm || 0) / 1000;
            const l_m = (calcForm.lebar_mm || 0) / 1000;
            const luas_1_lbr = p_m * l_m;
            const total_luas = luas_1_lbr * (calcForm.qty_lembar || 0);
            const berat_1_lbr = luas_1_lbr * ((calcForm.gsm || 0) / 1000);
            const total_tonase = berat_1_lbr * (calcForm.qty_lembar || 0);

            let harga_per_lbr = 0;
            if (calcForm.metode === 'm2') {
              harga_per_lbr = Math.round(luas_1_lbr * (calcForm.nilai_index || 0));
            } else {
              harga_per_lbr = Math.round(berat_1_lbr * (calcForm.nilai_index || 0));
            }

            const total_biaya = Math.round(harga_per_lbr * (calcForm.qty_lembar || 0));

            return (
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Hasil Simulasi Kalkulasi</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="text-[11px] text-slate-500">Luas / Lembar</div>
                    <div className="text-base font-bold text-slate-900">{luas_1_lbr.toFixed(4)} m²</div>
                    <div className="text-[10px] text-slate-400">Total: {total_luas.toFixed(1)} m²</div>
                  </div>
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="text-[11px] text-slate-500">Berat / Lembar</div>
                    <div className="text-base font-bold text-slate-900">{(berat_1_lbr * 1000).toFixed(0)} gram</div>
                    <div className="text-[10px] text-slate-400">Total: {total_tonase.toFixed(1)} kg tonase</div>
                  </div>
                  <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl">
                    <div className="text-[11px] text-emerald-800 font-medium">Harga Beli / Lembar</div>
                    <div className="text-lg font-extrabold text-emerald-700">
                      Rp {harga_per_lbr.toLocaleString('id-ID')}
                    </div>
                    <div className="text-[10px] text-emerald-600 font-mono">
                      Via {calcForm.metode === 'kg' ? 'Index Kg' : 'Index m²'}
                    </div>
                  </div>
                  <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl">
                    <div className="text-[11px] text-amber-800 font-medium">Total Anggaran Pembelian</div>
                    <div className="text-lg font-extrabold text-amber-700">
                      Rp {total_biaya.toLocaleString('id-ID')}
                    </div>
                    <div className="text-[10px] text-amber-600">{Number(calcForm.qty_lembar).toLocaleString('id-ID')} Lembar</div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-slate-200">
                  <span className="text-xs text-slate-500">
                    Gunakan hasil hitungan ini langsung untuk pendaftaran sheet baru.
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsCalcModalOpen(false)}
                      className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                    >
                      Tutup
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleOpenCreate();
                        setFormData((prev) => ({
                          ...prev,
                          panjang_mm: calcForm.panjang_mm,
                          lebar_mm: calcForm.lebar_mm,
                          flute: calcForm.flute,
                          substansi: calcForm.substansi,
                          stok_lembar: calcForm.qty_lembar,
                          harga_per_lembar: harga_per_lbr,
                          nilai_index: calcForm.nilai_index,
                          metode_index: calcForm.metode,
                          nama_sheet: `Karton Sheet ${calcForm.flute} ${calcForm.panjang_mm}x${calcForm.lebar_mm}`,
                        }));
                        setSlotMetode(calcForm.metode);
                        setSlotNilaiIndex(String(calcForm.nilai_index));
                        setSlotGsm(calcForm.gsm);
                        setShowIndexSlot(true);
                        setIsCalcModalOpen(false);
                        toast.success('Hasil kalkulator disalin ke form Tambah Sheet');
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-sm"
                    >
                      <span>Salin ke Form Tambah Sheet</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      </Modal>

      {/* Confirm Delete Tipe */}
      <ConfirmDialog
        isOpen={deleteTipeDialog.isOpen}
        onClose={() => setDeleteTipeDialog({ isOpen: false, id: null, kode: '' })}
        onConfirm={confirmDeleteTipe}
        isLoading={deleteTipeLoading}
        title="Hapus Tipe Bahan"
        message={`Apakah Anda yakin ingin menghapus pilihan tipe bahan "${deleteTipeDialog.kode}"? Data bahan sheet yang sudah menggunakan tipe ini tidak akan terhapus.`}
      />

      {/* Confirm Delete Sheet */}
      <ConfirmDialog
        isOpen={deleteDialog.isOpen}
        onClose={() => setDeleteDialog({ isOpen: false, id: null, name: '' })}
        onConfirm={confirmDelete}
        isLoading={deleteLoading}
        title="Hapus Bahan Sheet"
        message={`Apakah Anda yakin ingin menghapus data sheet "${deleteDialog.name}"?`}
      />
    </div>
  );
}
