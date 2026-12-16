-- Mahal teknik özelliklerini (kaplama, iklim/nem, kiriş altı kotu, MEP, yangın sınıfı ve profil)
-- kalıcı olarak saklamak için public.room_handovers tablosuna opsiyonel specs JSONB kolonu ekler.
-- Tekrar çalıştırılabilir (idempotent); mevcut canlı verileri korur.

alter table public.room_handovers
  add column if not exists specs jsonb;

notify pgrst, 'reload schema';
