# Hostinger + Supabase + Google Drive bağımsız yayın rehberi

Bu mimaride statik web uygulaması Hostinger VPS üzerinde Docker/Nginx ile sunulur; canlı veritabanı ve yetkilendirme Supabase Postgres’te, saha fotoğraf ve rapor arşivleri ise kendi Google Drive hesabınızda kalır.

## 1. Supabase şeması ve ilk yönetici

1. Supabase projesinde `SQL Editor` ekranını açın.
2. `supabase/schema.sql` dosyasının tamamını çalıştırın. Mevcut canlı bir veritabanını güncelliyorsanız `room_handovers.specs` kolonu için [`supabase/migrations/20261216_add_room_specs.sql`](../supabase/migrations/20261216_add_room_specs.sql) migrasyonunu çalıştırın (idempotenttir, mevcut veriyi korur).
3. `Table Editor` içinde `projects`, `phases`, `tasks`, `room_handovers`, `audit_logs` ve diğer tabloların oluştuğunu kontrol edin.
4. `PROJE-001` örnek projesi ve başlangıç görevleri ilk kurulumda otomatik eklenir; tekrar çalıştırıldığında mevcut kayıtları silmez (`on conflict do nothing`).

İlk yönetici hesabınızı küçük harfle izin listesine ekleyin:

```sql
insert into public.allowed_editors(email, label, is_admin, role_key, role_title, discipline_role)
values ('yonetici@example.com', 'Proje Yöneticisi', true, 'proje_muduru', 'Proje Müdürü', 'project_manager')
on conflict (email) do update
  set label = excluded.label,
      is_admin = excluded.is_admin,
      role_key = excluded.role_key,
      role_title = excluded.role_title,
      discipline_role = excluded.discipline_role;
```

Yeni bir düzenleyici veya saha mühendisi eklemek yalnızca `is_admin = true` yetkili kullanıcılar veya Supabase SQL Editor üzerinden yapılır. Canlı Supabase modunda tüm okuma ve yazma işlemleri Google OAuth girişine ve `allowed_editors` listesine bağlıdır; listede yer almayan hesaplar erişim kapısında engellenir. Yalnızca `.env` olmadan başlatılan yerel demo modunda anonim önizleme açılır.

## 2. Google OAuth

1. Supabase `Authentication → Providers → Google` ekranında gösterilen callback adresini Google Cloud OAuth istemcisine redirect URI olarak ekleyin.
2. Google Client ID ve Client Secret değerlerini Supabase’e girip sağlayıcıyı açın.
3. `Authentication → URL Configuration` alanında:
   - Site URL: `https://proje.example.com`
   - Redirect URL: `https://proje.example.com/**`
   - Yerel geliştirme: `http://localhost:3000/**`
4. Supabase proje URL’sini ve public `anon` anahtarını alın (`service_role` anahtarını kesinlikle istemciye koymayın).

## 3. Google Drive arşivi ve Apps Script köprüsü

