# Open-Core Özel Proje Dağıtım Rehberi

Bu rehber, **açık kaynak motor** (`Kaankrby/santiye-proje-yonetim`) ile **özel proje yapılandırması ve canlı veriyi** birbirinden tamamen ayırarak kendi kurumunuzun veya şantiyenizin kapalı devre portalını nasıl çalıştıracağınızı anlatır.

## Neden Open-Core (Açık Kaynak Motor + Özel Veri/Yapılandırma)?

Klasik yöntemde açık kaynak bir depoyu fork’layıp içine müşteri adı, mahal listesi, pafta katalogları veya özel ortam ayarları eklendiğinde her yeni sürümde birleştirme (merge) çakışmaları çıkar ve gizli bilgilerin yanlışlıkla açık depoya sızma riski artar.

**Open-Core mimarisinde sorumluluklar net biçimde ayrılır:**

```
[ Kaankrby/santiye-proje-yonetim ]  (Herkese Açık Motor · Sürüm Etiketi: v1.x.x / main)
                 │
                 ▼  (GitHub Actions checkout @ seçili sürüm etiketi)
[ Özel Dağıtım Deponuz (Private) ]  (Yalnızca docker-compose.vps.yml + workflow + Secrets/Vars)
                 │
                 ▼  (Build args ile özel derleme)
[ Private GHCR Konteyner İmajı   ]  (ghcr.io/<kullanici>/<ozel-depo>:latest)
                 │
                 ▼  (docker compose pull && up -d)
[ Hostinger VPS + Traefik (TLS)  ]  ──▶  [ Supabase (Postgres/RLS/OAuth/Storage) ]
                                    └──▶  [ Google Drive (Sıfır-Silme Arşiv)     ]
```

- **Açık kaynak motor deposu (`Kaankrby/santiye-proje-yonetim`):** Yalnızca genel amaçlı uygulama kodu, arayüz bileşenleri ve anonim demo verisini içerir; düzenli olarak yeni özellik ve güvenlik güncellemeleri alır.
- **Özel dağıtım deponuz (Private Deploy Repo):** Kaynak kodu barındırmaz; içinde yalnızca `docker-compose.vps.yml`, GitHub Actions iş akışı (`.github/workflows/publish-container.yml`) ve GitHub Secrets / Variables tanımları bulunur.
- **Canlı proje veriniz:** İş planı, mahaller, teknik mahal özellikleri (`specs`), pafta kayıtları ve saha fotoğrafları kodun içine gömülmez; doğrudan kendi Supabase veritabanınız ve Google Drive klasörünüzde tutulur.

---

## Kritik Güvenlik Kuralı (Public vs. Private GHCR)

Vite derlemesi (`npm run build:hostinger`) sırasında tüm `VITE_*` ortam değişkenleri tarayıcıya sunulan statik JavaScript paketinin içine derlenir. Bu nedenle:

1. **ASLA** `VITE_DRIVE_BRIDGE_SECRET`, özel `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`, özel Google Drive klasör adresleri veya kurumsal marka bilgilerini **herkese açık (public)** bir GHCR konteyner imajına ya da herkese açık GitHub Pages derlemesine koymayın.
2. Özel dağıtım deponuzu mutlaka **Private** olarak oluşturun ve ilk derleme sonrasında oluşan GHCR paketinin (**Packages → Package settings → Change visibility**) **Private** olduğunu doğrulayın.
3. Supabase `service_role` anahtarını hiçbir zaman GitHub Secrets içine, `Dockerfile` build argümanlarına veya istemci koduna eklemeyin; tarayıcı yalnızca RLS ile korunan public `anon` anahtarını kullanmalıdır.
4. VPS sunucusunda özel GHCR imajını çekmek için yalnızca `read:packages` yetkisine sahip bir Personal Access Token (PAT) kullanın.

---

## 1. Özel Dağıtım Deposu Kurulumu

GitHub üzerinde yeni bir **Private** depo oluşturun (örnek: `ozel-santiye-deploy`). Bu depoda yalnızca iki dosya yer alır:

```text
ozel-santiye-deploy/
├── .github/
│   └── workflows/
│       └── publish-container.yml
└── docker-compose.vps.yml
```

### A) `.github/workflows/publish-container.yml`

