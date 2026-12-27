'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { db, cek } from '@/lib/db';
export default function Beranda() {
  const [list, setList] = useState<{ id: number; nama: string; status: string }[]>([]);
  useEffect(() => { db.from('jadwal').select('id,nama,status').eq('tipe', 'angkatan').order('id', { ascending: false }).limit(10).then(r => setList(cek(r)!)); }, []);
  return <><h1>Jadwal terbaru</h1>
    {!list.length && <p>Belum ada jadwal angkatan. <Link href="/jadwal">Buat dari master</Link>.</p>}
    <table className="ringkas"><tbody>{list.map(j => <tr key={j.id}><td><Link href={`/jadwal/${j.id}`}>{j.nama}</Link></td><td>{j.status === 'draft' ? 'Draft' : 'Disahkan'}</td></tr>)}</tbody></table></>;
}