1. Google Drive’da projeniz için boş bir ana klasör oluşturun ve URL sonundaki klasör ID’sini kopyalayın.
2. [script.google.com](https://script.google.com) üzerinde yeni proje açın ve `deploy/google-drive-photo-bridge.gs` içeriğini yapıştırın.
3. Dosya içindeki `ROOT_FOLDER_ID` değerini kendi ana klasör ID’niz ile değiştirin.
4. Apps Script editöründe **Proje Ayarları → Komut Dosyası Özellikleri** bölümüne `UPLOAD_SECRET` adlı güçlü bir parola ekleyin.
5. Üst menüden `setupFolders` fonksiyonunu bir kez çalıştırın ve yetkilendirin; 4 alt klasörü (`01_Mahal_Fotograflari`, `02_Kanban_Saha_Konulari`, `03_Saha_Raporlari`, `04_Belgeler_ve_Revizyonlar`) otomatik oluşturur ve `.env` içine yapıştıracağınız hazır `VITE_DRIVE_*_URL` satırlarını Günlük (Execution Log) ekranına yazar.
6. **Dağıt → Yeni dağıtım → Web Uygulaması** seçin:
   - Yürütme kimliği: **Ben (Me)**
   - Erişim izni: **Herkes (Anyone)**
   - Çıkan Web App URL’sini `.env` dosyasında `VITE_DRIVE_BRIDGE_URL` olarak kaydedin.

## 4. Hostinger VPS Docker kurulumu

### Yöntem A — Sunucu üzerinde doğrudan Docker build (`docker-compose.yml`)

```bash
git clone https://github.com/Kaankrby/santiye-proje-yonetim.git
cd santiye-proje-yonetim
cp .env.example .env
# .env içine Supabase, marka ve Drive değişkenlerini yazın
docker compose up -d --build
```

Uygulama `APP_PORT` (varsayılan `8080`) üzerinden yayına alınır ve önüne Nginx/Traefik/Hostinger reverse proxy bağlanabilir.

### Yöntem B — Open-Core / GitHub Actions Private GHCR + Traefik (`docker-compose.vps.yml`)

> **Güvenlik uyarısı:** `VITE_DRIVE_BRIDGE_SECRET` ve özel Supabase bağlantı değerlerini **asla** herkese açık (public) bir GHCR imajına gömmeyin. Gerçek şantiyeler için motor deposunu sürüm etiketiyle çeken **private** bir dağıtım deposu kullanın; tam kurulum ve hazır iş akışı için [`docs/OPEN_CORE_DAGITIM.md`](OPEN_CORE_DAGITIM.md) rehberine bakın.

1. Özel dağıtım deponuzda **Settings → Secrets and variables → Actions** altında:
   - Secrets: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_DRIVE_BRIDGE_URL`, `VITE_DRIVE_BRIDGE_SECRET`
   - Variables (isteğe bağlı): `VITE_PROJECT_CODE`, `VITE_PROJECT_NAME`, `VITE_PROJECT_LOCATION`, `VITE_APP_NAME`, `VITE_APP_SHORT_NAME`, `VITE_APP_SUBTITLE`, `VITE_APP_URL`, `VITE_BASE_PATH`, `VITE_DRIVE_ROOT_URL`, `VITE_DRIVE_ROOMS_URL`, `VITE_DRIVE_KANBAN_URL`, `VITE_DRIVE_REPORTS_URL`, `VITE_DRIVE_DOCUMENTS_URL`
2. VPS üzerinde `.env` içine `CONTAINER_IMAGE=ghcr.io/<kullanici>/<ozel-depo>:latest` ve `APP_HOST=proje.example.com` yazın.
3. Konteyneri başlatın:

```bash
docker compose -f docker-compose.vps.yml pull
docker compose -f docker-compose.vps.yml up -d
```

Compose tanımı mevcut Traefik ağı üzerinden alan adını bağlar ve Let’s Encrypt sertifikası ister.

## 5. İlk canlı kontrol ve katalog aktarımı

1. Canlı adresi giriş yapmadan açın; kapalı devre erişim kapısı (Google ile Giriş) görünmelidir.
2. `allowed_editors` listesine eklenmiş Google hesabıyla giriş yapın; görev ilerlemesi veya durumunu değiştirin.
3. Sayfayı başka cihazda açarak Realtime güncellemeyi kontrol edin.
4. `Geçmiş` ekranında kullanıcı, tarih ve eski/yeni sürüm kaydını doğrulayın.
5. Excel şablonunu yalnız yeni proje veya revizyon başlangıcında içe aktarın.
6. Mahal listenizi ve teknik özelliklerini (`specs`) **Mahal QA/QC → Katalog JSON Dışa / İçe Aktar** aracıyla, Revit/PDF çizim paketlerinizi ise **Paftalar → Paket JSON Dışa / İçe Aktar** aracıyla kaynak koda dokunmadan içeri alın veya yedekleyin.
