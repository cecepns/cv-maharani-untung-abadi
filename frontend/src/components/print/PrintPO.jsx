import React from 'react';
import { Printer, X } from 'lucide-react';
import PrintModalWrapper from './PrintModalWrapper';
import KopSuratMaharani from '../common/KopSuratMaharani';

export default function PrintPO({ data, onClose }) {
  if (!data) return null;

  const handlePrint = () => {
    window.print();
  };

  const items = data.items || [];
  const totalNilai = items.reduce(
    (sum, it) => sum + Number(it.qty || 0) * Number(it.harga_satuan || 0),
    0
  );

  return (
    <PrintModalWrapper onClose={onClose} isOpen={!!data} maxWidth="max-w-4xl">
      {/* Action Bar */}
      <div className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 pb-3 mb-6 bg-white/95 backdrop-blur-xs border-b border-slate-200 pt-1">
        <div>
          <h3 className="text-base font-bold text-slate-900">Pratinjau Surat Purchase Order (PO)</h3>
          <p className="text-xs text-slate-500">Dokumen resmi pemesanan bahan ke supplier — siap cetak atau simpan PDF</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white rounded-xl text-sm font-bold shadow-sm transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Cetak / Simpan PDF
          </button>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            title="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Dokumen Resmi PO */}
      <div className="bg-white text-slate-900 space-y-6 text-xs leading-relaxed">
        <KopSuratMaharani
          documentTitle="PURCHASE ORDER (PO)"
          documentNumber={data.nomor_po}
          documentDate={data.tanggal_po ? String(data.tanggal_po).split('T')[0] : '-'}
        />

        {/* Info Supplier */}
        <div className="grid grid-cols-2 gap-6 p-4 bg-slate-50 rounded-xl border border-slate-200">
          <div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Kepada Yth (Supplier):</div>
            <div className="text-sm font-bold text-slate-900">{data.supplier_nama || data.nama_supplier || '-'}</div>
            {data.supplier_alamat && <div className="text-slate-600 mt-0.5">{data.supplier_alamat}</div>}
          </div>
          <div className="text-right space-y-1">
            <div>
              <span className="text-slate-500">Nomor PO:</span>{' '}
              <span className="font-bold font-mono text-slate-900">{data.nomor_po}</span>
            </div>
            <div>
              <span className="text-slate-500">Tanggal Order:</span>{' '}
              <span className="font-semibold text-slate-800">
                {data.tanggal_po ? String(data.tanggal_po).split('T')[0] : '-'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Status:</span>{' '}
              <span className="font-bold text-emerald-700">{data.status || 'Disetujui'}</span>
            </div>
          </div>
        </div>

        {/* Tabel Item PO */}
        <div className="border border-slate-300 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-100 text-slate-800 font-bold uppercase text-[11px] border-b border-slate-300">
              <tr>
                <th className="p-2.5 text-center w-10 border-r border-slate-300">No</th>
                <th className="p-2.5 border-r border-slate-300">Deskripsi Barang / Bahan Sheet</th>
                <th className="p-2.5 text-right w-24 border-r border-slate-300">Qty</th>
                <th className="p-2.5 text-right w-32 border-r border-slate-300">Harga Satuan</th>
                <th className="p-2.5 text-right w-36">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {items.map((it, idx) => {
                const sub = Number(it.qty || 0) * Number(it.harga_satuan || 0);
                return (
                  <tr key={idx}>
                    <td className="p-2.5 text-center border-r border-slate-300">{idx + 1}</td>
                    <td className="p-2.5 font-semibold text-slate-900 border-r border-slate-300">{it.item_name}</td>
                    <td className="p-2.5 text-right font-mono border-r border-slate-300">
                      {Number(it.qty || 0).toLocaleString('id-ID')}
                    </td>
                    <td className="p-2.5 text-right font-mono border-r border-slate-300">
                      Rp {Number(it.harga_satuan || 0).toLocaleString('id-ID')}
                    </td>
                    <td className="p-2.5 text-right font-bold font-mono text-slate-900">
                      Rp {sub.toLocaleString('id-ID')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t-2 border-slate-300 font-bold text-slate-900">
                <td colSpan={4} className="p-2.5 text-right uppercase border-r border-slate-300">
                  Total Nilai Purchase Order
                </td>
                <td className="p-2.5 text-right text-sm text-brand-700 font-mono">
                  Rp {Number(data.total_nilai || totalNilai).toLocaleString('id-ID')}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Catatan */}
        {data.catatan && (
          <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl">
            <span className="font-bold text-amber-950">Instruksi Khusus / Catatan Pengiriman: </span>
            <span className="text-amber-900">{data.catatan}</span>
          </div>
        )}

        {/* Tanda Tangan */}
        <div className="grid grid-cols-2 gap-8 pt-6 text-center">
          <div>
            <p className="font-semibold text-slate-700 mb-14">Diterima / Konfirmasi Supplier,</p>
            <div className="border-t border-slate-400 w-48 mx-auto pt-1 font-bold text-slate-800">
              ( {data.supplier_nama || data.nama_supplier || 'Supplier'} )
            </div>
          </div>
          <div>
            <p className="font-semibold text-slate-700 mb-14">Hormat Kami, CV. Maharani Untung Abadi</p>
            <div className="border-t border-slate-400 w-48 mx-auto pt-1 font-bold text-slate-800">
              ( Purchasing / Gudang )
            </div>
          </div>
        </div>
      </div>
    </PrintModalWrapper>
  );
}
