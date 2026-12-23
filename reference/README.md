# Sora Rush

Buka Sora-Rush.html di browser. Semua grafis dan bunyi prototipe tertanam. Di HP gunakan posisi mendatar dan tombol layar. Gas otomatis. A/D atau ← → untuk belok, S atau ↓ untuk rem di keyboard. Tahan spasi saat belok lalu lepas untuk turbo. Ambil hadiah dan tekan F untuk memakainya. P untuk jeda. Di HP gunakan DRIFT dan ITEM.

## Isi paket

- Sora-Rush.html adalah prototipe Canvas 2.5D dengan lima lawan dan tiga lap. Balapan memakai posisi sepanjang jalan dan pergeseran lateral. Peta bersifat ilustratif. Rival memakai variasi warna, hadiah memberi turbo dan air hanya mengubah tampilan. Fisika tabrakan antarpemain belum tersedia.
- head, art.js dan race.js adalah sumber HTML. Jalankan sh build dari folder ini untuk merakit ulang setelah diedit.
- models berisi enam model awal low-poly berwarna dengan material glTF. Impor GLB lewat Blender atau Three.js. Satuan meter, Y atas. Sayap memakai pivot terpisah. Belum ada skeleton atau klip animasi. Bridge8m berukuran 12 × 8 m. Semua model dibuat untuk paket ini.
- track.json menyediakan rancangan spline tertutup 32 titik untuk versi 3D. Angka jarak event dihitung dari garis start per lap. Lintasan HTML memakai proyeksi sendiri.
- generate.py membangun ulang models dan track.json dengan Python 3 tanpa dependensi. Simpan salinan perubahan manual sebelum menjalankannya.
- PROMPT-ASTRA-6.3.md berisi brief pengembangan versi 3D. Gunakan bersama folder ini dan video kamu. Fitur yang ditargetkan di brief belum semuanya ada di prototipe.

Referensi visual dari bagian atas video kiriman pengguna, https://www.threads.com/@vib3coded/post/Dg09rbqjRKq . Paket ini berisi implementasi orisinal, tanpa kode atau aset yang diekstrak dari video.
