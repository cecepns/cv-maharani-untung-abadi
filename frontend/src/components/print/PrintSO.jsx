import React from 'react';
import { Printer, X } from 'lucide-react';
import PrintModalWrapper from './PrintModalWrapper';
import KopSuratMaharani from '../common/KopSuratMaharani';

export default function PrintSO({ data, onClose }) {
  if (!data) return null;

  const handlePrint = () => {
    window.print();
  };

  const firstItem = data.items?.[0] || {};
  const qty = Number(firstItem.qty || data.qty_order || data.qty || 0);
  const hargaSatuan = Number(firstItem.harga_satuan || data.harga_satuan || 0);
  const subtotal = Number(data.subtotal || qty * hargaSatuan);
  const ppn = Number(data.ppn || 0);
  const totalNilai = Number(data.total_nilai || subtotal + ppn);
  const tglOrder = data.tanggal_so || data.tanggal_order;
  const namaBarang = firstItem.nama_barang || data.nama_box || data.nama_barang || 'Karton Box';

  return (
    <PrintModalWrapper onClose={onClose} isOpen={!!data} maxWidth="max-w-4xl">
      {/* Action Bar */}
      <div className="no-print sticky top-0 z-20 flex items-center justify-between gap-3 pb-3 mb-6 bg-white/95 backdrop-blur-xs border-b border-slate-200 pt-1">
        <div>
          <h3 className="text-base font-bold text-slate-900">Pratinjau Kontrak / Konfirmasi Sales Order (SO)</h3>
          <p className="text-xs text-slate-500">Dokumen resmi konfirmasi pesanan untuk dikirim ke customer — siap cetak atau simpan PDF</p>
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

      {/* Dokumen Resmi SO */}
      <div className="bg-white text-slate-900 space-y-6 text-xs leading-relaxed">
        <KopSuratMaharani
          documentTitle="KONTRAK / KONFIRMASI ORDER (SO)"
          documentNumber={data.nomor_so}
          documentDate={tglOrder ? String(tglOrder).split('T')[0] : '-'}
        />

        {/* Info Customer */}
        <div className="grid grid-cols-2 gap-6 p-4 bg-slate-50 rounded-xl border border-slate-200">
          <div>
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1">Kepada Yth (Customer):</div>
            <div className="text-sm font-bold text-slate-900">{data.customer_nama || '-'}</div>
            {data.customer_alamat && <div className="text-slate-600 mt-0.5">{data.customer_alamat}</div>}
          </div>
          <div className="text-right space-y-1">
            <div>
              <span className="text-slate-500">Nomor SO:</span>{' '}
              <span className="font-bold font-mono text-slate-900">{data.nomor_so}</span>
            </div>
            <div>
              <span className="text-slate-500">Tanggal Order:</span>{' '}
              <span className="font-semibold text-slate-800">
                {tglOrder ? String(tglOrder).split('T')[0] : '-'}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Sales Person:</span>{' '}
              <span className="font-semibold text-slate-800">{data.sales_nama || '-'}</span>
            </div>
          </div>
        </div>

        {/* Tabel Item Order */}
        <div className="border border-slate-300 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-100 text-slate-800 font-bold uppercase text-[11px] border-b border-slate-300">
              <tr>
                <th className="p-2.5 text-center w-10 border-r border-slate-300">No</th>
                <th className="p-2.5 border-r border-slate-300">Deskripsi Barang & Spesifikasi</th>
                <th className="p-2.5 text-right w-24 border-r border-slate-300">Qty Order</th>
                <th className="p-2.5 text-right w-32 border-r border-slate-300">Harga Satuan</th>
                <th className="p-2.5 text-right w-36">Total Harga</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              <tr>
                <td className="p-3 text-center border-r border-slate-300">1</td>
                <td className="p-3 border-r border-slate-300 space-y-0.5">
                  <div className="font-bold text-slate-900 text-sm">{namaBarang}</div>
                  {(data.panjang || data.lebar || data.tinggi) && (
                    <div className="text-[11px] text-slate-600">
                      Ukuran: {data.panjang || 0} × {data.lebar || 0} × {data.tinggi || 0} mm
                      {data.tipe_flute ? ` • Flute: ${data.tipe_flute}` : ''}
                      {data.substansi ? ` • Bahan: ${data.substansi}` : ''}
                    </div>
                  )}
                </td>
                <td className="p-3 text-right font-mono font-bold border-r border-slate-300">
                  {qty.toLocaleString('id-ID')} Pcs
                </td>
                <td className="p-3 text-right font-mono border-r border-slate-300">
                  Rp {hargaSatuan.toLocaleString('id-ID')}
                </td>
                <td className="p-3 text-right font-bold font-mono text-slate-900">
                  Rp {subtotal.toLocaleString('id-ID')}
                </td>
              </tr>
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 border-t border-slate-300">
                <td colSpan={4} className="p-2 text-right font-semibold text-slate-600 border-r border-slate-300">
                  Subtotal
                </td>
                <td className="p-2 text-right font-mono font-semibold text-slate-800">
                  Rp {subtotal.toLocaleString('id-ID')}
                </td>
              </tr>
              <tr className="bg-slate-50 border-t border-slate-200">
                <td colSpan={4} className="p-2 text-right font-semibold text-slate-600 border-r border-slate-300">
                  PPN (11%)
                </td>
                <td className="p-2 text-right font-mono font-semibold text-slate-800">
                  Rp {ppn.toLocaleString('id-ID')}
                </td>
              </tr>
              <tr className="bg-slate-100 border-t-2 border-slate-300 font-bold text-slate-900">
                <td colSpan={4} className="p-2.5 text-right uppercase border-r border-slate-300">
                  Total Nilai Kontrak / Order
                </td>
                <td className="p-2.5 text-right text-sm text-brand-700 font-mono">
                  Rp {totalNilai.toLocaleString('id-ID')}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Syarat & Catatan */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-[11px] text-slate-700">
          <div className="font-bold text-slate-900">Keterangan & Syarat Order:</div>
          <p>1. Toleransi pengiriman ±10% dari jumlah order pesanan.</p>
          {data.catatan && <p>2. Catatan: {data.catatan}</p>}
        </div>

        {/* Tanda Tangan */}
        <div className="grid grid-cols-2 gap-8 pt-6 text-center">
          <div>
            <p className="font-semibold text-slate-700 mb-14">Disetujui Oleh (Customer),</p>
            <div className="border-t border-slate-400 w-48 mx-auto pt-1 font-bold text-slate-800">
              ( {data.customer_nama || 'Customer'} )
            </div>
          </div>
          <div>
            <p className="font-semibold text-slate-700 mb-14">Hormat Kami, CV. Maharani Untung Abadi</p>
            <div className="border-t border-slate-400 w-48 mx-auto pt-1 font-bold text-slate-800">
              ( {data.sales_nama || 'Marketing'} )
            </div>
          </div>
        </div>
      </div>
    </PrintModalWrapper>
  );
}
