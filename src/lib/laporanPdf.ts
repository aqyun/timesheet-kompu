// Menyusun laporan pribadi menjadi file PDF (A4). Semua teks sudah diformat pemanggil.
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export type IsiPdf = {
  periode: string; nama: string; rincian: string;
  angka: [label: string, nilai: string][];
  kegiatan: [tanggal: string, jam: string, kegiatan: string, status: string, hasil: string][];
  tautan: string[][]; // alamat hasil per baris kegiatan, urut sesuai baris teks di kolom Hasil
  kendala: [tanggal: string, isi: string][];
};

export function susunPdf(d: IsiPdf) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' }), tepi = 14;
  const akhir = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const gaya = { font: 'helvetica', fontSize: 9, cellPadding: 2.2, textColor: [17, 24, 39] as [number, number, number], lineColor: [222, 226, 236] as [number, number, number], lineWidth: 0.1 };
  const kepala = { fillColor: [36, 86, 230] as [number, number, number], textColor: 255, fontStyle: 'bold' as const };

  doc.setFontSize(16).setTextColor(17, 24, 39).text('Laporan Kegiatan', tepi, 18);
  doc.setFontSize(11).text(d.nama, tepi, 26);
  doc.setFontSize(9).setTextColor(95, 107, 133).text([d.rincian, 'Periode ' + d.periode], tepi, 31);

  autoTable(doc, { startY: 40, margin: tepi, theme: 'grid', styles: { ...gaya, halign: 'center' }, headStyles: { fillColor: [236, 240, 248], textColor: [95, 107, 133], fontStyle: 'normal' }, head: [d.angka.map((a) => a[0])], body: [d.angka.map((a) => a[1])] });
  autoTable(doc, {
    startY: akhir() + 6, margin: tepi, theme: 'grid', styles: gaya, headStyles: kepala, rowPageBreak: 'avoid',
    head: [['Tanggal', 'Jam', 'Kegiatan', 'Status', 'Hasil']],
    body: d.kegiatan.length ? d.kegiatan : [[{ content: 'Belum ada kegiatan pada periode ini.', colSpan: 5 }]],
    columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 24 }, 3: { cellWidth: 21 }, 4: { cellWidth: 20 } },
    didDrawCell: (c) => {
      const url = c.section === 'body' && c.column.index === 4 ? (d.tautan[c.row.index] ?? []) : [];
      url.forEach((u, i) => u && doc.link(c.cell.x, c.cell.y + 2 + i * 3.65, c.cell.width, 3.65, { url: u }));
    },
  });
  autoTable(doc, {
    startY: akhir() + 6, margin: tepi, theme: 'grid', styles: gaya, headStyles: kepala, rowPageBreak: 'avoid',
    head: [['Tanggal', 'Kendala']],
    body: d.kendala.length ? d.kendala : [[{ content: 'Tidak ada kendala yang dicatat.', colSpan: 2 }]],
    columnStyles: { 0: { cellWidth: 24 } },
  });
  return doc;
}
