begin;
alter table public.hari drop constraint hari_jadwal_id_nomor_hari_key;
create function public.hari_kerja(d date, arah int) returns date language plpgsql immutable set search_path='' as $$
begin if d is null then return null; end if; loop d := d + arah; exit when extract(isodow from d) < 6; end loop; return d; end $$;

create function public.salin_jadwal(p_sumber bigint, p_nama text, p_online date, p_offline date default null) returns bigint language plpgsql set search_path='' as $$
declare j bigint; h record; s record; hb bigint; sb bigint; t date; m text := '';
begin
  insert into public.jadwal(kurikulum_id,nama,tipe,menit_per_jp,disalin_dari) select kurikulum_id,p_nama,'angkatan',menit_per_jp,id from public.jadwal where id=p_sumber returning id into j;
  for h in select * from public.hari where jadwal_id=p_sumber order by nomor_hari loop
    if h.mode<>m then m:=h.mode; t:=case when m='online' then p_online else p_offline end;
      if h.nomor_hari=0 then t:=public.hari_kerja(p_online,-1); end if;
    elsif h.nomor_hari=1 then t:=p_online;
    else t:=public.hari_kerja(t,1); end if;
    insert into public.hari(jadwal_id,nomor_hari,tanggal,mode,jam_mulai) values(j,h.nomor_hari,t,h.mode,h.jam_mulai) returning id into hb;
    for s in select * from public.sesi where hari_id=h.id order by urutan loop
      insert into public.sesi(hari_id,urutan,tipe,mapel_id,teori_praktik,keterangan,nama_kegiatan,jp,durasi_menit,jeda_sebelum_menit,sampai_selesai,media_id)
      values(hb,s.urutan,s.tipe,s.mapel_id,s.teori_praktik,s.keterangan,s.nama_kegiatan,s.jp,s.durasi_menit,s.jeda_sebelum_menit,s.sampai_selesai,s.media_id) returning id into sb;
      insert into public.sesi_pengajar select sb,pengajar_id,urutan,nama_tercetak from public.sesi_pengajar where sesi_id=s.id;
    end loop;
  end loop;
  return j;
end $$;

-- Ubah satu tanggal: hari sesudahnya dalam blok yang sama ikut bergeser.
create function public.geser_tanggal(p_hari bigint, p_tanggal date) returns void language plpgsql set search_path='' as $$
declare a public.hari; h record; t date := p_tanggal;
begin
  select * into a from public.hari where id=p_hari;
  update public.hari set tanggal=t where id=p_hari;
  for h in select id from public.hari where jadwal_id=a.jadwal_id and mode=a.mode and nomor_hari>a.nomor_hari order by nomor_hari loop
    t:=public.hari_kerja(t,1); update public.hari set tanggal=t where id=h.id;
  end loop;
end $$;

create function public.tukar_sesi(a bigint, b bigint) returns void language sql set search_path='' as $$
  update public.sesi x set urutan=y.urutan from public.sesi y where (x.id=a and y.id=b) or (x.id=b and y.id=a) $$;

create function public.atur_pengajar(p_sesi bigint, p_nama text[]) returns void language plpgsql set search_path='' as $$
declare i int; p bigint;
begin
  delete from public.sesi_pengajar where sesi_id=p_sesi;
  for i in 1..coalesce(array_length(p_nama,1),0) loop
    insert into public.pengajar(nama_lengkap) values(p_nama[i]) on conflict (nama_lengkap) do update set nama_lengkap=excluded.nama_lengkap returning id into p;
    insert into public.sesi_pengajar values(p_sesi,p,i,p_nama[i]) on conflict do nothing;
  end loop;
end $$;

create function public.atur_media(p_sesi bigint, p_nama text) returns void language plpgsql set search_path='' as $$
declare m bigint;
begin
  if nullif(trim(p_nama),'') is not null then
    insert into public.media(nama) values(trim(p_nama)) on conflict (nama) do update set nama=excluded.nama returning id into m;
  end if;
  update public.sesi set media_id=m where id=p_sesi;
end $$;

create table public.riwayat (id bigint generated always as identity primary key, waktu timestamptz not null default now(), pelaku uuid default auth.uid(), tabel text not null, aksi text not null, lama jsonb, baru jsonb);
alter table public.riwayat enable row level security;
create policy baca on public.riwayat for select to authenticated using (public.is_admin());
revoke all on public.riwayat from anon, authenticated; grant select on public.riwayat to authenticated;
create function public.catat() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.riwayat(tabel,aksi,lama,baru) values(tg_table_name,tg_op,to_jsonb(old),to_jsonb(new)); return null; end $$;
create trigger catat after insert or update or delete on public.sesi for each row execute function public.catat();
create trigger catat after update on public.hari for each row execute function public.catat();
create trigger catat after update on public.jadwal for each row execute function public.catat();
commit;
