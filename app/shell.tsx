'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Ikon } from './ikon';
import { db } from '@/lib/db';
export default function Shell({ children }: { children: React.ReactNode }) {
  const [masuk, setMasuk] = useState<boolean | null>(null);
  const path = usePathname(); const [ciut, setCiut] = useState(false);
  useEffect(() => { setCiut(!!localStorage.getItem('ciut')); }, []);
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
  const menu = [['/', 'Beranda', 'rumah'], ['/jadwal', 'Jadwal pelatihan', 'kalender']] as const;
  return <div className={ciut ? 'rangka ciut' : 'rangka'}><nav aria-label="Menu utama">
    <button aria-expanded={!ciut} aria-label={ciut ? 'Lebarkan menu' : 'Ciutkan menu'} title={ciut ? 'Lebarkan menu' : 'Ciutkan menu'} onClick={() => { setCiut(!ciut); localStorage.setItem('ciut', ciut ? '' : '1'); }}><Ikon n="menu" /><span>INKALINDO</span></button>
    {menu.map(([href, teks, ikon]) => <Link key={href} href={href} title={teks} aria-label={teks} aria-current={(href === '/' ? path === '/' : path.startsWith(href)) ? 'page' : undefined}><Ikon n={ikon} /><span>{teks}</span></Link>)}
    <button title="Keluar" aria-label="Keluar" onClick={() => db.auth.signOut()}><Ikon n="keluar" /><span>Keluar</span></button>
  </nav><main>{children}</main></div>;
}
