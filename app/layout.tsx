import './globals.css';
import Shell from './shell';
export const metadata = { title: 'Jadwal Pelatihan' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="id"><body><Shell>{children}</Shell></body></html>;
}
