# Medilaund First Aid Kit Content Checklist

Borang pemeriksaan first aid kit dengan 25 item, mengikut subsidiari, cawangan dan lokasi.

- `/` ialah borang pemeriksa. Tiada akaun diperlukan, hanya PIN pemeriksaan.
- `/admin` ialah halaman admin SHE: semua rekod, pembetulan, Excel, PDF dan poster QR.

## Pasang di Netlify

1. **Cipta pangkalan data.** Di neon.com, cipta projek Postgres (region AWS US East, Ohio, iaitu berhampiran server Netlify). Tekan Connect dan salin connection string yang bermula dengan `postgresql://`.
2. **Import kod.** Di netlify.com, pilih Add new project > Import an existing project > GitHub, kemudian pilih repository ini. Biarkan tetapan build seperti yang dibaca daripada `netlify.toml`.
3. **Tambah tetapan.** Di Project configuration > Environment variables, isi:

   | Nama | Nilai |
   |---|---|
   | `DATABASE_URL` | Connection string dari Neon |
   | `ADMIN_PASSWORD` | Kata laluan admin, sekurang-kurangnya 12 aksara |
   | `INSPECTION_PIN` | PIN untuk pemeriksa, sekurang-kurangnya 4 aksara |
   | `GMAIL_USER` | Alamat Gmail yang menghantar email |
   | `GMAIL_APP_PASSWORD` | App password 16 aksara dari myaccount.google.com/apppasswords (perlu 2-Step Verification) |
   | `NOTIFY_TO` | Penerima email, dipisahkan dengan koma |

4. **Deploy.** Tetapan yang ditukar hanya digunakan selepas Deploys > Trigger deploy. Jadual pangkalan data dicipta sendiri pada penggunaan pertama.
5. **Semak.** Hantar satu pemeriksaan, pastikan email sampai, kemudian log masuk di `/admin`, muat turun poster QR dan padam rekod ujian.

Jangan simpan kata laluan dalam repository ini.

## Kod

- `public/`: halaman, dipindahkan dari versi Artifact. `public/vendor/` ialah jsPDF 2.5.1, jspdf-autotable 3.8.2, ExcelJS 4.4.0 dan qrcode-generator 1.4.4.
- `netlify/functions/`: pintu masuk Netlify kepada `api/`.
- `api/`: `kit` (tarikh luput, awam), `submit` (hantar borang, awam dengan PIN), `admin` (perlu log masuk).
- `lib/`: semakan data, pangkalan data, sesi dan email.

Subsidiari, cawangan dan lokasi berada dalam `public/places.js` sahaja. Jika item berubah, ubah dalam `public/app.js` dan `lib/config.js`; ujian akan gagal jika kedua-duanya tidak sama. Jangan ubah id sedia ada kerana rekod lama menggunakannya.

## Ujian setempat

Salin `.env.example` ke `.env`, kemudian `npm install` dan `npm run dev`. Untuk ujian automatik, guna pangkalan data kosong kerana kandungannya dipadam:

    TEST_DATABASE_URL=postgres://... npm test
