# Yeni projeyi başlatma

Bu repo tek bir proje yönetim motorudur. Yeni proje için ayrı bir site kodlamak yerine aynı uygulama, kendi `.env` yapılandırmanız ve standart iş planı paketinizle başlatılır.

## Excel ile ilk kurulum

1. `public/IS_PLANI_SABLONU_V1.xlsx` dosyasını indirin veya uygulamadaki `Şablon indir` bağlantısını kullanın.
2. `PROJE` sayfasında tek satırı doldurun (`ProjeKodu` alanını `.env` içindeki `VITE_PROJECT_CODE` ile eşleştirin).
3. `PLAN` sayfasında her iş kalemini ayrı satır olarak yazın.
4. İsteğe bağlı olarak belge, teyit ve rapor sekmelerini doldurun.
5. Uygulamada `Ana İş Planı` ekranından `Kurulum dosyası yükle` seçeneğini açın.
6. Doğrulama raporunu kontrol edip içe aktarmayı onaylayın.

İçe aktarma sonrasında uygulama fazları, görevleri ve Gantt görünümünü oluşturur. Sabit plan ile güncel tahmin ayrı gösterilir; `GecikmeGun`, ilerleme ve durum alanları güncel tahmini etkiler.

## Canlı kullanım kuralı

Excel yüklemek günlük takip için gerekli değildir. Excel; yeni proje, ilk kurulum veya yeni revizyon başlangıcı içindir. Canlı takip ekranında görev ilerlemesi, durum, not, faz görünümü ve Gantt kullanılabilir.

## GitHub’dan yerel kurulum

```bash
git clone https://github.com/Kaankrby/santiye-proje-yonetim.git
cd santiye-proje-yonetim
cp .env.example .env
npm install
npm run dev
```

Uygulama `.env` boş bırakıldığında ilk açılışta anonim örnek veriyi gösterir. Canlı projede veriler Supabase Postgres üzerinde tutulur; yazma yetkisi Google OAuth ve `allowed_editors` izin listesiyle sınırlandırılır ve tüm değişiklikler audit geçmişine yazılır. Gerçek proje belgelerini ve gizli erişim bilgilerini hiçbir zaman GitHub deposuna koymayın.
