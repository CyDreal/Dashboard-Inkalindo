import JSZip from 'jszip';
export type Baris = { jam: string; jp: string; kegiatan: string[]; materi: boolean; orang: string; media: string };
export type Data = { periode: string; rentangOffline: string; ttd: string; hari: { mode: string; judul: string; baris: Baris[] }[] };
const els = (e: any, tag: string): any[] => Array.from(e.getElementsByTagName(tag));
const anak = (e: any, tag: string): any[] => Array.from(e.childNodes as any).filter((c: any) => c.nodeName === tag);
// Ganti isi paragraf dengan satu run, memakai format run pertama.
function tulis(p: any, teks: string) {
  const runs = els(p, 'w:r'); const doc = p.ownerDocument;
  const rPr = runs[0] && anak(runs[0], 'w:rPr')[0];
  Array.from(p.childNodes as any).forEach((c: any) => c.nodeName !== 'w:pPr' && p.removeChild(c));
  const r = doc.createElement('w:r'); if (rPr) r.appendChild(rPr.cloneNode(true));
  const t = doc.createElement('w:t'); t.setAttribute('xml:space', 'preserve'); t.appendChild(doc.createTextNode(teks)); r.appendChild(t); p.appendChild(r);
}
function sel(tc: any, baris: string[]) {
  const ps = anak(tc, 'w:p');
  baris.forEach((teks, i) => { const p = ps[i] ?? tc.appendChild(ps[ps.length - 1].cloneNode(true)); tulis(p, teks); });
  ps.slice(baris.length).forEach(p => tc.removeChild(p));
}
export async function buatDocx(template: ArrayBuffer, data: Data) {
  const zip = await JSZip.loadAsync(template);
  const xml = new DOMParser().parseFromString(await zip.file('word/document.xml')!.async('string'), 'application/xml');
  const body = els(xml, 'w:body')[0];
  const [t1, t2] = anak(body, 'w:tbl'); const [, hOn, kOn, mOn, lanjut] = anak(t1, 'w:tr'); const [, , hOff, kOff] = anak(t2, 'w:tr');
  // Baris materi berasal dari tabel lain: samakan lebar kolomnya dengan baris tabel online.
  anak(mOn, 'w:tblPrEx').forEach(x => mOn.removeChild(x));
  anak(mOn, 'w:trPr').forEach(x => mOn.removeChild(x));
  anak(mOn, 'w:tc').forEach((tc, i) => tc.replaceChild(anak(anak(kOn, 'w:tc')[i], 'w:tcPr')[0].cloneNode(true), anak(tc, 'w:tcPr')[0]));
  [hOn, kOn, mOn, lanjut].forEach(r => t1.removeChild(r)); [hOff, kOff].forEach(r => t2.removeChild(r));
  for (const h of data.hari) {
    const on = h.mode === 'online'; const tabel = on ? t1 : t2;
    const judul = (on ? hOn : hOff).cloneNode(true); sel(anak(judul, 'w:tc')[0], [h.judul]); tabel.appendChild(judul);
    for (const b of h.baris) {
      const tr = (b.materi ? mOn : on ? kOn : kOff).cloneNode(true);
      [[b.jam], [b.jp], b.kegiatan, [b.orang], [b.media]].forEach((v, i) => sel(anak(tr, 'w:tc')[i], v));
      tabel.appendChild(tr);
    }
  }
  const offline = data.hari.some(h => h.mode === 'offline');
  if (offline) t1.appendChild(lanjut);
  for (const p of anak(body, 'w:p')) {
    const s = els(p, 'w:t').map(t => t.textContent).join('');
    if (s.startsWith('Blended Learning')) tulis(p, data.periode);
    else if (/^Semarang, +\d\d s\.d/.test(s)) tulis(p, data.rentangOffline);
    else if (s.startsWith('Semarang,')) tulis(p, data.ttd);
  }
  if (!offline) { // buang halaman offline, pertahankan pengaturan halaman
    let n = t1.nextSibling; while (n && !els(n, 'w:br').length) n = n.nextSibling;
    while (n && n.nodeName !== 'w:sectPr') { const next = n.nextSibling; body.removeChild(n); n = next; }
  }
  zip.file('word/document.xml', new XMLSerializer().serializeToString(xml));
  return zip.generateAsync({ type: 'uint8array' });
}
