# Saha raporu aktarımı

Saha raporları → Yeni saha raporu (veya üstte Yeni kayıt) sihirbazı açar.

1. Sihirbazdan boş CSV şablonunu indirin; Excel ile doldurun ve UTF-8 CSV olarak kaydedin. Alternatif olarak mevcut XLSX şablonundaki RAPORLAR sayfasını doldurun.
2. Dosyayı seçin. Proje adı, rapor kodları, dönemler ve bütün notlar önizlemede gösterilir. Hataları dosyada düzeltip tekrar seçin.
3. Düzenleyici olarak giriş yaptıktan sonra raporları kaydedin. Bağlantı olmayan yerel demoda kayıt yapılmaz.

Zorunlu kolonlar: `RaporKodu`, `DonemBaslangic`, `DonemBitis`.
Diğer kolonlar: `RaporTarihi`, `KayitTipi`, `GenelNot`, `IlerlemeNotu`, `EkipNotu`, `ISGKaliteNotu`, `KaynakBelge`.
Tarih biçimi `GG.AA.YYYY` veya `YYYY-AA-GG`. Dosya en fazla 5 MB, işlem en fazla 500 rapor, alan en fazla 10.000 karakter olabilir. Parasal alan yoktur.

Aktarım tek bir veritabanı INSERT işlemiyle yalnızca yeni rapor ekler. Aynı kod mevcutsa işlem bütünüyle reddedilir; eski raporun üzerine yazılmaz. Yeni revizyona farklı rapor kodu verin. Görevler, ilerleme yüzdeleri, belgeler, teyitler ve proje tarihleri değişmez. Rapor notları iş planındaki ilerlemeyi otomatik güncellemez.

Rapor geçmişi seçicisinden eski kayıtların bütün notlarını ve kaynak bilgisini okuyabilirsiniz. Mevcut Supabase düzenleyici politikası ve audit mekanizması korunur; bu güncelleme için veritabanı kurulumu/migrasyonu gerekmez.

## Yayın kontrolü

GitHub CI tip kontrolü, rapor regresyon testleri, lint ve derlemeyi çalıştırır. Main dalındaki uygulama değişiklikleri GHCR `latest` ve commit SHA etiketlerini üretir. GitHub Actions başarılı olmadan Hostinger güncellenmemelidir. Hostinger'da mevcut Compose projesinin imajını çekip konteyneri yeniden oluşturun; sadece restart yeni imajı yüklemez. Domain ve Supabase ayarları değiştirilmez. Önceki commit SHA etiketi, gerekirse uygulama imajını geri almak için kullanılabilir.
