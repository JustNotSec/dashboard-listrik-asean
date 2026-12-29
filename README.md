# Dashboard Listrik Indonesia dan ASEAN

Dashboard web satu halaman tentang sumber pembangkit listrik dan porsi energi terbarukan di 11 negara ASEAN, tahun 2000 sampai 2024. Dibuat dengan HTML, CSS, JavaScript, dan [Chart.js](https://www.chartjs.org/).

**Link aplikasi:** _diisi setelah deployment_

![Tampilan desktop](screenshots/desktop.png)

## Tujuan

Dashboard ini menjawab tiga pertanyaan:

1. Bagaimana produksi listrik suatu negara berubah sejak tahun 2000, dan sumber apa yang mendorongnya?
2. Dari sumber apa saja listrik negara itu berasal pada tahun tertentu?
3. Seberapa besar porsi energi terbarukannya dibandingkan negara ASEAN lain?

## Dataset

| | |
|---|---|
| Nama | Energy Dataset, Our World in Data |
| Sumber | https://github.com/owid/energy-data |
| Lisensi | CC BY 4.0 |
| Penyedia data asal | Ember dan Energy Institute |
| Cakupan yang dipakai | 11 negara ASEAN, 2000–2024, 272 baris |

Dataset asli memuat data energi hampir semua negara di dunia. File [`data/listrik-asean.csv`](data/listrik-asean.csv) adalah hasil penyaringannya dengan skrip [`scripts/siapkan_data.py`](scripts/siapkan_data.py). Kolomnya:

| Kolom | Isi |
|---|---|
| `negara`, `tahun` | Nama negara dan tahun |
| `batu_bara_twh`, `gas_twh`, `minyak_twh` | Produksi listrik dari sumber fosil (TWh) |
| `air_twh`, `bioenergi_twh`, `panas_bumi_twh`, `surya_twh`, `angin_twh` | Produksi listrik dari sumber terbarukan (TWh) |
| `total_twh` | Total produksi listrik (TWh) |
| `kwh_per_orang` | Produksi listrik per orang (kWh) |

Catatan tentang data:

- Data berhenti di 2024 karena itu tahun terakhir yang tersedia untuk semua negara.
- Data Timor Leste baru dimulai pada 2003.
- Sel kosong di dataset asli diisi 0. Setelah diisi, jumlah semua sumber tetap sama dengan total produksi di setiap baris.
- Kolom panas bumi berasal dari kategori "other renewables excluding bioenergy" di dataset asli, yang juga mencakup energi laut.

## Visualisasi

Filter **Negara** dan **Tahun** di bagian atas mengatur seluruh isi dashboard. Warna hijau selalu berarti energi terbarukan.

### 1. Line chart: tren produksi listrik menurut sumber

Menampilkan produksi listrik dari batu bara, gas, minyak, dan energi terbarukan setiap tahun. Line chart dipilih karena datanya berurutan menurut waktu, sehingga naik turunnya mudah diikuti.

Temuan untuk Indonesia: listrik dari batu bara naik dari 34,0 TWh pada 2000 menjadi 228,4 TWh pada 2024, sedangkan listrik dari minyak turun dari 12,5 TWh menjadi 7,1 TWh.

### 2. Pie chart: komposisi sumber listrik

Menampilkan porsi tujuh kelompok sumber listrik pada tahun yang dipilih. Pie chart dipilih karena semua bagiannya berjumlah 100% dari total produksi. Porsi yang kecil dibaca dari daftar di bawah chart.

Temuan untuk Indonesia tahun 2024: batu bara 61,5%, gas 18,5%, dan minyak 1,9%. Sisanya, 18,1%, berasal dari energi terbarukan.

### 3. Bar chart: porsi energi terbarukan di negara ASEAN

Membandingkan porsi energi terbarukan antarnegara pada tahun yang dipilih, diurutkan dari yang tertinggi. Negara yang sedang dipilih berwarna hijau. Bar chart dipilih karena panjang batang memudahkan perbandingan antar kategori.

Temuan tahun 2024: Laos tertinggi dengan 76,7%. Indonesia berada di urutan 7 dari 11 negara dengan 18,1%.

## Tampilan smartphone

<img src="screenshots/smartphone.png" alt="Tampilan smartphone" width="320">

## Menjalankan secara lokal

Dashboard membaca file CSV, jadi harus dibuka lewat server lokal:

```bash
npx serve
```

Lalu buka alamat yang muncul di terminal.

## Deployment ke Vercel

Proyek ini halaman statis tanpa proses build, jadi bisa di-deploy langsung dari repository:

1. Buka https://vercel.com/new dan login dengan akun GitHub.
2. Pilih repository `dashboard-listrik-asean`, lalu klik **Import**.
3. Biarkan **Framework Preset** di pilihan **Other** dan kosongkan pengaturan build.
4. Klik **Deploy**.

Setiap push ke branch `main` akan memperbarui aplikasi secara otomatis.

## Struktur proyek

```
index.html                 halaman dashboard
css/style.css              tampilan dan tata letak responsif
js/app.js                  membaca data, filter, dan ketiga chart
data/listrik-asean.csv     dataset yang dipakai
scripts/siapkan_data.py    menyaring dataset asli
screenshots/               tangkapan layar
```