Bu iş akışı `Kaankrby/santiye-proje-yonetim` motor deposunu seçtiğiniz sürüm etiketinde (`v1.x.x` veya `main`) indirir, kendi white-label ve bağlantı parametrelerinizle derler ve **özel** GHCR paketinize gönderir:

```yaml
name: Build and publish private portal image

on:
  push:
    branches: [main]
  workflow_dispatch:
    inputs:
      engine_ref:
        description: "Motor deposu sürüm etiketi veya dalı (örn. v1.0.0 veya main)"
        required: false
        default: ""

permissions:
  contents: read
  packages: write

jobs:
  publish:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - name: Motor deposunu indir (Kaankrby/santiye-proje-yonetim)
        uses: actions/checkout@v4
        with:
          repository: Kaankrby/santiye-proje-yonetim
          ref: ${{ inputs.engine_ref || vars.ENGINE_REF || 'main' }}

      - name: Küçük harfli özel GHCR imaj adını hesapla
        run: echo "IMAGE_NAME=ghcr.io/$(echo '${{ github.repository }}' | tr '[:upper:]' '[:lower:]')" >> "$GITHUB_ENV"

      - name: Docker Buildx kur
        uses: docker/setup-buildx-action@v3

      - name: GitHub Container Registry girişi
        uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Özel konteyner imajını derle ve yayınla
        uses: docker/build-push-action@v6
        with:
          context: .
          push: true
          tags: |
            ${{ env.IMAGE_NAME }}:latest
            ${{ env.IMAGE_NAME }}:${{ github.sha }}
          build-args: |
            VITE_SUPABASE_URL=${{ secrets.VITE_SUPABASE_URL }}
            VITE_SUPABASE_ANON_KEY=${{ secrets.VITE_SUPABASE_ANON_KEY }}
            VITE_PROJECT_CODE=${{ vars.VITE_PROJECT_CODE || 'PROJE-001' }}
            VITE_PROJECT_NAME=${{ vars.VITE_PROJECT_NAME || 'Örnek Şantiye — Ticari Tesis Projesi' }}
            VITE_PROJECT_LOCATION=${{ vars.VITE_PROJECT_LOCATION || 'İstanbul · Merkez Şantiye' }}
            VITE_APP_NAME=${{ vars.VITE_APP_NAME || 'Şantiye Proje Yönetim Merkezi' }}
            VITE_APP_SHORT_NAME=${{ vars.VITE_APP_SHORT_NAME || 'Şantiye Proje' }}
            VITE_APP_SUBTITLE=${{ vars.VITE_APP_SUBTITLE || 'YÖNETİM MERKEZİ' }}
            VITE_APP_URL=${{ vars.VITE_APP_URL }}
            VITE_BASE_PATH=${{ vars.VITE_BASE_PATH || '/' }}
            VITE_DRIVE_BRIDGE_URL=${{ secrets.VITE_DRIVE_BRIDGE_URL }}
            VITE_DRIVE_BRIDGE_SECRET=${{ secrets.VITE_DRIVE_BRIDGE_SECRET }}
            VITE_DRIVE_ROOT_URL=${{ vars.VITE_DRIVE_ROOT_URL }}
            VITE_DRIVE_ROOMS_URL=${{ vars.VITE_DRIVE_ROOMS_URL }}
            VITE_DRIVE_KANBAN_URL=${{ vars.VITE_DRIVE_KANBAN_URL }}
            VITE_DRIVE_REPORTS_URL=${{ vars.VITE_DRIVE_REPORTS_URL }}
            VITE_DRIVE_DOCUMENTS_URL=${{ vars.VITE_DRIVE_DOCUMENTS_URL }}
          cache-from: type=gha
          cache-to: type=gha,mode=max
```

### B) GitHub Secrets ve Variables Tanımları

Özel deponuzda **Settings → Secrets and variables → Actions** ekranından şu değerleri tanımlayın:

