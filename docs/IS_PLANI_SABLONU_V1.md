# İş Planı Şablonu v1

Bu sözleşme, tek proje yönetim motorunun farklı projeler için aynı site yapısını oluşturmasını sağlar. İnsan tarafından düzenlenebilir giriş biçimi Excel çalışma kitabıdır; ilk içe aktarma katmanı aynı kolonları CSV ve JSON’dan da kabul edebilir.

CSV tek tablo biçimidir: `PROJE` alanları her satırda tekrar edilir ve `PLAN` alanları aynı satırda taşınır. Çok bölümlü belge/teyit/rapor verisi için Excel veya JSON kullanılması önerilir.

## İçe aktarma akışı

`Dosya yükle → format kontrolü → satır önizlemesi → doğrulama raporu → proje revizyonu oluştur`

Kritik kolon hataları varsa proje revizyonu oluşturulmaz. Eksik fakat belirsizlik olarak kabul edilebilecek alanlar oluşturulur ve `TEYİT BEKLİYOR` durumuna alınır. Tüm tarih alanlarında ISO biçimi (`YYYY-MM-DD`) ile birlikte Türkçe tarih biçimi (`GG.AA.YYYY`) ve Excel tarih hücreleri de kabul edilir.

## 1. PROJE sayfası

Tek satır bulunur.

| Alan              | Zorunlu | Açıklama                                  |
| ----------------- | ------: | ----------------------------------------- |
| `ProjeKodu`       |    Evet | Değişmez proje kimliği; ör. `PROJE-001`   |
| `ProjeAdi`        |    Evet | Kullanıcıya gösterilecek proje adı        |
| `Lokasyon`        |   Hayır | İlçe/şantiye bilgisi                      |
| `Musteri`         |   Hayır | İşveren veya müşteri                      |
| `ProjeYoneticisi` |   Hayır | İlk sorumlu kişi                          |
| `BaslangicTarihi` |   Hayır | ISO biçimi: `YYYY-MM-DD`                  |
| `HedefTarihi`     |   Hayır | ISO biçimi: `YYYY-MM-DD`                  |
| `Sablon`          |   Hayır | Varsayılan: `construction-v1`             |

## 2. PLAN sayfası

Her satır bir faza bağlı tek iş kalemidir. `GorevKodu`, revizyonlar arasında eşleştirme için değişmez kimliktir.

| Alan              | Zorunlu | Açıklama                                 |
| ----------------- | ------: | ---------------------------------------- |
| `Faz`             |    Evet | Gantt grubu ve ana çalışma alanı         |
| `FazSira`         |   Hayır | Faz sırası; boşsa ilk görülme sırası     |
| `GorevKodu`       |    Evet | Benzersiz görev kimliği                  |
| `IsKalemi`        |    Evet | Görev adı                                |
| `Aciklama`        |   Hayır | Kapsam veya uygulama notu                |
| `Sorumlu`         |   Hayır | Kişi veya ekip                           |
| `Taseron`         |   Hayır | Firma/taşeron                            |
| `Baslangic`       |   Hayır | ISO biçimi: `YYYY-MM-DD`                 |
| `Bitis`           |   Hayır | ISO biçimi: `YYYY-MM-DD`                 |
| `GercekBaslangic` |   Hayır | Gerçek başlangıç tarihi                  |
| `GercekBitis`     |   Hayır | Gerçek tamamlanma tarihi                 |
| `Ilerleme`        |   Hayır | `0–100` arası tam sayı                   |
| `Durum`           |    Evet | Aşağıdaki kontrollü değerlerden biri     |
| `Oncelik`         |   Hayır | `Düşük`, `Normal`, `Yüksek`, `Kritik`    |
| `GecikmeGun`      |   Hayır | Güncel tahmin için manuel kayma, `0–365` |
| `Bagimliliklar`   |   Hayır | Virgülle ayrılmış `GorevKodu` değerleri  |
| `KaynakBelge`     |   Hayır | Belge kodu veya dosya adı                |
| `Revizyon`        |   Hayır | İlgili çizim/belge revizyonu             |
| `Not`             |   Hayır | Açıklama veya teyit notu                 |

