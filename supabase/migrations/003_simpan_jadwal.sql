create or replace function public.simpan_jadwal(p_id bigint, p_hari jsonb) returns void language plpgsql set search_path='' as $$
declare h jsonb; s jsonb; i int; sb bigint;
begin
  delete from public.sesi where hari_id in (select id from public.hari where jadwal_id=p_id);
  for h in select * from jsonb_array_elements(p_hari) loop
    update public.hari set nomor_hari=(h->>'nomor_hari')::int, tanggal=(h->>'tanggal')::date, jam_mulai=(h->>'jam_mulai')::time where id=(h->>'id')::bigint and jadwal_id=p_id;
    if not found then raise exception 'Hari tidak ditemukan'; end if;
    i := 0;
    for s in select * from jsonb_array_elements(h->'sesi') loop
      i := i+1;
      insert into public.sesi(hari_id,urutan,tipe,mapel_id,teori_praktik,keterangan,nama_kegiatan,jp,durasi_menit,jeda_sebelum_menit,sampai_selesai)
      values((h->>'id')::bigint,i,s->>'tipe',(s->>'mapel_id')::bigint,s->>'teori_praktik',s->>'keterangan',s->>'nama_kegiatan',(s->>'jp')::int,(s->>'durasi_menit')::int,(s->>'jeda_sebelum_menit')::int,(s->>'sampai_selesai')::boolean) returning id into sb;
      perform public.atur_pengajar(sb, array(select trim(x) from unnest(string_to_array(s->>'orang',' / ')) x where trim(x)<>''));
      perform public.atur_media(sb, s->>'media');
    end loop;
  end loop;
end $$;