| Tür | Anahtar | Açıklama |
| --- | --- | --- |
| **Secret** | `VITE_SUPABASE_URL` | Supabase proje URL’si (`https://xxx.supabase.co`) |
| **Secret** | `VITE_SUPABASE_ANON_KEY` | Supabase public `anon` anahtarı (asla `service_role` değil) |
| **Secret** | `VITE_DRIVE_BRIDGE_URL` | Apps Script Web App URL’si (isteğe bağlı) |
| **Secret** | `VITE_DRIVE_BRIDGE_SECRET` | Apps Script `UPLOAD_SECRET` parolası (isteğe bağlı) |
| **Variable** | `ENGINE_REF` | Sabitlenecek motor sürümü (örn. `v1.0.0` veya `main`) |
| **Variable** | `VITE_PROJECT_CODE` | Supabase `projects.code` proje kodu (örn. `PRJ-2026`) |
| **Variable** | `VITE_PROJECT_NAME` | Proje tam adı |
| **Variable** | `VITE_PROJECT_LOCATION` | Şantiye konum etiketi |
| **Variable** | `VITE_APP_NAME` | Portal tam marka adı |
| **Variable** | `VITE_APP_SHORT_NAME` | Yan menü ve mobil kısa başlık |
| **Variable** | `VITE_APP_SUBTITLE` | Yan menü alt başlığı (varsayılan `YÖNETİM MERKEZİ`) |
| **Variable** | `VITE_APP_URL` | Canlı alan adınız (örn. `https://proje.example.com`) |
| **Variable** | `VITE_BASE_PATH` | Alt yol (kök alan adı için `/`) |
| **Variable** | `VITE_DRIVE_ROOT_URL` | Google Drive ana klasör URL’si (isteğe bağlı) |
| **Variable** | `VITE_DRIVE_ROOMS_URL` | `01_Mahal_Fotograflari` klasör URL’si (isteğe bağlı) |
| **Variable** | `VITE_DRIVE_KANBAN_URL` | `02_Kanban_Saha_Konulari` klasör URL’si (isteğe bağlı) |
| **Variable** | `VITE_DRIVE_REPORTS_URL` | `03_Saha_Raporlari` klasör URL’si (isteğe bağlı) |
| **Variable** | `VITE_DRIVE_DOCUMENTS_URL` | `04_Belgeler_ve_Revizyonlar` klasör URL’si (isteğe bağlı) |

### C) `docker-compose.vps.yml` ve Hostinger VPS / Traefik Çalıştırma

Özel deponuzda ve Hostinger VPS sunucunuzda kullanacağınız `docker-compose.vps.yml` dosyası:

```yaml
services:
  portal:
    image: ${CONTAINER_IMAGE:-ghcr.io/<kullanici>/<ozel-depo>:latest}
    pull_policy: always
    container_name: santiye-proje-portal
    restart: unless-stopped
    labels:
      - traefik.enable=true
      - traefik.http.routers.santiye-portal.entrypoints=websecure
      - traefik.http.routers.santiye-portal.rule=Host(`${APP_HOST:-proje.example.com}`)
      - traefik.http.routers.santiye-portal.tls=true
      - traefik.http.routers.santiye-portal.tls.certresolver=letsencrypt
      - traefik.http.services.santiye-portal.loadbalancer.server.port=80
```

Hostinger VPS sunucusunda `.env` dosyasına yalnızca iki satır yazın:

```dotenv
CONTAINER_IMAGE=ghcr.io/<kullanici>/<ozel-depo>:latest
APP_HOST=proje.example.com
```

Ardından özel GHCR kaydına giriş yapıp konteyneri ayağa kaldırın:

```bash
echo "$GHCR_READ_TOKEN" | docker login ghcr.io -u <kullanici> --password-stdin
docker compose -f docker-compose.vps.yml pull
docker compose -f docker-compose.vps.yml up -d
```

---

## 2. Veritabanı Migrasyonu: Mahal Teknik Özellikleri (`specs`)

Yeni Supabase kurulumlarında [`supabase/schema.sql`](../supabase/schema.sql) dosyası `public.room_handovers.specs jsonb` kolonunu doğrudan oluşturur.

Mevcut canlı bir kurulumunuz varsa veritabanınızı sıfır kesintiyle güncellemek için Supabase **SQL Editor** ekranında [`supabase/migrations/20261216_add_room_specs.sql`](../supabase/migrations/20261216_add_room_specs.sql) dosyasını çalıştırın:

```sql
alter table public.room_handovers
  add column if not exists specs jsonb;
```

- Bu migrasyon tamamen idempotenttir (`if not exists`); mevcut mahal kayıtlarını, kontrol listelerini, teslim imzalarını ve eksik (punch) verilerini etkilemez.
- Uygulama, migrasyon henüz çalıştırılmamış eski bir veritabanında bile güvenli geri dönüş (fallback) uygulayarak canlı yazma işlemlerinin kesintiye uğramasını engeller.

