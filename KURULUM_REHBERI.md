# Ücretsiz Online Yayına Alma Rehberi (Supabase + Vercel)

Proje tamamen ücretsiz bulut katmanlarında (harici FFmpeg sunucusu veya Cloudflare R2 kredi kartı şartı olmadan) çalışacak şekilde hazırlandı. Herkes siteye girip üye olabilir, kanal açabilir, video/Shorts yükleyebilir, Topluluk (Community) anket/gönderi paylaşabilir ve tarayıcıdan kamera/ekran paylaşımıyla Canlı Yayın (Live) açabilir.

---

## Adım 1: Ücretsiz Supabase Projesi Açma (2 Dakika)

1. [https://supabase.com/dashboard](https://supabase.com/dashboard) adresine girip ücretsiz hesap açın ve **New Project** butonuna tıklayın.
2. Projeniz açıldıktan sonra sol menüden **SQL Editor** sayfasına girin ve **New query** deyin.
3. Bu klasördeki `supabase/ALL_IN_ONE_SETUP.sql` dosyasının tüm içeriğini kopyalayıp SQL Editor ekranına yapıştırın ve **Run** butonuna basın.
   - Bu işlem 22 veritabanı tablosunu/fonksiyonunu, `avatars`, `banners`, `videos`, `thumbnails` depolama alanlarını (Storage), Topluluk ve Canlı Yayın sistemini kurar ve **tüm özellik bayraklarını (feature flags) herkes için otomatik aktif eder**.
4. Sol menüden **Project Settings > API Keys** (veya Data API) bölümüne girip şu iki değeri kopyalayın:
   - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
   - **Publishable key / anon public key** (`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)

---

## Adım 2: Bilgisayarında Test Etmek İstersen (İsteğe Bağlı)

1. Proje klasöründeki `.env.example` dosyasını `.env.local` adıyla kopyalayın ve içine sadece şu iki satırı doldurun:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://PROJE_KODUNUZ.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_ANAHTARINIZ
   ```
2. Çalıştırın:
   ```bash
   npm run dev
   ```
   Tarayıcıda `http://localhost:3000` adresini açın.

---

## Adım 3: Vercel ile Ücretsiz İnternete Açma (3 Dakika)

1. Bu proje klasörünü kendi GitHub hesabınızda yeni bir repoya yükleyin (`git init`, `git add .`, `git commit -m "initial"`, `git push`).
2. [https://vercel.com/new](https://vercel.com/new) adresine girip GitHub reponuzu seçin.
3. **Environment Variables** kısmına şu iki değişkeni ekleyin:
   - `NEXT_PUBLIC_SUPABASE_URL` = Supabase Project URL değeriniz
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = Supabase Publishable / Anon Key değeriniz
4. **Deploy** butonuna tıklayın. Yaklaşık 1 dakika içinde siteniz `https://siteniz.vercel.app` adresinde yayına girecektir!

---

## Adım 4: Supabase Giriş Yönlendirmesi ve Admin Yetkisi

1. Vercel adresiniz belli olduktan sonra Supabase panelinde **Authentication > URL Configuration** bölümüne gidin:
   - **Site URL:** `https://siteniz.vercel.app`
   - **Redirect URLs:** `https://siteniz.vercel.app/auth/callback` adresini ekleyip kaydedin.
2. Sitenize girip ilk hesabınızı oluşturun. Ardından kendinizi **Admin** yapmak için Supabase **SQL Editor** içinde bir kez şu komutu çalıştırın:
   ```sql
   update public.profiles set role = 'admin' where username = 'KULLANICI_ADINIZ';
   ```
   Admin olduğunuzda sitedeyken `Ctrl+Shift+S` ile canlı özellik panelini açabilir ve `/admin` moderasyon paneline erişebilirsiniz.
