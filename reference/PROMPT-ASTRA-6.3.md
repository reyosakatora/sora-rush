# Sora Rush • Kaze Grand Prix

Lampirkan ZIP yang sudah diekstrak dan video threads-video-1.mp4 jika tersedia. Salin instruksi berikut ke Astra 6.3.

Bangun game balap arcade 3D orisinal Sora Rush untuk Android landscape dan desktop memakai Three.js, TypeScript, Vite dan GLTFLoader. Kerjakan langsung sampai build berhasil dan gameplay bisa diuji. Gunakan bagian atas video sebagai referensi gerak kamera, nuansa warna dan tempo. Abaikan tampilan pembanding, label model dan biaya. Gunakan identitas Sora Rush dan aset dalam models/. Pertahankan HTML lama sebagai contoh perilaku. Buat proyek baru di folder game-3d.

## Dunia dan lintasan

Baca track.json. Bangun CatmullRomCurve3 tertutup melalui points, dengan sumbu Y ke atas. Sesuaikan skala spline agar panjangnya 1.600 m. Gunakan getPointAt dengan jarak ternormalisasi dan getTangentAt untuk arah. Hitung lateral dari tangent × up dan koreksi kemiringan di sambungan lap. Titik awal di origin, arah awal +X. Model menghadap -Z lokal. Putar mengikuti tangent. Buat dek kontinu 12 m dengan BufferGeometry mengikuti kedua tepi spline tiap 2 m. Gunakan tiang dan lampion Bridge8m sebagai instans, hindari dek tumpang tindih. Pasang Torii di 12 m, garis kotak-kotak di 0 m dan papan SORA RUSH. Tambahkan pagar, penanda belok, sakura, pagoda, puncak salju, pulau melayang, awan berlapis dan matahari merah. Gunakan shading toon hangat, bayangan kontak dan siluet tegas.

Letakkan barisan Gift di lima lajur dan Boost di tengah sesuai jarak JSON. Pada 410 m, naikkan ramp ke pelangi, lompat balistik sekitar 1,7 detik dengan kecepatan vertikal awal 8,34 m/s dan gravitasi 9,81 m/s². Atur titik mendarat sesuai kecepatan aktual. Lintasan air 520–930 m punya riak, teratai dan percikan. Terowongan 1200–1400 m punya cincin merah dan kipas besar di sisi pintu masuk. Pertahankan pandangan jelas.

## Balapan

Buat enam pembalap termasuk Rey. Gunakan ReyCrane sebagai model awal. Duplikasi material jaket agar tiap rival punya warna sendiri. Animasikan Wing_L dan Wing_R berlawanan di sumbu Z, gerakkan tubuh seperlunya dan tekuk kaki saat terbang. Buat AI memilih lajur, menghindar dan mengambil item. Gunakan simulasi fixed step 60 Hz, deteksi lintasan yang dilalui per langkah untuk item dan checkpoint, urutkan berdasarkan jarak total. Hitung tiga lap penuh. Tampilkan hitung mundur, waktu, peringkat, hasil, rekor lokal, jeda dan ulang. Cegah pemotongan lintasan, pengambilan item ganda dan input tersangkut setelah berpindah tab.

Gas otomatis 213 km/jam. A/D atau panah untuk belok, S untuk rem, Space sambil belok untuk drift, lepas setelah 0,45 detik untuk turbo, F untuk item, P untuk jeda. Turbo maksimum 264 km/jam. Sediakan kontrol sentuh multitouch termasuk rem. Tambahkan perisai dan pusaran angin sebagai variasi item. Kamera kejar awal 6 m di belakang dan 2,7 m di atas, pandang ke depan 9 m, FOV 62–74 derajat mengikuti kecepatan. Redam gerak kamera di tikungan dan jangan sampai kamera masuk dek. HUD komik merah, krem, biru tua. Posisi di kiri, minimap dari spline di kanan, kecepatan dan drift di kiri bawah, item di kanan bawah. Sisakan ruang untuk kontrol sentuh. Buat efek audio orisinal dengan Web Audio setelah interaksi pertama.

## Verifikasi

Pakai aset lokal, instancing, LOD dan batas DPR 1,5 di mobile. Targetkan 60 fps desktop dan 30 fps HP. Laporkan angka hanya jika terukur. Uji start, drift, turbo, rem, item, tab tersembunyi, tiga lap, finis dan restart di desktop dan viewport 844×390. Periksa konsol dan screenshot start, air, terowongan. Sertakan source, build dist, README perintah instalasi dan daftar keterbatasan. Jika fitur belum selesai, jelaskan statusnya secara jujur.