### Kontrollü durum değerleri

- `Planlandı`
- `Devam Ediyor`
- `Bekliyor`
- `Teyit Bekliyor`
- `Tamamlandı`
- `Hariç`

Yazım farklılıkları içe aktarma önizlemesinde hata olarak gösterilir; sessizce başka duruma çevrilmez.

## 3. BELGELER sayfası

| Alan             | Zorunlu | Açıklama                                   |
| ---------------- | ------: | ------------------------------------------ |
| `BelgeKodu`      |    Evet | Benzersiz belge kimliği                    |
| `BelgeAdi`       |    Evet | Dosya veya paket adı                       |
| `Disiplin`       |   Hayır | Mimari, mekanik, elektrik vb.              |
| `Revizyon`       |   Hayır | Revizyon kodu                              |
| `BelgeTarihi`    |   Hayır | ISO biçimi                                 |
| `Durum`          |   Hayır | Güncel, arşiv, incelenecek, teyit bekliyor |
| `IlgiliGorevler` |   Hayır | Virgülle ayrılmış görev kodları            |
| `DosyaAdi`       |   Hayır | R2 yükü veya bağlı dosya adı               |
| `Not`            |   Hayır | Kaynak ve kullanım notu                    |

## 4. TEYITLER sayfası

| Alan             | Zorunlu | Açıklama                               |
| ---------------- | ------: | -------------------------------------- |
| `TeyitKodu`      |    Evet | Benzersiz teyit kimliği                |
| `Konu`           |    Evet | Karar veya belirsizlik başlığı         |
| `Disiplin`       |   Hayır | İlgili disiplinler                     |
| `Sorumlu`        |   Hayır | Kapanış sorumlusu                      |
| `SonTarih`       |   Hayır | ISO biçimi                             |
| `Durum`          |    Evet | Açık, teyit bekliyor, kapatıldı, hariç |
| `Kaynak`         |   Hayır | Pafta, rapor veya belge referansı      |
| `Karar`          |   Hayır | Yazılı karar/kapanış metni             |
| `KapanisBelgesi` |   Hayır | Kapanış kanıtı                         |

## 5. RAPORLAR sayfası

Bu sayfa ilk sürümde tarihsel veya yeni dönem kaydının özetini taşır. Ayrıntılı fotoğraf ve dosya içerikleri belge alanına bağlanır.

| Alan             | Zorunlu | Açıklama                    |
| ---------------- | ------: | --------------------------- |
| `RaporKodu`      |    Evet | Benzersiz rapor kimliği     |
| `DonemBaslangic` |    Evet | ISO biçimi                  |
| `DonemBitis`     |    Evet | ISO biçimi                  |
| `RaporTarihi`    |   Hayır | Yayın/oluşturma tarihi      |
| `KayitTipi`      |   Hayır | Günlük, haftalık, kümülatif |
| `GenelNot`       |   Hayır | Dönem özeti                 |
| `IlerlemeNotu`   |   Hayır | İmalat ilerleme açıklaması  |
| `EkipNotu`       |   Hayır | Personel/ekip açıklaması    |
| `ISGKaliteNotu`  |   Hayır | İSG ve kalite durumu        |
| `KaynakBelge`    |   Hayır | DOCX/PDF kaynak referansı   |

## Revizyon kuralları

1. Aynı `ProjeKodu` ve `GorevKodu` korunursa satır yeni revizyonda güncellenir; eski değer audit geçmişinde kalır.
2. Yeni görev kodu yeni görev olarak eklenir.
3. Önceki dosyada olup yeni dosyada bulunmayan görev sessizce silinmez; arşivlenir ve teyit gerektirir.
4. Pafta, ölçü, kot, bağlantı veya kapsam çelişkileri yazılı kapanış olmadan kesinleştirilmez.
5. Tarih, miktar, ilerleme veya sorumlu bilgisi yoksa değer uydurulmaz; boş veya `Teyit Bekliyor` olarak gösterilir.
