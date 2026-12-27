# Jadwal Pelatihan
1. Supabase SQL Editor: jalankan `supabase/migrations/001…`, lalu `002…`.
2. Buat user di Authentication, matikan pendaftaran umum, lalu:
   `insert into public.admin(id,nama) select id,'Nama' from auth.users where email='email@kantor.com';`
3. Salin `.env.example` ke `.env.local` dan isi URL serta anon key.
4. `npm install && npm run dev`. Di Vercel, isi dua variabel yang sama.

## Belum ada
Ekspor Word/PDF, master MP/JP, master Dasar dan ALH, Jadikan master, split-view pratinjau, undo, Ctrl+K, alasan perubahan, cek bentrok pengajar, seret baris.
