# Sora Rush • Kaze Grand Prix

[Main di www.osakatora.cv/sora-rush/](https://www.osakatora.cv/sora-rush/). Buka di browser dengan WebGL 2, lalu gunakan orientasi mendatar di ponsel. Ketuk salah satu tombol agar browser mengizinkan audio.

## Sirkuit

Pakai tanda panah di samping nama sirkuit pada menu atau A dan D. Setiap balapan terdiri dari enam pembalap dan tiga lap, dengan lintasan selebar 16 m. Waktu terbaik tersimpan di browser untuk masing-masing sirkuit.

| Sirkuit | Jarak per lap | Jarak lomba | Karakter |
| --- | ---: | ---: | --- |
| Sakura Skyway | 1,6 km | 4,8 km | Lintasan siang, bunga sakura, empat barisan hadiah |
| Senja Heights | 2,4 km | 7,2 km | Tikungan beruntun, tanjakan, danau panjang, tujuh barisan hadiah |

## Pilih pembalap

Geser gambar pembalap di menu atau sentuh panah di samping namanya. Di desktop, gunakan Q dan E. Keenam pilihan memakai aturan balap yang sama. Rey memakai bulan sabit, Aoi sirip biru, Ren telinga kucing, Taiyo caping, Haru tanduk dan Yume telinga kelinci. Pilihan terakhir tersimpan di browser.

## Kontrol HP

- Gas otomatis. Tahan panah dengan jempol kiri. Geser melintasi kedua panah untuk pindah arah tanpa mengangkat jempol.
- Sambil belok, tahan **DRIFT** dengan jempol kanan. Lepas saat tombol berubah kuning untuk mendapat turbo.
- Ketuk **ITEM** saat ikon hadiah menyala. Jika jempol sedang menahan **DRIFT**, geser ke tengah **ITEM** untuk memakai hadiah. Drift tetap ditahan selama jempol belum diangkat. Tombol rem juga bisa dijangkau dengan menggeser dari drift.
- Ketuk label kualitas di kanan atas untuk memilih tombol Ringkas, Sedang, atau Besar. Ketuk × untuk kembali. Pilihan tersimpan di browser.
- Jika layar diputar ke posisi tegak, balapan dijeda. Kembalikan ke posisi mendatar dan ketuk **LANJUT**.

## Rintangan

Sakura Skyway punya enam kelompok rintangan per lap. Senja Heights punya delapan. Posisi berubah pada lap kedua dan ketiga. Daruma dan drum taiko bergerak menyamping. Palang menutup sebagian lintasan. Petunjuk merah memperkirakan arah menghindar dari posisi dan kecepatan saat ini. Benturan mengurangi kecepatan dan membatalkan turbo serta drift. Perisai menahan benturan. Lawan juga harus menghindar.

## Cara bermain

Gas berjalan otomatis. Gunakan A/D atau panah kiri/kanan untuk belok dan S atau panah bawah untuk rem. Gas normal mencapai 213 km/jam. Ikuti pembalap di depan dari jarak dekat untuk mendapat tambahan hingga 12 km/jam.

Tahan Space sambil belok minimal 0,45 detik. Saat indikator penuh, lepaskan Space untuk turbo hingga 264 km/jam. Drift searah tikungan memberi dorongan lebih lama. Menempel di pagar mengurangi kecepatan. Arahkan pembalap ke bantalan bergambar panah untuk turbo tambahan.

Ambil hadiah lalu tekan F. Turbo bertahan 2,3 detik. Perisai melindungi hingga 6 detik. Pusaran memperlambat lawan yang berjarak hingga 100 m di lintasan. Gunakan P atau Esc untuk jeda, Enter untuk mulai atau lanjut, dan M untuk suara. Tombol sentuh mendukung belok dan drift bersamaan. Ketuk hadiah untuk menggunakannya.

## Kualitas gambar

Ketuk label kualitas di kanan atas. Setiap pilihan menampilkan resolusi render untuk ukuran jendela saat itu. HD memakai penghalusan tepi WebGL bila didukung perangkat. ULTRA menambah resolusi dan jarak gambar. Pilih HEMAT bila gerakan terasa berat. Mode ini menurunkan resolusi, jangkauan pandang, kerumitan model, dan jumlah partikel. Pengaturan kualitas tersimpan di browser.

| Ukuran layar dalam piksel CSS | HEMAT | HD | ULTRA |
| --- | ---: | ---: | ---: |
| Simulasi sentuh 844×390 pada DPR 1 | 844×390 | 1558×720 | 2337×1080 |
| Simulasi sentuh 844×390 pada DPR 3 | 844×390 | 1558×720 | 2532×1170 |
| Desktop 1280×720 pada DPR 1 | 960×540 | 1920×1080 | 2560×1440 |

Resolusi panel tetap mengikuti perangkat. Agar grafis tajam pada layar pendek, mode HD menargetkan tinggi gambar minimal 720 piksel dan ULTRA 1080 piksel pada ponsel mendatar. Keduanya bisa melampaui rasio render 1,5 yang digunakan versi awal. Resolusi akhir dibatasi jumlah piksel total dan kemampuan WebGL perangkat. Tekstur kayu dibuat pada 2048×2048. Bunga, bayangan kepakan, perisai, serta gelombang air dibuat oleh program.

## Pengembangan

Gunakan Node.js 24 dan npm. Jalankan di direktori game-3d.

```sh
npm ci
npm run dev -- --port 5321
```

Buka http://localhost:5321/. Untuk produksi jalankan `npm run build` lalu sajikan direktori dist melalui HTTP atau HTTPS. Semua model, font, dan audio tersedia lokal atau dibuat oleh program. Bermain tidak memerlukan kunci API.

- `race.ts` menghitung fisika 60 langkah per detik, kontak, strategi lawan, item, dan waktu finis.
- `courses.ts` dan `track.json` menyimpan lintasan tertutup. Model dari ZIP tersedia di public/models. Folder reference menyimpan prototipe asli.
- `characters.ts` merakit kerangka animasi, menggerakkan bulu, kepala, kaki, dan syal. `world.ts` mengelola kamera, warna, adegan, dan instancing. `sky.ts`, `trackArt.ts`, dan `effects.ts` menggambar panorama, tekstur, umbul-umbul koi, partikel, dan efek balap.
- `controls.ts` mengelola sentuhan, geser, dan pembatalan input. `selector.css` mengatur pemilih pembalap, kualitas dan ukuran tombol. `garden.ts` menggambar bunga dan bayangan. `hazards.ts` dan `hazardArt.ts` menangani tata letak, kontak, petunjuk, dan model rintangan.
- `audio.ts` membangkitkan musik dan efek Web Audio. Tema menyesuaikan lap. Suara kepakan mengikuti fase sayap dan gema berubah di terowongan.
- `main.ts`, `index.html`, dan `style.css` menangani masukan dan antarmuka. Lisensi Three.js dan font tersedia di public/credits.txt.

## Pengujian

Gunakan Chrome atau Chromium dengan WebGL dan koneksi CDP lokal. Sesuaikan nomor port. Saat server pengembangan aktif, jalankan perintah berikut di terminal lain.

```sh
CDP=http://127.0.0.1:9222 npm test
CDP=http://127.0.0.1:9222 node check-layout.mjs
CDP=http://127.0.0.1:9222 node live-test.mjs
CDP=http://127.0.0.1:9222 node phone-test.mjs
```

`test.mjs` menjalankan simulasi dipercepat pada 1280×720 serta emulasi layar sentuh 844×390. Skenario mencakup dua sirkuit, tiga lap, 12 checkpoint per lomba, pergantian pembalap, geser arah sambil drift, tiga tombol bersamaan, pemakaian item dengan dua jempol, turbo, rem, hadiah, simulasi tab tersembunyi, jeda, finis, ulang dan pergantian kualitas. Lihat shots untuk tangkapan layar. `check-layout.mjs` memeriksa ketiga ukuran tombol pada tujuh ukuran layar. `live-test.mjs` membuka alamat produksi, memeriksa sinyal audio dengan AnalyserNode, menguji mute dan resume, mengukur frame browser di dua mode selama sekitar empat detik per mode, dan memeriksa kedua sirkuit. `phone-test.mjs` memeriksa resolusi tinggi, keenam pembalap, rotasi layar, dan penyimpanan pilihan pada emulasi HP DPR 3. Gunakan variabel URL_GAME untuk mengganti alamat pengujian kedua skrip produksi.

## Batas pengujian

Hasil di VM bergantung pada beban dan dukungan grafis. Uji resolusi layar sentuh tidak mengukur FPS, speaker, temperatur atau penggunaan baterai pada HP fisik. Animasi memakai model bergaya toon dan gerakan prosedural. Badan pembalap saling mendorong, tetapi ujung sayap bisa bersinggungan. Bayangan kontak dan percikan bersifat ilustratif. Multiplayer mabar tersedia lewat room kode; rekor belum tersinkron lintas perangkat. Build Vite memperingatkan ukuran bundel Three.js di atas 500 kB sebelum kompresi.

## Deploy

Lihat bagian Deploy di bawah.

## Hasil uji versi 3

Kedua sirkuit selesai tiga lap dalam simulasi dipercepat pada 844×390 dan 1280×720. Ketiga ukuran tombol lolos uji tata letak pada 568×320, 640×360, 667×375, 740×330, 844×390, 915×412 dan 1024×768.

Pada alamat publik, Chromium di VM dengan viewport 1280×720 mencatat rata-rata 15,4 FPS dalam mode HD dan 29,6 FPS dalam HEMAT pada dua bagian lintasan Senja yang berbeda. Angka ini belum mencapai target 60 FPS desktop. Pengujian Android fisik untuk target 30 FPS masih diperlukan. Sinyal audio terukur di kedua lintasan. Suara bisa dimatikan dan dinyalakan kembali. Tidak ada kesalahan konsol dalam pengujian ini.

Pada emulasi sentuh 844×390 dengan rasio piksel 3, ULTRA menghasilkan buffer WebGL 2532×1170. Enam karakter tampil, jeda saat rotasi berhasil, dan halaman yang dimuat ulang mempertahankan tokoh, mode gambar, serta ukuran kontrol.

## Mabar

Di menu utama isi nama, tekan BUAT ROOM, bagikan kode 5 huruf atau link
`?room=KODE` ke teman. Teman menekan GABUNG lalu SIAP, host menekan
MULAI BARENG. Maksimal 6 pemain, slot kosong diisi AI. Ada skin karakter,
18 kendaraan, emot cepat, item roket/magnet/perisai, dan tombol REMATCH
setelah finis.

## Kolaborasi

Repo ini publik: siapa pun bisa clone dan fork. Untuk ikut mengembangkan:

```sh
git clone https://github.com/reyosakatora/sora-rush.git
cd sora-rush
npm ci
npm run dev
```

Buat branch sendiri, commit perubahan, lalu buka Pull Request. Collaborator
yang diundang pemilik repo bisa push branch langsung. Jangan commit token,
password, file `.env`, `node_modules/`, atau hasil build `dist/`.

## Deploy

Versi live berjalan di Cloudflare Worker `sora-rush-kaze` dengan Durable
Object `SoraRooms` untuk room mabar:

- https://www.osakatora.cv/sora-rush/
- https://osakatora.cv/sora-rush/

Build game lalu rakit Worker:

```sh
npm ci
npm run build
node cloudflare/build.mjs
node cloudflare/test.mjs
```

Hasilnya `cloudflare/worker-built.js`. Deploy file itu sebagai Worker dengan
binding Durable Object `ROOMS` ke class `SoraRooms` (SQLite) dan route
`sora-rush*` pada domain tujuan, memakai akun Cloudflare pemilik. Kredensial
Cloudflare tidak disimpan di repo ini.
