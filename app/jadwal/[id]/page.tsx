'use client';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { db, cek } from '@/lib/db';
type Sesi = { id: number; urutan: number; tipe: string; mapel_id: number | null; teori_praktik: string | null; keterangan: string | null; nama_kegiatan: string | null; jp: number | null; durasi_menit: number; jeda_sebelum_menit: number; sampai_selesai: boolean; media: { nama: string } | null; sesi_pengajar: { urutan: number; nama_tercetak: string }[] };
type Hari = { id: number; nomor_hari: number; tanggal: string | null; mode: string; jam_mulai: string; sesi: Sesi[] };
type Jadwal = { nama: string; status: string; menit_per_jp: number; kurikulum_id: number; hari: Hari[] };
type Ref = { id: number; nama: string; nomor?: number };
const jam = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`;
export default function Editor() {
  const id = Number(useParams().id);
  const [j, setJ] = useState<Jadwal>(); const [mp, setMp] = useState<Ref[]>([]); const [media, setMedia] = useState<Ref[]>([]); const [orang, setOrang] = useState<string[]>([]);
  const muat = useCallback(async () => {
    const d = cek(await db.from('jadwal').select('nama,status,menit_per_jp,kurikulum_id,hari(*,sesi(*,media(nama),sesi_pengajar(urutan,nama_tercetak)))').eq('id', id).single()) as unknown as Jadwal;
    d.hari.sort((a, b) => a.nomor_hari - b.nomor_hari); d.hari.forEach(h => h.sesi.sort((a, b) => a.urutan - b.urutan));
    setJ(d);
    setMp(cek(await db.from('mata_pelajaran').select('id,nomor,nama').eq('kurikulum_id', d.kurikulum_id).order('nomor')) as Ref[]);
    setMedia(cek(await db.from('media').select('id,nama')) as Ref[]);
    setOrang((cek(await db.from('pengajar').select('nama_lengkap')) as { nama_lengkap: string }[]).map(p => p.nama_lengkap));
  }, [id]);
  useEffect(() => { muat(); }, [muat]);
  if (!j) return <p>Memuat…</p>;
  const jalan = async (q: PromiseLike<{ data: unknown; error: { message: string } | null }>) => { cek(await q); await muat(); };
  const ubah = (s: number, v: object) => jalan(db.from('sesi').update(v).eq('id', s));
  const tambah = (h: Hari, materi: boolean) => jalan(db.from('sesi').insert({ hari_id: h.id, urutan: (h.sesi.at(-1)?.urutan ?? 0) + 1, ...(materi ? { tipe: 'materi', mapel_id: mp[0].id, teori_praktik: 'teori', jp: 1, durasi_menit: j.menit_per_jp } : { tipe: 'kegiatan', nama_kegiatan: 'Ishoma', durasi_menit: 60 }) }));
  const sahkan = () => {
    const kurang = j.hari.flatMap(h => [...(h.tanggal ? [] : [`Hari ke-${h.nomor_hari}: tanggal kosong`]), ...h.sesi.filter(s => s.tipe === 'materi' && !s.sesi_pengajar.length).map(() => `Hari ke-${h.nomor_hari}: materi tanpa pengajar`)]);
    if (kurang.length) return alert(kurang.join('\n'));
    if (confirm('Sahkan jadwal ini? Jadwal tetap bisa diubah.')) jalan(db.from('jadwal').update({ status: 'disahkan', disahkan_pada: new Date().toISOString() }).eq('id', id));
  };
  return (<>
    <div className="bar"><h1>{j.nama}</h1><span>Status: {j.status === 'draft' ? 'Draft' : 'Disahkan'}. Perubahan tersimpan otomatis.</span><button className="utama" onClick={sahkan}>Sahkan</button></div>
    <datalist id="orang">{orang.map(o => <option key={o} value={o} />)}</datalist><datalist id="media">{media.map(m => <option key={m.id} value={m.nama} />)}</datalist>
    <table><thead><tr><th>Jam (WIB)</th><th>JP</th><th>Kegiatan</th><th>Pengajar/Pelaksana</th><th>Media Komunikasi</th><th>Atur</th></tr></thead><tbody>
      {j.hari.map(h => { let t = Number(h.jam_mulai.slice(0, 2)) * 60 + Number(h.jam_mulai.slice(3, 5));
        return <Fragment key={h.id}>
          <tr className="hari"><td colSpan={6}>Hari ke-<input aria-label="Nomor hari" type="number" style={{ width: 70 }} key={h.nomor_hari} defaultValue={h.nomor_hari} onBlur={e => Number(e.target.value) !== h.nomor_hari && jalan(db.from('hari').update({ nomor_hari: Number(e.target.value) }).eq('id', h.id))} />{' '}
            <input aria-label="Tanggal" type="date" value={h.tanggal ?? ''} onChange={e => e.target.value && jalan(db.rpc('geser_tanggal', { p_hari: h.id, p_tanggal: e.target.value }))} />{' '}
            {h.tanggal && new Date(h.tanggal).toLocaleDateString('id-ID', { weekday: 'long', timeZone: 'UTC' })} ({h.mode})</td></tr>
          {h.sesi.map((s, i) => { const awal = t + s.jeda_sebelum_menit; t = awal + s.durasi_menit;
            const nama = [...s.sesi_pengajar].sort((a, b) => a.urutan - b.urutan).map(p => p.nama_tercetak).join(' / ');
            const tukar = (k: number) => jalan(db.rpc('tukar_sesi', { a: s.id, b: h.sesi[k].id }));
            return <tr key={s.id}>
              <td>{jam(awal)}–{s.sampai_selesai ? 'selesai' : jam(t)}</td>
              <td style={{ width: 70 }}><input aria-label="JP" type="number" min={1} key={s.jp} defaultValue={s.jp ?? ''} onBlur={e => { const v = Number(e.target.value) || null; if (v !== s.jp) ubah(s.id, v ? { jp: v, durasi_menit: v * j.menit_per_jp } : { jp: null }); }} /></td>
              <td>{s.tipe === 'materi' ? <>
                  <select aria-label="Mata pelajaran" value={s.mapel_id!} onChange={e => ubah(s.id, { mapel_id: Number(e.target.value) })}>{mp.map(m => <option key={m.id} value={m.id}>MP {m.nomor}: {m.nama}</option>)}</select>
                  <select aria-label="Teori atau praktik" value={s.teori_praktik ?? ''} onChange={e => ubah(s.id, { teori_praktik: e.target.value || null })}><option value="">-</option><option value="teori">Teori</option><option value="praktik">Praktik</option></select>{s.keterangan}</>
                : <><input aria-label="Kegiatan" key={s.nama_kegiatan} defaultValue={s.nama_kegiatan ?? ''} onBlur={e => e.target.value !== (s.nama_kegiatan ?? '') && ubah(s.id, { nama_kegiatan: e.target.value })} />
                  <label>Menit <input type="number" min={0} style={{ width: 90 }} key={s.durasi_menit} defaultValue={s.durasi_menit} onBlur={e => Number(e.target.value) !== s.durasi_menit && ubah(s.id, { durasi_menit: Number(e.target.value) })} /></label></>}</td>
              <td><input aria-label="Pengajar, pisahkan dengan /" list="orang" key={nama} defaultValue={nama} onBlur={e => { const v = e.target.value.split(' / ').map(x => x.trim()).filter(Boolean); if (v.join(' / ') === nama) return;
                const baru = v.filter(x => !orang.includes(x)); if (baru.length && !confirm(`Tambah nama baru: ${baru.join(', ')}?`)) return muat(); jalan(db.rpc('atur_pengajar', { p_sesi: s.id, p_nama: v })); }} /></td>
              <td><input aria-label="Media" list="media" key={s.media?.nama} defaultValue={s.media?.nama ?? ''} onBlur={e => e.target.value !== (s.media?.nama ?? '') && jalan(db.rpc('atur_media', { p_sesi: s.id, p_nama: e.target.value }))} /></td>
              <td style={{ whiteSpace: 'nowrap' }}><button disabled={!i} onClick={() => tukar(i - 1)}>Naik</button> <button disabled={i === h.sesi.length - 1} onClick={() => tukar(i + 1)}>Turun</button> <button onClick={() => confirm('Hapus baris ini?') && jalan(db.from('sesi').delete().eq('id', s.id))}>Hapus</button></td>
            </tr>; })}
          <tr><td colSpan={6}><button onClick={() => tambah(h, true)}>Tambah materi</button> <button onClick={() => tambah(h, false)}>Tambah kegiatan</button></td></tr>
        </Fragment>; })}
    </tbody></table></>);
}
