'use strict';

/* ---------- Konfigurasi ---------- */

// Fosil memakai tiga warna berbeda. Semua sumber terbarukan memakai satu keluarga hijau,
// sehingga hijau selalu berarti "terbarukan" di ketiga chart.
const SUMBER = [
  { kolom: 'batu_bara_twh', nama: 'Batu bara', warna: '#6b3fa0' },
  { kolom: 'gas_twh', nama: 'Gas', warna: '#5b8def' },
  { kolom: 'minyak_twh', nama: 'Minyak', warna: '#f2a600' },
  { kolom: 'air_twh', nama: 'Air', warna: '#00573b', terbarukan: true },
  { kolom: 'bioenergi_twh', nama: 'Bioenergi', warna: '#008259', terbarukan: true },
  { kolom: 'panas_bumi_twh', nama: 'Panas bumi', warna: '#35ab80', terbarukan: true },
  { kolom: 'surya_angin_twh', nama: 'Surya dan angin', warna: '#74c3a2', terbarukan: true },
];

const GARIS = [
  ...SUMBER.filter((s) => !s.terbarukan),
  { kolom: 'terbarukan_twh', nama: 'Energi terbarukan', warna: '#008259' },
];

const WARNA = { tinta: '#17211d', tinta2: '#5b6660', kisi: '#e6eae7', sumbu: '#b9c2bd', hijau: '#008259', redup: '#b7c3bd' };

const angka = (n, desimal = 1) =>
  n.toLocaleString('id-ID', { minimumFractionDigits: desimal, maximumFractionDigits: desimal });
const persen = (n) => `${angka(n)}%`;
const twh = (n) => `${angka(n, n < 10 ? 2 : 1)} TWh`;

const el = (id) => document.getElementById(id);

/* ---------- Data ---------- */

let data = [];
const pilihan = { negara: 'Indonesia', tahun: 2024 };
const chart = {};

function bacaCSV(teks) {
  const [kepala, ...baris] = teks.trim().split(/\r?\n/).map((b) => b.split(','));
  return baris.map((sel) => {
    const r = {};
    kepala.forEach((kolom, i) => { r[kolom] = kolom === 'negara' ? sel[i] : Number(sel[i]); });
    r.surya_angin_twh = r.surya_twh + r.angin_twh;
    r.terbarukan_twh = r.air_twh + r.bioenergi_twh + r.panas_bumi_twh + r.surya_angin_twh;
    r.porsi_terbarukan = (r.terbarukan_twh / r.total_twh) * 100;
    r.porsi_batu_bara = (r.batu_bara_twh / r.total_twh) * 100;
    return r;
  });
}

const deretNegara = (negara) => data.filter((r) => r.negara === negara);
const ambil = (negara, tahun) => data.find((r) => r.negara === negara && r.tahun === tahun);

/* ---------- Plugin kecil untuk Chart.js ---------- */

// Garis tegak pada tahun yang disorot kursor, atau tahun pada filter bila tidak ada kursor.
const garisTahun = {
  id: 'garisTahun',
  beforeDatasetsDraw(c) {
    const aktif = c.tooltip?.getActiveElements()[0];
    const indeks = aktif ? aktif.index : c.data.labels.indexOf(pilihan.tahun);
    if (indeks < 0) return;
    const x = c.scales.x.getPixelForValue(indeks);
    const { ctx, chartArea: a } = c;
    ctx.save();
    ctx.strokeStyle = WARNA.sumbu;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, a.top);
    ctx.lineTo(x, a.bottom);
    ctx.stroke();
    ctx.restore();
  },
};

// Nilai di ujung setiap batang. Bila tidak muat di luar, nilai ditulis di dalam batang.
const labelBatang = {
  id: 'labelBatang',
  afterDatasetsDraw(c) {
    const { ctx } = c;
    ctx.save();
    ctx.font = `600 13px ${Chart.defaults.font.family}`;
    ctx.textBaseline = 'middle';
    const set = c.data.datasets[0];
    c.getDatasetMeta(0).data.forEach((batang, i) => {
      const teks = persen(set.data[i]);
      const ujung = Math.max(batang.x, c.chartArea.left);
      const muat = ujung + 8 + ctx.measureText(teks).width <= c.width;
      ctx.textAlign = muat ? 'left' : 'right';
      ctx.fillStyle = !muat && set.backgroundColor[i] === WARNA.hijau ? '#ffffff' : WARNA.tinta;
      ctx.fillText(teks, muat ? ujung + 8 : ujung - 8, batang.y);
    });
    ctx.restore();
  },
};

