# Dashboard Gempa Bumi Indonesia 2000–2026

> Lokasi, jumlah, dan kedalaman 6.328 gempa bumi magnitudo 5 ke atas di Indonesia, dari katalog gempa USGS.

🌐 Demo: https://peta-gempa-indonesia.vercel.app

## Isi Dashboard

- Chart 1: Lokasi gempa menurut kedalaman (scatter plot): bujur, lintang, kedalaman, dan magnitudo setiap gempa
- Chart 2: Jumlah gempa per tahun (line chart): banyaknya gempa dari 2000 sampai 2026
- Chart 3: Kedalaman gempa (doughnut chart): porsi gempa dangkal, menengah, dan dalam
- Chart 4: Jumlah gempa per wilayah (bar chart): perbandingan tujuh wilayah kepulauan
- Pelengkap: empat angka ringkasan dan tabel 10 gempa terkuat
- Fitur interaktif: tooltip, filter wilayah dan magnitudo, legenda yang bisa diklik, batang yang bisa diklik
- Animasi: entrance Chart.js, count-up pada angka ringkasan, fade-in CSS

## Sumber Data

- Nama dataset: USGS Earthquake Catalog (ANSS ComCat), diambil 2 Januari 2027
- URL sumber: https://earthquake.usgs.gov/earthquakes/search/
- Garis pantai: Natural Earth 1:50m, https://www.naturalearthdata.com/

Dari 7.457 gempa di kotak 13° LS–8° LU dan 93°–143° BT, dipakai 6.328 gempa yang daratan terdekatnya adalah Indonesia (paling jauh 500 km). Setiap gempa masuk ke wilayah pulau terdekat, termasuk gempa di laut. Langkah lengkapnya ada di `siapkan_data.py`.

Batasan data:

- Gempa susulan ikut dihitung, jadi tahun dengan gempa besar terlihat melonjak.
- Kedalaman sebagian gempa memakai nilai baku USGS (10, 33, atau 35 km) karena tidak bisa diukur dengan teliti.
- Waktu memakai UTC.

## Cara Jalankan di Lokal

Buka `index.html` langsung di browser (atau pakai Live Server di VS Code). Perlu internet untuk memuat Chart.js dari CDN.

## Struktur File

```
Final_Project/
├── index.html         halaman utama
├── style.css          tampilan
├── app.js             logika chart dan filter
├── data.js            data gempa dan garis pantai
├── siapkan_data.py    pembuat data.js dari data mentah
└── README.md
```

## Teknologi

- Chart.js 4 (visualisasi)
- HTML + CSS + JavaScript
- Vercel (deployment)

## Anggota

- Muhammad Abdul Malik (2311102319)
- Petra Priadi Septino Pralim Ginting (2311102273)
- Wafiq Nur Azizah (2311102270)
- Loisa Vanica Saragih (2311102280)
