const P = { seret: 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01', naik: 'M12 19V5M6 11l6-6 6 6', turun: 'M12 5v14M6 13l6 6 6-6', sisip: 'M12 5v14M5 12h14', pecah: 'M6 9a3 3 0 100-6 3 3 0 000 6zM6 21a3 3 0 100-6 3 3 0 000 6zM8 8l12 12M8 16L20 4', hapus: 'M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13' };
export function Tombol({ ikon, label, ...p }: { ikon: keyof typeof P; label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className="ikon" title={label} aria-label={label} {...p}><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d={P[ikon]} /></svg></button>;
}
