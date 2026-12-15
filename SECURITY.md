# Güvenlik ve yayın ilkeleri

Bu proje genel kullanıma açık (self-hosted / MIT lisanslı) olacak şekilde geliştirilmiştir.

- Gerçek şantiye belgeleri, kişisel bilgiler, erişim anahtarları, OAuth sırları ve `.env` dosyaları depoya konulmaz.
- Örnek şablonlar ve başlangıç paketleri yalnızca anonim demo verisi içerir.
- Supabase `service_role` anahtarı hiçbir zaman tarayıcıya, Docker build argümanına veya GitHub deposuna konulmaz.
- Tarayıcı yalnızca RLS ile sınırlandırılmış public `anon` anahtarını kullanır.
- Canlı Supabase modunda tüm veri okuma ve yazma işlemleri Google OAuth girişine ve `allowed_editors` e-posta izin listesine bağlıdır; yalnızca Supabase ortam değişkenleri olmadan başlatılan yerel demo modunda anonim önizleme açılır.
- Google Drive fotoğraf/rapor köprüsü (`deploy/google-drive-photo-bridge.gs`) yalnızca dosya ekler (`append-only`); silme veya üzerine yazma komutu içermez ve `UPLOAD_SECRET` parolasıyla korunur.
- Güvenlik açığı bildirmek için GitHub deposunun özel güvenlik bildirim kanalını veya bakım ekibini kullanın; açığı herkese açık issue olarak paylaşmayın.
