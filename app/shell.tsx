'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { db } from '@/lib/db';
export default function Shell({ children }: { children: React.ReactNode }) {
  const [masuk, setMasuk] = useState<boolean | null>(null);
  useEffect(() => {
    db.auth.getSession().then(r => setMasuk(!!r.data.session));
    const { data } = db.auth.onAuthStateChange((_, s) => setMasuk(!!s));
    return () => data.subscription.unsubscribe();
  }, []);
  if (masuk === null) return <main>Memuat…</main>;
  if (!masuk) return (
    <main><h1>Masuk admin</h1>
      <form onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget);
        const { error } = await db.auth.signInWithPassword({ email: String(f.get('email')), password: String(f.get('sandi')) });
        if (error) alert('Gagal masuk: ' + error.message); }}>
        <label>Email <input name="email" type="email" required /></label> <label>Kata sandi <input name="sandi" type="password" required /></label> <button className="utama">Masuk</button>
      </form></main>);
  return <div className="rangka"><nav><strong>INKALINDO</strong><Link href="/">Beranda</Link><Link href="/jadwal">Jadwal pelatihan</Link><button onClick={() => db.auth.signOut()}>Keluar</button></nav><main>{children}</main></div>;
}
