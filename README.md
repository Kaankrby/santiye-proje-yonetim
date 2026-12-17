# Şantiye Proje Yönetim Merkezi

Şantiye iş planı, Gantt & revizyon takibi, Kanban saha eksikleri, mahal bazlı QA/QC teslim kontrolleri, vektörel PDF pafta okuyucu, ihale/tedarik paketleri, günlük saha puantajı ve Google Drive sıfır-silme arşiv otomasyonunu tek bir uygulamada birleştiren **açık kaynak (MIT)**, kendi sunucunuzda (**Hostinger VPS / Docker / Nginx**) barındırılabilir proje yönetim portalı.

İlk kurulumda örnek proje (`PROJE-001`), 8 anonim örnek mahal kartı, örnek Kanban eksikleri, tedarik paketleri ve puantaj verileriyle hemen denenebilir; Supabase ve Google Drive bağlandığında canlı ekibinizle gerçek zamanlı çalışır.

## Canlı Demo

Kurulum yapmadan tarayıcınızda deneyin: **[https://kaankrby.github.io/santiye-proje-yonetim/](https://kaankrby.github.io/santiye-proje-yonetim/)**

- **Giriş gerektirmez:** Anonim demo modunda doğrudan açılır; yaptığınız değişiklikler yalnızca kendi tarayıcınızda (`localStorage`) saklanır.
- **Hazır mimari paftalar & hotspotlar:** Bodrum ve Zemin Kat CAD/SVG kat planları, mahal hotspot etiketleri, Gantt iş planı ve mahal QA/QC kontrol listeleri yüklü gelir.
- **Tek tıkla sıfırlama:** Üstteki **CANLI DEMO** çubuğundaki **Demoyu Sıfırla** düğmesiyle tüm demo verilerini ilk hâline döndürebilirsiniz.

## Ekran Görüntüleri

### Ana İş Planı & Gantt Takip Matrisi
![Ana İş Planı ve Gantt Şeması](docs/screenshots/01-ana-plan-gantt.png)

### Pafta Görüntüleyici & Mahal Hotspotları
![Mimari Kat Planı ve Mahal Hotspotları](docs/screenshots/02-pafta-hotspot.png)

### Mahal Bazlı QA/QC & Teslim Kontrolleri
![Mahal QA/QC Kontrol Listesi](docs/screenshots/03-mahal-qa-qc.png)

### 6 Kanallı Şantiye Sohbeti, `#duyurular` Otomatik Yayın & `@ai` Soru-Cevap
![6 Kanallı Şantiye Sohbeti ve @ai](docs/screenshots/04-sohbet-kanallar-ai.png)

### `#puantaj` Kanalında Otomatik Günlük Puantaj Ayrıştırma
![Günlük Puantaj Otomatik Ayrıştırma](docs/screenshots/05-puantaj-otomatik-sohbet.png)

### Rol, İzin Profilleri & Modül Bazlı Erişim Matrisi (Supabase RLS)
![İzin Profilleri ve Modül Erişim Matrisi](docs/screenshots/06-izin-profilleri-denetim.png)

### Yapay Zeka Sağlayıcı & Sohbet Kanalları Yönetim Merkezi
![Yapay Zeka ve Sohbet Ayarları](docs/screenshots/07-ai-sohbet-ayarlari.png)

## Öne Çıkan Özellikler

- **Ana İş Planı & Gantt:** Sabit plan vs. güncel tahmin karşılaştırması, bağımlılık çizgileri, faz bazlı filtreleme ve Excel/CSV/JSON içe aktarma.
- **Mahal QA/QC & Dijital İkiz:** Kat ve mahal bazlı disiplin kontrolleri, arayüzden düzenlenebilir teknik mahal özellikleri (`specs`), **Mahal Kataloğu JSON** dışa/içe aktarma, QR kod ile sahadan hızlı erişim, fotoğraf ekleme ve teslim yüzdesi hesaplama.
- **Saha Kanban, Sorumlu Atama & Tedarik/İhale:** Acil/kritik eksik listeleri, mevcut proje ekibi (`allowed_editors`) ve alt yüklenicilerden tek tıkla sorumlu atama, mahal eksikleriyle çift yönlü senkronizasyon ve keşif/metraj (BOQ) ilerleme analizi.
- **Pafta / Revit PDF Okuyucu:** Vektörel PDF paftalarından otomatik mahal etiketi (`PRJ/101/001`, `M-101` vb.) hotspot çıkarımı, **Pafta Paketi JSON** dışa/içe aktarma ve zumlu inceleme.
- **Belgeler & Revizyonlar Yönetimi:** Yeni belge ekleme, satır içi düzenleme, eski dosya/Drive bağlantısını not geçmişinde koruyan sıfır-silmeli revizyon artırma, disiplin/durum filtreleme ve JSON/CSV dışa/içe aktarma.
- **Rol, İzin Profilleri & Canlı Erişim Denetimi (Supabase RLS):** 4 hazır profil (**Yönetici**, **Düzenleyici**, **Alt Yüklenici**, **İzleyici / Salt Okunur**) + özel taşeron/işveren profilleri, 10 modül bazlı **Gizli / İzleyici / Düzenleyici** matrisi, kişi bazlı modül istisnası, firma eşleştirme ve **Canlı Erişim Denetim Tablosu** — kısıtlar hem arayüzde hem **Supabase PostgreSQL RLS** düzeyinde zorlanır.
- **6 Kanallı Canlı Şantiye Sohbeti (Chat), Anlık Bildirimler, `@ai` Soru-Cevap & Yapay Zeka İşleme Merkezi:** Sayfa yenilemeden çalışan 3 katmanlı gerçek zamanlı akış (**Supabase Realtime Broadcast `<50 ms` ping + Postgres Changes + akıllı delta eşitleme & uyanma yakalayıcı**), 6 varsayılan kanal (**Genel Duyurular** — yazıldığında tüm gruplara otomatik yayınlanır, **Saha Koordinasyon**, **Proje Müdürleri & Teknik Ofis**, iç gizli **Yönetim & İcra**, **Alt Yüklenici & Tedarik** ve kopyalanan metinleri otomatik ayrıştıran **Günlük Puantaj**), kanal bazlı RLS, tarayıcı/ses/rozet bildirimleri + opsiyonel **kilit ekranı mobil Web Push (PWA + VAPID + `send-chat-push` Edge Function)**, kamera/fotoğraf (Drive arşivli) ve Türkçe sesle yazma, `#mahal`/`#kanban` etiketleme, **mesaj düzenleme (yazan: 1 dk) ve silme (yazan: 15 sn; Yönetici / Proje Müdürü: süresiz, sunucu tetikleyicisiyle zorlanır, soft delete + düzenleme geçmişi)**, sohbet içi **`@ai`** soru-cevap ve insan onaylı AI aktarım merkezi.
- **Proje Künyesi, Artistik Ana Sayfa Vitrini & Yönetim Merkezi:** Özelleştirilebilir ana sayfa başlığı ve kapak görseli vitrini (Üst/Orta/Alt kadraj + tam ekran önizleme), işveren/müellif/ruhsat künyesi, alt yüklenici rehberi, yetkili ekip & 4-disiplin kilidi, AI/sohbet ayarları, webhook bildirimleri, Google Drive köprüsü ve white-label HTML/PWA başlıkları tek ekranda.
- **Günlük Saha Raporu, Puantaj & Yönetici Özeti:** WhatsApp özet metni, 4 sekmeli `.xlsx` yönetici raporu ve Markdown arşiv dışa aktarımı.
- **Sıfır Silme (Append-Only) Google Drive Arşivi:** Kendi Google Drive’ınızda kat/mahal, Kanban, rapor ve doküman klasörlerine sürüm korumalı otomatik arşivleme.
- **Çevrimdışı Kuyruk & PWA:** Şantiye interneti kesildiğinde fotoğrafları ve değişiklikleri yerel kuyrukta tutup bağlantı gelince eşitleme.

### Yapay Zeka Sağlayıcıları (v1.7.0)

Yönetim → **AI & Sohbet** ekranında 10 öncü sağlayıcı + 2 ağ geçidi hazır gelir. Model listesi öneridir; herhangi bir model kimliği elle yazılabilir. BYOK anahtarları **yalnızca tarayıcıda, sağlayıcı bazında** saklanır; üretim için `ai-chat-triage` Edge Function modu önerilir (`AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, opsiyonel `AI_BASE_URL`).

| Sağlayıcı | Örnek güncel modeller | Kimlik doğrulama | Tarayıcı (BYOK) |
|---|---|---|---|
| OpenAI | `gpt-6.3-astra`, `gpt-6.2-sol`, `gpt-6.1-terra`, `gpt-6-luna` | `Authorization: Bearer` | Doğrudan |
| Anthropic | `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5` | `x-api-key` + `anthropic-version` | Doğrudan |
| Google Gemini | `gemini-4-carbon`, `gemini-4-neon`, `gemini-4-hydrogen`, `gemini-3.8-flash` | `x-goog-api-key` | Doğrudan |
| xAI Grok | `grok-4.7` | `Authorization: Bearer` | Doğrudan |
| DeepSeek | `deepseek-flash`, `deepseek-v4-pro` | `Authorization: Bearer` | Edge önerilir |
| Mistral | `mistral-large-4-0`, `mistral-small-latest` | `Authorization: Bearer` | Edge önerilir |
| Alibaba Qwen | `qwen4-max`, `qwen3.8-max`, `qwen4-35b-a3b` | `Authorization: Bearer` (bölge URL’si) | Edge önerilir |
| Moonshot Kimi | `kimi-k3.1-pro`, `kimi-k3` | `Authorization: Bearer` | Edge önerilir |
| Z.ai GLM | `glm-5.4`, `glm-5.3`, `glm-5.3-flash` | `Authorization: Bearer` | Edge önerilir |
| Azure OpenAI / Foundry | Dağıtım (deployment) adı | `api-key` + kaynak Base URL | Edge önerilir |
| OpenRouter (ağ geçidi) | `vendor/model` | `Authorization: Bearer` | Doğrudan |
| Özel OpenAI uyumlu (Ollama, vLLM…) | Serbest | Opsiyonel Bearer + Base URL | Sunucuya bağlı |

---

## Mimari Özeti

```
[ Tarayıcı / PWA ]  ───▶  [ Hostinger VPS (Docker + Nginx) ]
        │
        ├──▶ [ Supabase (Ücretsiz Katman) ] : Postgres, RLS, Google OAuth, Realtime, Storage, Edge Functions
        └──▶ [ Google Apps Script Web App ] : Kendi Google Drive klasörünüze sıfır-silme arşivleme
```

---

## 1. Yerel Geliştirme / Hızlı Deneme

Node.js **22+** gerekir.

```bash
git clone https://github.com/Kaankrby/santiye-proje-yonetim.git
cd santiye-proje-yonetim
cp .env.example .env
npm install
npm run dev
```

`.env` içindeki `VITE_SUPABASE_URL` ve `VITE_SUPABASE_ANON_KEY` boş bırakıldığında uygulama **yerel anonim örnek modu** ile açılır ve tarayıcı `localStorage` üzerinde test edilebilir.

---

## 2. Supabase Kurulumu (Canlı Veritabanı & Google OAuth)

1. [Supabase](https://supabase.com) üzerinde ücretsiz yeni bir proje oluşturun.
2. **SQL Editor** ekranını açıp [`supabase/schema.sql`](supabase/schema.sql) dosyasının tamamını yapıştırıp çalıştırın (`PROJE-001` başlangıç verileri idempotent biçimde eklenir). Mevcut canlı bir veritabanını yükseltiyorsanız [`supabase/migrations/20261216_add_room_specs.sql`](supabase/migrations/20261216_add_room_specs.sql), [`supabase/migrations/20261216_add_project_profile_state.sql`](supabase/migrations/20261216_add_project_profile_state.sql), [`supabase/migrations/20261217_add_permission_profiles_rbac.sql`](supabase/migrations/20261217_add_permission_profiles_rbac.sql), [`supabase/migrations/20261217_add_chat_and_ai_triage.sql`](supabase/migrations/20261217_add_chat_and_ai_triage.sql) ve [`supabase/migrations/20261217_add_push_subscriptions.sql`](supabase/migrations/20261217_add_push_subscriptions.sql) migrasyonlarını çalıştırın.
3. İlk yönetici hesabınızı SQL Editor üzerinden ekleyin:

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

4. **Authentication → Providers → Google** sekmesinde Google Cloud OAuth istemcinizin Client ID / Secret bilgilerini tanımlayın.
5. **Authentication → URL Configuration** altında:
   - **Site URL:** `https://proje.example.com`
   - **Redirect URLs:** `https://proje.example.com/**` ve yerel test için `http://localhost:3000/**`
6. **Project Settings → API** altından `Project URL` ve public `anon` anahtarını `.env` dosyasına yazın (`service_role` anahtarını **asla** tarayıcıya veya `.env` dosyasına koymayın).
7. **(Opsiyonel) Kilit Ekranı Mobil Push Bildirimleri (Web Push · VAPID):** Canlı sohbet akışı ve tarayıcı içi ses/bildirimler ek kurulum olmadan çalışır. Telefon kilitliyken veya uygulama kapalıyken bildirim almak için VAPID anahtarı üretip hazır [`supabase/functions/send-chat-push`](supabase/functions/send-chat-push/index.ts) Edge Function’ını dağıtın, ardından **Yönetim → AI & Sohbet** ekranından `VAPID Public Key` değerini kaydedin:

```bash
npx web-push generate-vapid-keys
supabase secrets set VAPID_PUBLIC_KEY="<public>" VAPID_PRIVATE_KEY="<private>" VAPID_SUBJECT="mailto:yonetici@example.com"
supabase functions deploy send-chat-push
```

> **iOS (iPhone/iPad) Notu:** Apple Web Push için Safari’den **Paylaş → Ana Ekrana Ekle** adımıyla uygulamayı ana ekrandan açmak gerekir; Android ve masaüstü tarayıcılar doğrudan abone olabilir.

---

## 3. Google Drive Arşivi (Apps Script Tek Tıkla Klasör Kurulumu)

Saha fotoğraflarının ve haftalık/günlük raporların kendi Google Drive’ınıza yedeklenmesi için harici sunucu veya ücretli depolama gerekmez:

1. Google Drive’da projeniz için yeni bir ana klasör oluşturun ve adres çubuğundaki klasör ID’sini kopyalayın (`https://drive.google.com/drive/folders/<KLASOR_ID>`).
2. [script.google.com](https://script.google.com) üzerinde yeni bir proje açın ve [`deploy/google-drive-photo-bridge.gs`](deploy/google-drive-photo-bridge.gs) dosyasının tamamını `Code.gs` içine yapıştırın.
3. `ROOT_FOLDER_ID` değerini kendi Drive ana klasör ID’niz ile değiştirin.
4. **Proje Ayarları → Komut Dosyası Özellikleri** kısmına `UPLOAD_SECRET` adıyla güçlü bir parola ekleyin.
5. Üst menüden `setupFolders` fonksiyonunu seçip **Çalıştır**’a basın ve izin verin. Script 4 alt klasörü otomatik oluşturur:
   - `01_Mahal_Fotograflari`
   - `02_Kanban_Saha_Konulari`
   - `03_Saha_Raporlari`
   - `04_Belgeler_ve_Revizyonlar`
   ve Execution Log ekranında `.env` dosyanıza doğrudan yapıştırabileceğiniz `VITE_DRIVE_*_URL` satırlarını üretir.
6. Sağ üstten **Dağıt → Yeni dağıtım → Web Uygulaması** seçin:
   - **Yürütme kimliği:** Ben (Me)
   - **Erişim izni:** Herkes (Anyone)
7. Oluşan Web App URL’sini `VITE_DRIVE_BRIDGE_URL`, parolanızı `VITE_DRIVE_BRIDGE_SECRET` olarak `.env` dosyanıza ekleyin.

---

## 4. Hostinger VPS / Docker ile Yayınlama

### Seçenek A — Doğrudan VPS üzerinde Docker Compose build

```bash
cp .env.example .env
# .env içine Supabase, marka ve Google Drive değerlerinizi yazın
docker compose up -d --build
```

Uygulama `APP_PORT` (varsayılan `8080`) üzerinden Nginx ile sunulur; Hostinger paneli veya mevcut Nginx/Caddy/Traefik ters vekilinizle alan adınıza bağlayabilirsiniz.

### Seçenek B — Open-Core Özel Proje Dağıtımı (Private GHCR + Traefik)

Gerçek şantiye veya kurumsal kurulumlar için bu açık kaynak motor deposunu sürüm etiketiyle (`v1.x.x` / `main`) takip eden, yalnızca `docker-compose.vps.yml` ve özel GitHub Secrets/Variables içeren **özel (private)** bir dağıtım deposu kullanmanız önerilir. Ayrıntılı mimari, güvenlik kuralları ve hazır iş akışı için [`docs/OPEN_CORE_DAGITIM.md`](docs/OPEN_CORE_DAGITIM.md) ve [`docs/YAYIN_KURULUMU.md`](docs/YAYIN_KURULUMU.md) rehberlerine bakın.

### Seçenek C — GitHub Pages (Ücretsiz Canlı Demo)

Depoyu fork’ladıktan veya yayınladıktan sonra **Settings → Pages → Source: GitHub Actions** seçeneğini açmanız yeterlidir. [`deploy-pages.yml`](.github/workflows/deploy-pages.yml) iş akışı uygulamayı otomatik olarak `VITE_BASE_PATH="/<repo>/"` alt yoluyla statik derleyip GitHub Pages üzerinde canlı demoyu yayınlar.

---

## 5. Veri İçe/Dışa Aktarma Şablonları ve Rehberler

Kendi gerçek projenizi kaynak koda dokunmadan yüklemek için:

- **Ana İş Planı (Excel / CSV):** Uygulama içindeki **Şablon indir** düğmesini veya [`public/IS_PLANI_SABLONU_V1.xlsx`](public/IS_PLANI_SABLONU_V1.xlsx) dosyasını kullanın.
- **Mahal Kataloğu JSON (`specs` dâhil):** **Mahal QA/QC** ekranındaki **Katalog JSON Dışa / İçe Aktar** aracıyla 50–300+ mahallik listeyi mevcut kontrol listelerini ve teslim imzalarını koruyarak yükleyin/yedekleyin.
- **Pafta Paketi JSON:** **Paftalar** ekranındaki **Paket JSON Dışa / İçe Aktar** aracıyla çizim paketlerini, revizyonları ve mahal hotspotlarını kayıpsız aktarın.

İlgili belgeler:
- Open-Core özel proje dağıtım rehberi: [`docs/OPEN_CORE_DAGITIM.md`](docs/OPEN_CORE_DAGITIM.md)
- Hostinger + Supabase + Drive yayın kurulumu: [`docs/YAYIN_KURULUMU.md`](docs/YAYIN_KURULUMU.md)
- Şablon sözleşmesi: [`docs/IS_PLANI_SABLONU_V1.md`](docs/IS_PLANI_SABLONU_V1.md)
- Proje kurulum rehberi: [`docs/PROJE_KURULUMU.md`](docs/PROJE_KURULUMU.md)
- Saha raporu CSV aktarımı: [`docs/SAHA_RAPORU_AKTARIMI.md`](docs/SAHA_RAPORU_AKTARIMI.md)

## Doğrulama Komutları

```bash
npm run typecheck
npm test
npm run lint
npm run build:hostinger
```

## Güvenlik ve Lisans

- Güvenlik ilkeleri: [`SECURITY.md`](SECURITY.md)
- Lisans: [`LICENSE`](LICENSE) (MIT)

---

Parametrically tarafından geliştirildi — kurumsal kurulum, özel şantiye akışları ve BIM / Revit entegrasyonu için: [parametrically.com](https://parametrically.com)
