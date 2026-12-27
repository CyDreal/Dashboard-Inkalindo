'use client';
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { db, cek } from '@/lib/db';
import { Tombol } from '../../ikon';
import { buatDocx } from '@/lib/ekspor';
type Sesi = { key: string; tipe: string; mapel_id: number | null; teori_praktik: string | null; keterangan: string | null; nama_kegiatan: string | null; jp: number | null; durasi_menit: number; jeda_sebelum_menit: number; sampai_selesai: boolean; media: string; orang: string };
type Hari = { id: number; nomor_hari: number; tanggal: string | null; mode: string; jam_mulai: string; sesi: Sesi[] };
type Mp = { id: number; nomor: number; nama: string; jp_teori: number; jp_praktik: number };
type Posisi = [number, number];
const menit = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
const jam = (m: number, pisah = '.') => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}${pisah}${String(m % 60).padStart(2, '0')}`;
function waktu(h: Hari) {
  let t = menit(h.jam_mulai); const out: [number, number][] = [];
  h.sesi.forEach((s, i) => { const a = t + s.jeda_sebelum_menit; t = a + s.durasi_menit;
    out.push(i && !s.durasi_menit && !s.jeda_sebelum_menit && !s.sampai_selesai ? out[i - 1] : [a, t]); });
  return out;
}
const kerja = (iso: string) => { const d = new Date(iso); do d.setUTCDate(d.getUTCDate() + 1); while (d.getUTCDay() % 6 === 0); return d.toISOString().slice(0, 10); };
export default function Editor() {
  const id = Number(useParams().id);
  const [info, setInfo] = useState<{ nama: string; status: string; menit_per_jp: number }>();
  const [hari, setHari] = useState<Hari[]>([]); const [lalu, setLalu] = useState<Hari[][]>([]); const [kotor, setKotor] = useState(false);
  const [mp, setMp] = useState<Mp[]>([]); const [orang, setOrang] = useState<string[]>([]); const [media, setMedia] = useState<string[]>([]);
  const [tanya, setTanya] = useState<{ baru: Hari[]; baris: string[] } | null>(null);
  const seret = useRef<Posisi | null>(null); const dlg = useRef<HTMLDialogElement>(null);
  const muat = useCallback(async () => {
    const d: any = cek(await db.from('jadwal').select('nama,status,menit_per_jp,kurikulum_id,hari(*,sesi(*,media(nama),sesi_pengajar(urutan,nama_tercetak)))').eq('id', id).single());
    d.hari.sort((a: any, b: any) => a.nomor_hari - b.nomor_hari);
    setHari(d.hari.map((h: any) => ({ ...h, sesi: h.sesi.sort((a: any, b: any) => a.urutan - b.urutan).map((s: any) => ({ ...s, key: crypto.randomUUID(), media: s.media?.nama ?? '', orang: s.sesi_pengajar.sort((a: any, b: any) => a.urutan - b.urutan).map((p: any) => p.nama_tercetak).join(' / ') })) })));
    setInfo(d); setLalu([]); setKotor(false);
    setMp(cek(await db.from('mata_pelajaran').select('*').eq('kurikulum_id', d.kurikulum_id).order('nomor')) as Mp[]);
    setOrang(cek(await db.from('pengajar').select('nama_lengkap'))!.map((p: any) => p.nama_lengkap));
    setMedia(cek(await db.from('media').select('nama'))!.map((m: any) => m.nama));
  }, [id]);
  useEffect(() => { muat(); }, [muat]);
  useEffect(() => { if (!kotor) return; const f = (e: BeforeUnloadEvent) => e.preventDefault(); addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f); }, [kotor]);
  useEffect(() => { if (tanya) dlg.current?.showModal(); }, [tanya]);
  if (!info) return <p>Memuat…</p>;
  const pakai = (baru: Hari[]) => { setLalu([...lalu, hari]); setHari(baru); setKotor(true); };
  const ubah = (f: (d: Hari[]) => void) => { const d = structuredClone(hari); f(d); pakai(d); };
  const isi = (k: number, i: number, v: Partial<Sesi>) => ubah(d => Object.assign(d[k].sesi[i], v));
  const judul = (s: Sesi) => s.tipe === 'materi' ? `MP ${mp.find(m => m.id === s.mapel_id)?.nomor} ${s.teori_praktik ?? ''}` : s.nama_kegiatan;
  const pratinjau = (f: (d: Hari[]) => void) => {
    const baru = structuredClone(hari); f(baru);
    const peta = (d: Hari[]) => new Map(d.flatMap(h => waktu(h).map((w, i) => [h.sesi[i].key, `Hari ke-${h.nomor_hari}, ${jam(w[0])}–${jam(w[1])}`] as const)));
    const a = peta(hari), b = peta(baru);
    setTanya({ baru, baris: baru.flatMap(h => h.sesi).filter(s => a.get(s.key) !== b.get(s.key)).map(s => `${judul(s)}: ${a.get(s.key)} menjadi ${b.get(s.key)}`) });
  };
  const tukar = ([k, i]: Posisi, [l, n]: Posisi) => (k !== l || i !== n) && pratinjau(d => { const x = d[k].sesi[i]; d[k].sesi[i] = d[l].sesi[n]; d[l].sesi[n] = x; });
  const kosong = (materi: boolean): Sesi => ({ key: crypto.randomUUID(), tipe: materi ? 'materi' : 'kegiatan', mapel_id: materi ? mp[0].id : null, teori_praktik: materi ? 'teori' : null, keterangan: null, nama_kegiatan: materi ? null : 'Ishoma', jp: materi ? 1 : null, durasi_menit: materi ? info.menit_per_jp : 60, jeda_sebelum_menit: 0, sampai_selesai: false, media: '', orang: '' });
  const tanggal = (k: number, v: string) => ubah(d => { d[k].tanggal = v; let t = v; d.slice(k + 1).filter(h => h.mode === d[k].mode).forEach(h => { t = kerja(t); h.tanggal = t; }); });
  const simpan = async () => { cek(await db.rpc('simpan_jadwal', { p_id: id, p_hari: hari })); await muat(); };
  const sahkan = async () => {
    const kurang = hari.flatMap(h => [...(h.tanggal ? [] : [`Hari ke-${h.nomor_hari}: tanggal kosong`]), ...h.sesi.filter(s => s.tipe === 'materi' && !s.orang.trim()).map(s => `Hari ke-${h.nomor_hari}: ${judul(s)} tanpa pengajar`)]);
    if (kurang.length) return alert(kurang.join('\n'));
    if (!confirm('Sahkan jadwal ini? Jadwal tetap bisa diubah.')) return;
    cek(await db.from('jadwal').update({ status: 'disahkan', disahkan_pada: new Date().toISOString() }).eq('id', id)); await muat();
  };
  const panjang = (iso: string, o: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'long', year: 'numeric' }) => new Date(iso).toLocaleDateString('id-ID', { ...o, timeZone: 'UTC' });
  const ekspor = async () => {
    if (hari.some(h => !h.tanggal)) return alert('Isi semua tanggal, lalu simpan sebelum mengunduh.');
    const ttd = prompt('Tanggal di atas tanda tangan', panjang(new Date().toISOString())); if (!ttd) return;
    const urut = hari.map(h => h.tanggal!).sort(); const off = hari.filter(h => h.mode === 'offline').map(h => h.tanggal!).sort();
    const file = await buatDocx(await (await fetch('/template-penyusun.docx')).arrayBuffer(), {
      periode: `Blended Learning, ${panjang(hari.find(h => h.nomor_hari === 1)?.tanggal ?? urut[0])} – ${panjang(urut.at(-1)!)}${info.status === 'draft' ? ' (DRAFT)' : ''}`,
      rentangOffline: off.length ? `Semarang, ${panjang(off[0])} s.d ${panjang(off.at(-1)!)}` : '', ttd: `Semarang, ${ttd}`,
      hari: hari.map(h => { const w = waktu(h); return { mode: h.mode, judul: `Hari ke-${h.nomor_hari} (${panjang(h.tanggal!, { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })})`,
        baris: h.sesi.map((s, i) => { const m = mp.find(x => x.id === s.mapel_id);
          return { materi: !!m, jam: !s.durasi_menit && !s.sampai_selesai ? '' : `${jam(w[i][0])}-${s.sampai_selesai ? 'selesai' : jam(w[i][1])}`, jp: s.jp ? String(s.jp) : '-',
            kegiatan: m ? [`MP ${m.nomor}${s.teori_praktik ? ` (${s.teori_praktik === 'teori' ? 'Teori' : 'Praktek'})` : ''}${s.keterangan ? `: ${s.keterangan}` : ''}`, m.nama] : (s.nama_kegiatan ?? '').split('\n'), orang: s.orang, media: s.media || '-' }; }) }; })
    });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([file as BlobPart])); a.download = `${info.status === 'draft' ? 'DRAFT ' : ''}Jadwal ${info.nama}.docx`; a.click(); URL.revokeObjectURL(a.href);
  };
  const teori = new Set(hari.flatMap(h => h.sesi).filter(s => s.teori_praktik === 'teori').map(s => s.mapel_id));
  const sudah = new Set<number | null>(); const awas: string[] = []; const total = new Map<number, number>();
  hari.forEach(h => { const w = waktu(h); if (h.tanggal && new Date(h.tanggal).getUTCDay() % 6 === 0) awas.push(`Hari ke-${h.nomor_hari} jatuh pada akhir pekan. Ubah tanggalnya jika tidak disengaja.`); h.sesi.forEach((s, i) => {
    if (s.nama_kegiatan === 'Ishoma' && (w[i][0] < 660 || w[i][0] > 780)) awas.push(`Hari ke-${h.nomor_hari}: ishoma mulai ${jam(w[i][0])}.`);
    if (!s.mapel_id) return; total.set(s.mapel_id, (total.get(s.mapel_id) ?? 0) + (s.jp ?? 0));
    if (s.teori_praktik === 'teori') sudah.add(s.mapel_id); else if (teori.has(s.mapel_id) && !sudah.has(s.mapel_id)) { awas.push(`Hari ke-${h.nomor_hari}: ${judul(s)} mendahului teori.`); sudah.add(s.mapel_id); } }); });
  const jatuh = (tujuan: (a: Posisi) => void) => ({ onDragOver: (e: React.DragEvent<HTMLTableRowElement>) => { e.preventDefault(); e.currentTarget.classList.add('sasaran'); }, onDragLeave: (e: React.DragEvent<HTMLTableRowElement>) => e.currentTarget.classList.remove('sasaran'), onDrop: (e: React.DragEvent<HTMLTableRowElement>) => { e.preventDefault(); e.currentTarget.classList.remove('sasaran'); if (seret.current) tujuan(seret.current); seret.current = null; } });
  return (<>
    <div className="atas"><h1>{info.nama}</h1>
      <p role="status">{info.status === 'draft' ? 'Draft' : 'Disahkan'}. {kotor ? 'Belum disimpan, simpan sebelum mengesahkan.' : 'Semua perubahan tersimpan.'}</p>
      <button disabled={!lalu.length} onClick={() => { setHari(lalu.at(-1)!); setLalu(lalu.slice(0, -1)); setKotor(true); }}>Urungkan</button>
      <button className={kotor ? 'utama' : ''} disabled={!kotor} onClick={simpan}>Simpan</button><button className={kotor ? '' : 'utama'} disabled={kotor} onClick={sahkan}>Sahkan</button><button disabled={kotor} onClick={ekspor}>Unduh Word</button></div>
    <datalist id="orang">{orang.map(o => <option key={o} value={o} />)}</datalist><datalist id="media">{media.map(m => <option key={m} value={m} />)}</datalist>
    {awas.filter(a => a.includes('akhir pekan')).map(a => <p key={a} className="awas" role="alert">{a}</p>)}
    <table className="jadwal"><colgroup>{[112, 46, undefined, '23%', '19%', 166].map((w, i) => <col key={i} style={{ width: w }} />)}</colgroup>
      <thead><tr><th>Jam (WIB)</th><th>JP</th><th>Kegiatan</th><th>Pengajar/Pelaksana</th><th>Media Komunikasi</th><th>Atur</th></tr></thead><tbody>
      {hari.map((h, k) => { const w = waktu(h); return <Fragment key={h.id}>
        <tr className="hari" {...jatuh(([l, n]) => l !== k && pratinjau(d => { d[k].sesi.push(...d[l].sesi.splice(n, 1)); }))}><td colSpan={6}>
          Hari ke-<input type="number" aria-label="Nomor hari" value={h.nomor_hari} onChange={e => ubah(d => { d[k].nomor_hari = Number(e.target.value); })} />{' '}
          <input type="date" aria-label="Tanggal" value={h.tanggal ?? ''} onChange={e => e.target.value && tanggal(k, e.target.value)} />{' '}
          {h.tanggal && new Date(h.tanggal).toLocaleDateString('id-ID', { weekday: 'long', timeZone: 'UTC' })}, {h.mode}, mulai <input type="time" aria-label="Jam mulai" value={h.jam_mulai.slice(0, 5)} onChange={e => e.target.value && ubah(d => { d[k].jam_mulai = e.target.value; })} /></td></tr>
        {h.sesi.map((s, i) => <tr key={s.key} {...jatuh(a => tukar(a, [k, i]))}>
          <td>{jam(w[i][0])}–{s.sampai_selesai ? 'selesai' : s.tipe === 'materi' || !s.durasi_menit ? jam(w[i][1]) : <input type="time" aria-label="Jam selesai" style={{ width: 48, padding: 0 }} value={jam(w[i][1], ':')} onChange={e => { const v = menit(e.target.value) - w[i][0]; if (v > 0) isi(k, i, { durasi_menit: v }); }} />}</td>
          <td><input type="number" min={1} aria-label="JP" value={s.jp ?? ''} onChange={e => { const v = Number(e.target.value) || null; isi(k, i, v ? { jp: v, durasi_menit: v * info.menit_per_jp } : { jp: null }); }} /></td>
          <td>{s.tipe === 'materi' ? <>
              <select aria-label="Mata pelajaran" value={s.mapel_id!} onChange={e => isi(k, i, { mapel_id: Number(e.target.value) })}>{mp.map(m => <option key={m.id} value={m.id}>MP {m.nomor}: {m.nama}</option>)}</select>
              <select aria-label="Teori atau praktik" style={{ width: 100 }} value={s.teori_praktik ?? ''} onChange={e => isi(k, i, { teori_praktik: e.target.value || null })}><option value="">-</option><option value="teori">Teori</option><option value="praktik">Praktik</option></select> {s.keterangan}</>
            : <textarea rows={1} aria-label="Kegiatan" value={s.nama_kegiatan ?? ''} onChange={e => isi(k, i, { nama_kegiatan: e.target.value })} />}</td>
          <td><input list="orang" aria-label="Pengajar, pisahkan dengan spasi garis miring spasi" title={s.orang} value={s.orang} onChange={e => isi(k, i, { orang: e.target.value })} /></td>
          <td><input list="media" aria-label="Media komunikasi" title={s.media} value={s.media} onChange={e => isi(k, i, { media: e.target.value })} /></td>
          <td style={{ whiteSpace: 'nowrap' }}>
            <span draggable className="ikon seret" title="Seret untuk menukar atau pindah hari" onDragStart={e => { seret.current = [k, i]; e.dataTransfer.setData('text', ''); }}>⠿</span>{' '}
            <Tombol ikon="naik" label="Tukar ke atas" disabled={!i} onClick={() => tukar([k, i], [k, i - 1])} />
            <Tombol ikon="turun" label="Tukar ke bawah" disabled={i === h.sesi.length - 1} onClick={() => tukar([k, i], [k, i + 1])} />
            <Tombol ikon="sisip" label="Sisipkan kegiatan di bawah" onClick={() => ubah(d => { d[k].sesi.splice(i + 1, 0, kosong(false)); })} />
            <Tombol ikon="pecah" label="Pecah 1 JP ke baris baru" disabled={s.tipe !== 'materi' || (s.jp ?? 0) < 2} onClick={() => ubah(d => { const x = d[k].sesi[i]; x.jp!--; x.durasi_menit = x.jp! * info.menit_per_jp; d[k].sesi.splice(i + 1, 0, { ...x, key: crypto.randomUUID(), jp: 1, durasi_menit: info.menit_per_jp, jeda_sebelum_menit: 0 }); })} />
            <Tombol ikon="hapus" label="Hapus baris" onClick={() => ubah(d => { d[k].sesi.splice(i, 1); })} />
          </td></tr>)}
        <tr><td colSpan={6}><button onClick={() => ubah(d => { d[k].sesi.push(kosong(true)); })}>Tambah materi</button> <button onClick={() => ubah(d => { d[k].sesi.push(kosong(false)); })}>Tambah kegiatan</button></td></tr>
      </Fragment>; })}
    </tbody></table>
    <h2>JP per mata pelajaran</h2>
    <table><thead><tr><th>Mata pelajaran</th><th>Terjadwal</th><th>Master</th></tr></thead><tbody>{mp.map(m => <tr key={m.id}><td>MP {m.nomor}: {m.nama}</td><td>{total.get(m.id) ?? 0}</td><td>{m.jp_teori + m.jp_praktik}</td></tr>)}</tbody></table>
    {awas.filter(a => !a.includes('akhir pekan')).map(a => <p key={a} className="awas">{a}</p>)}
    {tanya && <dialog ref={dlg} onClose={() => setTanya(null)}><h2>Terapkan perubahan?</h2><ul>{tanya.baris.map((b, n) => <li key={n}>{b}</li>)}</ul>
      <button className="utama" onClick={() => { pakai(tanya.baru); setTanya(null); }}>Terapkan</button> <button onClick={() => setTanya(null)}>Batal</button></dialog>}
  </>);
}