---

## 3. Kod Değiştirmeden Veri Yükleme (JSON Katalogları & Excel)

Open-Core modelinde hiçbir mahal listesini, teknik şartnameyi veya pafta dizinini kaynak koda yazmanıza gerek yoktur. Canlı Supabase oturumunuzda tüm proje verisi doğrudan arayüz üzerinden yönetilir ve örnek demo verisi canlı çalışma alanınıza sızmaz:

### A) Mahal Kataloğu JSON Dışa / İçe Aktarma (`specs` dâhil)

1. Portalda **Mahal QA/QC** görünümünü açın.
2. Üst araç çubuğundaki **Katalog JSON Dışa / İçe Aktar** aracını kullanarak:
   - Mevcut tüm mahalleri teknik özellikleriyle (`specs`) birlikte `.json` yedeği olarak dışa aktarabilirsiniz.
   - Hazırladığınız 50–300+ mahallik proje kataloğunu `.json` olarak tek seferde içe aktarabilirsiniz.
3. İçe aktarma önizleme şeridi kaç yeni mahal ekleneceğini ve kaç mevcut mahallin güncelleneceğini gösterir:
   - Mevcut mahallerin teknik özellikleri (`floorFinish`, `wallFinish`, `ceilingFinish`, `climateTarget`, `humidityTarget`, `beamClearHeight`, `mepSummary`, `fireClass`, `profile`) ve temel künye bilgileri kayıpsız güncellenir.
   - Sahada doldurulmuş kontrol listeleri (`checklist`), teslim imzaları (`handovers`) ve eksik listeleri (`punchList`) **korunur**.
4. Tekil mahallerde değişiklik gerektiğinde mahal kartı içindeki **Teknik Özellikleri Düzenle** düğmesiyle doğrudan arayüzden güncelleme yapabilirsiniz.

### B) Pafta Paketi JSON Dışa / İçe Aktarma (Revit / PDF Çizim Paketleri)

1. PDF veya görsel paftalarınızı Supabase Storage kovasına yükledikten sonra pafta tanımlarını (kod, başlık, kat, disiplin, revizyon geçmişi, mahal hotspotları) içeren `.json` paketini hazırlayın.
2. Portalda **Paftalar** görünümündeki **Paket JSON Dışa / İçe Aktar** aracını kullanın:
   - **JSON Dışa Aktar** mevcut tüm paftaları, revizyon geçmişini, mahal hotspotlarını ve saha iğnelerini (`pins`) yedekler.
   - **Paket İçe Aktar (JSON)** yeni paftaları ekler ve mevcut paftaların yeni revizyonlarını sahadaki iğneleri kaybetmeden birleştirir.
3. Canlı Supabase modunda anonim demo pafta yolları otomatik olarak reddedilir/filtrelenir.

### C) Ana İş Planı (Excel / CSV)

İlk proje kurulumu veya yeni revizyon başlangıcında `public/IS_PLANI_SABLONU_V1.xlsx` şablonunu doldurup **Ana İş Planı → Kurulum dosyası yükle** ekranından aktarabilirsiniz (ayrıntılar için [`docs/PROJE_KURULUMU.md`](PROJE_KURULUMU.md)).

---

## 4. Motor Sürümü Güncelleme ve Geri Dönüş

`Kaankrby/santiye-proje-yonetim` üzerinde yeni bir kararlı sürüm (örneğin `v1.2.0`) yayımlandığında:

1. Sürüm notlarında yeni bir SQL migrasyonu (`supabase/migrations/*.sql`) varsa önce Supabase SQL Editor’de uygulayın.
2. Özel dağıtım deponuzda `ENGINE_REF` değişkenini `v1.2.0` yapın (veya **Actions → Run workflow** ekranından `engine_ref` alanına `v1.2.0` yazın).
3. Özel GHCR imajının derlenmesi tamamlandığında Hostinger VPS üzerinde konteyneri güncelleyin:

```bash
docker compose -f docker-compose.vps.yml pull
docker compose -f docker-compose.vps.yml up -d
```

Önceki sürüme dönmek için `ENGINE_REF` değerini bir önceki etikete çekip iş akışını yeniden çalıştırmanız veya `.env` içindeki `CONTAINER_IMAGE` değerini önceki commit SHA etiketine yönlendirmeniz yeterlidir.
