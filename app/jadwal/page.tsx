'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { db, cek } from '@/lib/db';
type J = { id: number; nama: string; tipe: string; status: string };
export default function Daftar() {
  const [list, setList] = useState<J[]>([]); const router = useRouter();
  useEffect(() => { db.from('jadwal').select('id,nama,tipe,status').order('id', { ascending: false }).then(r => setList(cek(r) as J[])); }, []);
  return (<>
    <h1>Jadwal pelatihan</h1>
    <form className="bar" onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget);
      if (['online', 'offline'].some(k => f.get(k) && new Date(String(f.get(k))).getUTCDay() % 6 === 0)) return alert('Tanggal mulai jatuh pada Sabtu atau Minggu. Pilih hari kerja.');
      const id = cek(await db.rpc('salin_jadwal', { p_sumber: Number(f.get('sumber')), p_nama: f.get('nama'), p_online: f.get('online'), p_offline: f.get('offline') || null }));
      router.push(`/jadwal/${id}`); }}>
      <label>Salin dari<br /><select name="sumber" key={list.length}>{list.map(j => <option key={j.id} value={j.id}>{j.nama}</option>)}</select></label>
      <label>Nama angkatan<br /><input name="nama" required /></label>
      <label>Hari ke-1 online<br /><input name="online" type="date" required /></label>
      <label>Mulai offline<br /><input name="offline" type="date" /></label>
      <button className="utama">Buat jadwal</button>
    </form>
    <table><thead><tr><th>Nama</th><th>Jenis data</th><th>Status</th></tr></thead><tbody>
      {list.map(j => <tr key={j.id}><td><Link href={`/jadwal/${j.id}`}>{j.nama}</Link></td><td>{j.tipe === 'template' ? 'Master' : 'Angkatan'}</td><td>{j.status === 'draft' ? 'Draft' : 'Disahkan'}</td></tr>)}
    </tbody></table></>);
}
