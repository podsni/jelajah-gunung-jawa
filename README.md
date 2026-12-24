# jelajah-gunung-jawa
Tur 3D interaktif Gunung Semeru, Bromo, dan Raung dengan Three.js untuk browser desktop dan HP.

## Menjalankan tur

Gunakan Node.js 24 dan browser dengan WebGL 2. Jalankan `npm ci`, lalu `npm run dev`.
Untuk memeriksa proyek: `npm run lint`, `npm test`, dan `npm run build` (termasuk pemeriksaan tipe).

Pilih gunung, seret untuk memutar, dan gulir atau cubit untuk memperbesar. Tombol panah melingkar mengatur ulang kamera. Suara angin hanya aktif saat dipilih.

## Relief dan atribusi

Data elevasi: [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), format Terrarium z13. Global GMTED2010 and SRTM terrain data courtesy of the U.S. Geological Survey. [Atribusi penyedia](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

Setiap berkas di `public/maps` memuat 513 × 513 nilai elevasi meter (uint16 little-endian), dari barat ke timur, mulai baris utara. Ubin digabung dan disampel ulang dengan interpolasi kubik.

| Gunung | Pusat (lintang, bujur) | Lebar | Pengali tinggi |
| --- | --- | --- | --- |
| Semeru | -8.108, 112.922 | 14 km | 1,15 |
| Bromo | -7.942, 112.953 | 9 km | 1,65 |
| Raung | -8.1189, 114.0529 | 14 km | 1,2 |

Relief vertikal diperjelas untuk layar kecil. Vegetasi, warna batu, kabut, asap, siluet jauh, dan pencahayaan adalah ilustrasi, bukan kondisi terkini atau panduan pendakian.