// Persentase di dalam potongan pie yang cukup lebar. Potongan kecil dibaca dari legenda.
const labelPai = {
  id: 'labelPai',
  afterDatasetsDraw(c) {
    const { ctx } = c;
    const nilai = c.data.datasets[0].data;
    const total = nilai.reduce((a, b) => a + b, 0);
    ctx.save();
    ctx.font = `600 13px ${Chart.defaults.font.family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    c.getDatasetMeta(0).data.forEach((potongan, i) => {
      const porsi = (nilai[i] / total) * 100;
      if (porsi < 7) return;
      const sudut = (potongan.startAngle + potongan.endAngle) / 2;
      const jarak = porsi > 99 ? 0 : potongan.outerRadius * 0.68;
      ctx.fillStyle = c.data.datasets[0].warnaTeks[i];
      ctx.fillText(persen(porsi), potongan.x + Math.cos(sudut) * jarak, potongan.y + Math.sin(sudut) * jarak);
    });
    ctx.restore();
  },
};

/* ---------- Membuat chart ---------- */

function buatChart() {
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.font.size = 13;
  Chart.defaults.color = WARNA.tinta2;
  Chart.defaults.maintainAspectRatio = false;
  Chart.defaults.animation.duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 350;
  Object.assign(Chart.defaults.plugins.tooltip, {
    backgroundColor: '#ffffff', borderColor: WARNA.sumbu, borderWidth: 1, titleColor: WARNA.tinta, bodyColor: WARNA.tinta,
    padding: 12, cornerRadius: 8, boxPadding: 4, boxWidth: 10, boxHeight: 10, usePointStyle: true,
  });

  const judulSumbu = (text) => ({ display: true, text, color: WARNA.tinta2 });

  chart.garis = new Chart(el('chart-garis'), {
    type: 'line',
    data: {
      labels: [],
      datasets: GARIS.map((s) => ({
        label: s.nama,
        data: [],
        borderColor: s.warna,
        backgroundColor: s.warna,
        borderWidth: 2,
        borderJoinStyle: 'round',
        borderCapStyle: 'round',
        pointRadius: 0,
        pointHoverRadius: 5,
        pointHoverBorderWidth: 2,
        pointHoverBorderColor: '#ffffff',
      })),
    },
    options: {
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          title: judulSumbu('Tahun'),
          grid: { display: false },
          border: { color: WARNA.sumbu },
          ticks: { maxRotation: 0, autoSkipPadding: 16 },
        },
        y: {
          title: judulSumbu('Produksi listrik (TWh)'),
          beginAtZero: true,
          grid: { color: WARNA.kisi },
          border: { display: false },
          ticks: { maxTicksLimit: 7, callback: (v) => v.toLocaleString('id-ID') },
        },
      },
      plugins: {
        // Baris kosong sebagai jarak antara legenda dan area chart.
        subtitle: { display: true, text: ' ', weight: 500, font: { size: 6 }, padding: 0 },
        legend: {
          position: 'top',
          align: 'start',
          labels: { usePointStyle: true, pointStyle: 'line', pointStyleWidth: 24, padding: 16, color: WARNA.tinta },
        },
        tooltip: {
          itemSort: (a, b) => b.raw - a.raw,
          callbacks: {
            label: (t) => ` ${twh(t.raw)}  ${t.dataset.label}`,
          },
        },
      },
    },
    plugins: [garisTahun],
  });

  chart.pai = new Chart(el('chart-pai'), {
    type: 'pie',
    data: { labels: [], datasets: [{ data: [], backgroundColor: [], warnaTeks: [], borderColor: '#ffffff', borderWidth: 2, hoverOffset: 6 }] },
    options: {
      layout: { padding: 6 },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (t) => {
              const total = t.dataset.data.reduce((a, b) => a + b, 0);
              return ` ${persen((t.raw / total) * 100)} (${twh(t.raw)})`;
            },
          },
        },
      },
    },
    plugins: [labelPai],
  });

  chart.batang = new Chart(el('chart-batang'), {
    type: 'bar',
    data: { labels: [], datasets: [{ label: 'Porsi energi terbarukan', data: [], backgroundColor: [], maxBarThickness: 22, borderRadius: 4 }] },
    options: {
      indexAxis: 'y',
      interaction: { mode: 'nearest', axis: 'y', intersect: false },
      onClick: (_, elemen) => {
        if (elemen.length) ubahPilihan({ negara: chart.batang.data.labels[elemen[0].index] });
      },
      scales: {
        x: {
          title: judulSumbu('Porsi terbarukan (%)'),
          min: 0,
          max: 100,
          grid: { color: WARNA.kisi },
          border: { display: false },
          ticks: { stepSize: 20, maxRotation: 0, callback: (v) => `${v}%` },
        },
        y: {
          title: judulSumbu('Negara'),
          grid: { display: false },
          border: { color: WARNA.sumbu },
          ticks: { autoSkip: false, color: WARNA.tinta },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          displayColors: false,
          callbacks: {
            label: (t) => {
              const r = ambil(t.label, pilihan.tahun);
              return `${persen(t.raw)} terbarukan (${twh(r.terbarukan_twh)} dari ${twh(r.total_twh)})`;
            },
          },
        },
      },
      layout: { padding: { right: 8 } },
    },
    plugins: [labelBatang],
  });
}

/* ---------- Menggambar ulang sesuai filter ---------- */

function gambarRingkasan(kini, lalu) {
  const isi = (id, nilai, selisih) => {
    el(id).textContent = nilai;
    el(`${id}-selisih`).textContent = lalu ? selisih() : 'Tahun pertama dalam data';
  };
  const tanda = (n, teks) =>
    Math.abs(n) < 0.05 ? `Sama dengan ${lalu.tahun}` : `${n > 0 ? '+' : '−'}${teks} dari ${lalu.tahun}`;
  const relatif = (kolom) => () => {
    const n = (kini[kolom] / lalu[kolom] - 1) * 100;
    return tanda(n, persen(Math.abs(n)));
  };
  const poin = (kolom) => () => {
    const n = kini[kolom] - lalu[kolom];
    return tanda(n, `${angka(Math.abs(n))} poin`);
  };

  isi('kpi-total', twh(kini.total_twh), relatif('total_twh'));
  isi('kpi-terbarukan', persen(kini.porsi_terbarukan), poin('porsi_terbarukan'));
  isi('kpi-batubara', persen(kini.porsi_batu_bara), poin('porsi_batu_bara'));
  isi('kpi-perorang', `${angka(kini.kwh_per_orang, 0)} kWh`, relatif('kwh_per_orang'));
}

function gambarGaris(deret) {
  const awal = deret[0];
  const akhir = deret[deret.length - 1];
  chart.garis.data.labels = deret.map((r) => r.tahun);
  GARIS.forEach((s, i) => { chart.garis.data.datasets[i].data = deret.map((r) => r[s.kolom]); });
  chart.garis.update();

  el('judul-garis').textContent = `Tren produksi listrik ${pilihan.negara} menurut sumber, ${awal.tahun}–${akhir.tahun}`;
  const teks = `Total produksi berubah dari ${twh(awal.total_twh)} pada ${awal.tahun} menjadi ${twh(akhir.total_twh)} pada ${akhir.tahun}.`;
  el('catatan-garis').textContent = teks;
  el('chart-garis').setAttribute('aria-label', `Line chart. ${teks}`);
}

function gambarPai(kini) {
  const bagian = SUMBER.filter((s) => kini[s.kolom] > 0);
  const set = chart.pai.data.datasets[0];
  const gelap = ['#f2a600', '#35ab80', '#74c3a2', '#5b8def'];
  chart.pai.data.labels = bagian.map((s) => s.nama);
  set.data = bagian.map((s) => kini[s.kolom]);
  set.backgroundColor = bagian.map((s) => s.warna);
  set.warnaTeks = bagian.map((s) => (gelap.includes(s.warna) ? WARNA.tinta : '#ffffff'));
  set.borderWidth = bagian.length > 1 ? 2 : 0;
  chart.pai.update();

  el('legenda-pai').replaceChildren(...bagian.map((s) => {
    const li = document.createElement('li');
    const kotak = document.createElement('i');
    kotak.style.background = s.warna;
    const nama = document.createElement('span');
    nama.textContent = s.nama;
    const porsi = document.createElement('b');
    porsi.textContent = persen((kini[s.kolom] / kini.total_twh) * 100);
    const jumlah = document.createElement('small');
    jumlah.textContent = twh(kini[s.kolom]);
    li.append(kotak, nama, porsi, jumlah);
    return li;
  }));

  const terbesar = bagian.reduce((a, b) => (kini[b.kolom] > kini[a.kolom] ? b : a));
  const teks = `Sumber terbesar adalah ${terbesar.nama.toLowerCase()}, ${persen((kini[terbesar.kolom] / kini.total_twh) * 100)} dari total.`;
  el('judul-pai').textContent = `Komposisi sumber listrik ${pilihan.negara}, ${pilihan.tahun}`;
  el('catatan-pai').textContent = teks;
  el('chart-pai').setAttribute('aria-label', `Pie chart. ${teks}`);
}

function gambarBatang() {
  const urut = data
    .filter((r) => r.tahun === pilihan.tahun)
    .sort((a, b) => b.porsi_terbarukan - a.porsi_terbarukan);
  const set = chart.batang.data.datasets[0];
  chart.batang.data.labels = urut.map((r) => r.negara);
  set.data = urut.map((r) => r.porsi_terbarukan);
  set.backgroundColor = urut.map((r) => (r.negara === pilihan.negara ? WARNA.hijau : WARNA.redup));
  chart.batang.update();

  const peringkat = urut.findIndex((r) => r.negara === pilihan.negara) + 1;
  const teks = `${pilihan.negara} berada di urutan ${peringkat} dari ${urut.length} negara. Tertinggi: ${urut[0].negara}, ${persen(urut[0].porsi_terbarukan)}.`;
  el('judul-batang').textContent = `Porsi energi terbarukan di negara ASEAN, ${pilihan.tahun}`;
  el('catatan-batang').textContent = `${teks} Klik batang untuk memilih negara lain.`;
  el('chart-batang').setAttribute('aria-label', `Bar chart. ${teks}`);
}

function gambarTabel(deret) {
  el('judul-tabel').textContent = `Lihat data ${pilihan.negara} dalam tabel (TWh)`;
  const kolom = [...SUMBER, { kolom: 'total_twh', nama: 'Total' }];
  const sel = (tag, teks, scope) => {
    const s = document.createElement(tag);
    s.textContent = teks;
    if (scope) s.scope = scope;
    return s;
  };
  el('kepala-tabel').replaceChildren(sel('th', 'Tahun', 'col'), ...kolom.map((k) => sel('th', k.nama, 'col')));
  el('isi-tabel').replaceChildren(...[...deret].reverse().map((r) => {
    const tr = document.createElement('tr');
    tr.classList.toggle('terpilih', r.tahun === pilihan.tahun);
    tr.append(sel('th', r.tahun, 'row'), ...kolom.map((k) => sel('td', angka(r[k.kolom], 2))));
    return tr;
  }));
}

function ubahPilihan(perubahan) {
  Object.assign(pilihan, perubahan);
  const deret = deretNegara(pilihan.negara);
  const daftarTahun = deret.map((r) => r.tahun).reverse();
  // Data Timor Leste baru dimulai 2003, jadi tahun disesuaikan dengan yang tersedia.
  if (!daftarTahun.includes(pilihan.tahun)) pilihan.tahun = daftarTahun[daftarTahun.length - 1];

  el('pilih-tahun').replaceChildren(...daftarTahun.map((t) => new Option(t, t)));
  el('pilih-tahun').value = pilihan.tahun;
  el('pilih-negara').value = pilihan.negara;

  const kini = ambil(pilihan.negara, pilihan.tahun);
  gambarRingkasan(kini, ambil(pilihan.negara, pilihan.tahun - 1));
  gambarGaris(deret);
  gambarPai(kini);
  gambarBatang();
  gambarTabel(deret);
}

/* ---------- Mulai ---------- */

async function mulai() {
  try {
    const respons = await fetch('data/listrik-asean.csv');
    if (!respons.ok) throw new Error(`HTTP ${respons.status}`);
    data = bacaCSV(await respons.text());
    el('pilih-negara').replaceChildren(...[...new Set(data.map((r) => r.negara))].map((n) => new Option(n, n)));
    buatChart();
    ubahPilihan({});
  } catch (e) {
    console.error(e);
    el('galat').textContent = location.protocol === 'file:'
      ? 'Data tidak bisa dibaca karena halaman dibuka langsung dari file. Jalankan server lokal dengan perintah "npx serve", lalu buka alamat yang muncul.'
      : 'Dashboard gagal dimuat. Periksa koneksi internet, lalu muat ulang halaman.';
    el('galat').hidden = false;
    document.body.classList.add('gagal');
  }
}

el('filter').addEventListener('submit', (e) => e.preventDefault());
el('pilih-negara').addEventListener('change', (e) => ubahPilihan({ negara: e.target.value }));
el('pilih-tahun').addEventListener('change', (e) => ubahPilihan({ tahun: Number(e.target.value) }));
mulai();
