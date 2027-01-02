'use strict';

/* ---------- Konfigurasi ---------- */

// Batas kedalaman mengikuti USGS: dangkal < 70 km, menengah 70-300 km, dalam > 300 km.
const KEDALAMAN = [
  { nama: 'Dangkal', rentang: '< 70 km', warna: '#c8401e', cocok: (km) => km < 70 },
  { nama: 'Menengah', rentang: '70–300 km', warna: '#e09f1f', cocok: (km) => km >= 70 && km <= 300 },
  { nama: 'Dalam', rentang: '> 300 km', warna: '#2f4b9b', cocok: (km) => km > 300 },
];

const WARNA = {
  tinta: '#16232e', tinta2: '#536270', kisi: '#e4eaee', sumbu: '#aebbc5',
  utama: '#2f4558', redup: '#b3c0ca', laut: '#e9f0f4', indonesia: '#c3cec9', darat: '#dbe2e0',
};

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/* ---------- Data ---------- */

// GEMPA, WILAYAH, dan PANTAI berasal dari data.js.
const gempa = GEMPA.map(([waktu, mag, km, lintang, bujur, wilayah, lokasi]) => ({
  waktu, mag, km, lintang, bujur, lokasi,
  tahun: Number(waktu.slice(0, 4)),
  wilayah: WILAYAH[wilayah],
  kelas: KEDALAMAN.findIndex((k) => k.cocok(km)),
}));

const TAHUN = [];
for (let t = gempa[0].tahun; t <= gempa[gempa.length - 1].tahun; t++) TAHUN.push(t);

const pilihan = { wilayah: '', mag: 5 };
const chart = {};

/* ---------- Fungsi bantu ---------- */

const el = (id) => document.getElementById(id);
const tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;

const angka = (n, desimal = 0) =>
  n.toLocaleString('id-ID', { minimumFractionDigits: desimal, maximumFractionDigits: desimal });
const persen = (n) => `${angka(n, 1)}%`;
const tanggal = (w) => `${Number(w.slice(8, 10))} ${BULAN[Number(w.slice(5, 7)) - 1]} ${w.slice(0, 4)}`;
const namaWilayah = () => pilihan.wilayah || 'Indonesia';
const batasMag = () => `M ≥ ${angka(pilihan.mag, 1)}`;

// Luas titik membesar mengikuti magnitudo: M5 kecil, M9 sangat besar.
const radius = (mag) => 1.7 * 1.68 ** (mag - 5);

/* ---------- Plugin kecil untuk Chart.js ---------- */

// Daratan di belakang titik gempa. Koordinat disimpan sekali, lalu diskalakan ke area chart.
const buatDaratan = (daftar) => {
  const p = new Path2D();
  daftar.forEach((c) => {
    for (let i = 0; i < c.length; i += 2) p[i ? 'lineTo' : 'moveTo'](c[i], c[i + 1]);
    p.closePath();
  });
  return p;
};
const daratan = [
  [buatDaratan(PANTAI.lain), WARNA.darat],
  [buatDaratan(PANTAI.indonesia), WARNA.indonesia],
];

const petaDasar = {
  id: 'petaDasar',
  beforeDatasetsDraw(c) {
    const { ctx, chartArea: a, scales: { x, y } } = c;
    ctx.save();
    ctx.fillStyle = WARNA.laut;
    ctx.fillRect(a.left, a.top, a.width, a.height);
    ctx.beginPath();
    ctx.rect(a.left, a.top, a.width, a.height);
    ctx.clip();
    const sx = a.width / (x.max - x.min);
    const sy = a.height / (y.max - y.min);
    ctx.translate(a.left - x.min * sx, a.top + y.max * sy);
    ctx.scale(sx, -sy);
    daratan.forEach(([bentuk, warna]) => { ctx.fillStyle = warna; ctx.fill(bentuk); });
    ctx.restore();
  },
};

// Garis tegak pada tahun yang disorot kursor.
const garisKursor = {
  id: 'garisKursor',
  beforeDatasetsDraw(c) {
    const aktif = c.tooltip?.getActiveElements()[0];
    if (!aktif) return;
    const { ctx, chartArea: a } = c;
    ctx.save();
    ctx.strokeStyle = WARNA.sumbu;
    ctx.beginPath();
    ctx.moveTo(aktif.element.x, a.top);
    ctx.lineTo(aktif.element.x, a.bottom);
    ctx.stroke();
    ctx.restore();
  },
};

// Angka di atas titik tertinggi pada line chart.
const labelPuncak = {
  id: 'labelPuncak',
  afterDatasetsDraw(c) {
    const nilai = c.data.datasets[0].data;
    const maks = Math.max(...nilai);
    if (!maks) return;
    const { ctx } = c;
    ctx.save();
    ctx.font = `600 13px ${Chart.defaults.font.family}`;
    ctx.fillStyle = WARNA.tinta;
    ctx.textAlign = 'center';
    let batasKiri = -Infinity;
    nilai.forEach((v, i) => {
      if (v !== maks) return;
      const t = c.getDatasetMeta(0).data[i];
      const lebar = ctx.measureText(angka(v)).width;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 4, 0, Math.PI * 2);
      ctx.fill();
      // Di layar sempit, label yang akan bertumpuk dengan label sebelumnya dilewati.
      if (t.x - lebar / 2 < batasKiri + 4) return;
      ctx.fillText(angka(v), t.x, t.y - 10);
      batasKiri = t.x + lebar / 2;
    });
    ctx.restore();
  },
};

// Jumlah gempa di ujung setiap batang.
const labelBatang = {
  id: 'labelBatang',
  afterDatasetsDraw(c) {
    const { ctx } = c;
    ctx.save();
    ctx.font = `600 13px ${Chart.defaults.font.family}`;
    ctx.fillStyle = WARNA.tinta;
    ctx.textBaseline = 'middle';
    c.getDatasetMeta(0).data.forEach((b, i) => {
      ctx.fillText(angka(c.data.datasets[0].data[i]), b.x + 7, b.y);
    });
    ctx.restore();
  },
};

// Porsi gempa dangkal di tengah doughnut.
const labelTengah = {
  id: 'labelTengah',
  afterDatasetsDraw(c) {
    const nilai = c.data.datasets[0].data;
    const total = nilai.reduce((a, b) => a + b, 0);
    const { ctx, chartArea: a } = c;
    const x = (a.left + a.right) / 2;
    const y = (a.top + a.bottom) / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (total) {
      ctx.fillStyle = WARNA.tinta;
      ctx.font = `700 26px ${Chart.defaults.font.family}`;
      ctx.fillText(persen((nilai[0] / total) * 100), x, y - 8);
    }
    ctx.fillStyle = WARNA.tinta2;
    ctx.font = `14px ${Chart.defaults.font.family}`;
    ctx.fillText(total ? 'dangkal' : 'Tidak ada gempa', x, total ? y + 16 : y);
    ctx.restore();
  },
};

/* ---------- Membuat chart ---------- */

function buatChart() {
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.font.size = 13;
  Chart.defaults.color = WARNA.tinta2;
  Chart.defaults.maintainAspectRatio = false;
  Chart.defaults.animation.duration = tenang ? 0 : 1000;
  Object.assign(Chart.defaults.plugins.tooltip, {
    backgroundColor: '#ffffff', borderColor: WARNA.sumbu, borderWidth: 1,
    titleColor: WARNA.tinta, bodyColor: WARNA.tinta, padding: 12, cornerRadius: 8, displayColors: false,
  });

  const judulSumbu = (text) => ({ display: true, text, color: WARNA.tinta2 });
  const derajat = (v, positif, negatif) => (v === 0 ? '0°' : `${Math.abs(v)}° ${v > 0 ? positif : negatif}`);

  chart.peta = new Chart(el('chart-peta'), {
    type: 'scatter',
    data: {
      datasets: KEDALAMAN.map((k, i) => ({
        label: k.nama,
        data: [],
        order: -i, // gempa dalam lebih jarang, jadi digambar paling atas
        pointRadius: [],
        pointHoverBorderWidth: 2,
        pointHoverBorderColor: WARNA.tinta,
        backgroundColor: `${k.warna}a6`,
        borderWidth: 0,
      })),
    },
    options: {
      // Titik membesar di tempatnya, tidak bergeser dari posisi lain.
      animations: { x: { duration: 0 }, y: { duration: 0 } },
      interaction: { mode: 'nearest', intersect: true },
      onResize: () => setTimeout(() => { aturBatasPeta(); chart.peta.update('none'); }),
      scales: {
        x: {
          title: judulSumbu('Bujur'),
          grid: { display: false },
          border: { color: WARNA.sumbu },
          ticks: { maxRotation: 0, autoSkipPadding: 20, callback: (v) => derajat(v, 'BT', 'BB'), includeBounds: false },
        },
        y: {
          title: judulSumbu('Lintang'),
          grid: { display: false },
          border: { color: WARNA.sumbu },
          ticks: { stepSize: 5, callback: (v) => derajat(v, 'LU', 'LS'), includeBounds: false },
          afterFit: (s) => { s.width = 66; },
        },
      },
      plugins: {
        legend: {
          align: 'start',
          reverse: true,
          labels: {
            usePointStyle: true, pointStyle: 'circle', boxHeight: 8, padding: 16, color: WARNA.tinta,
            // Di layar sempit cukup namanya; rentang kilometernya ada di legenda doughnut.
            generateLabels: (c) => Chart.defaults.plugins.legend.labels.generateLabels(c).map((l) => {
              const k = KEDALAMAN[l.datasetIndex];
              return { ...l, fillStyle: k.warna, text: c.width < 500 ? k.nama : `${k.nama} (${k.rentang})` };
            }),
          },
        },
        tooltip: {
          filter: (t, i) => i === 0,
          callbacks: {
            title: ([t]) => (t ? `M ${angka(t.raw.g.mag, 1)}, ${tanggal(t.raw.g.waktu)}` : ''),
            label: ({ raw: { g } }) => [g.lokasi, `Kedalaman ${angka(g.km)} km`, `Pukul ${g.waktu.slice(11)} UTC`],
          },
        },
      },
    },
    plugins: [petaDasar],
  });

  chart.garis = new Chart(el('chart-garis'), {
    type: 'line',
    data: {
      labels: TAHUN,
      datasets: [{
        label: 'Jumlah gempa', data: [], borderColor: WARNA.utama, backgroundColor: `${WARNA.utama}14`, fill: true,
        borderWidth: 2, borderJoinStyle: 'round', pointRadius: 0, pointHoverRadius: 5,
        pointHoverBackgroundColor: WARNA.utama, pointHoverBorderColor: '#ffffff', pointHoverBorderWidth: 2,
      }],
    },
    options: {
      interaction: { mode: 'index', intersect: false },
      layout: { padding: { top: 18, right: 10 } },
      scales: {
        x: {
          title: judulSumbu('Tahun'),
          grid: { display: false },
          border: { color: WARNA.sumbu },
          ticks: { maxRotation: 0, autoSkipPadding: 16 },
        },
        y: {
          title: judulSumbu('Jumlah gempa'),
          beginAtZero: true,
          grid: { color: WARNA.kisi },
          border: { display: false },
          ticks: { maxTicksLimit: 6, precision: 0 },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (t) => `${angka(t.raw)} gempa`,
            afterLabel: (t) => {
              const g = terkuat(saring().filter((d) => d.tahun === TAHUN[t.dataIndex]))[0];
              return g ? [`Terkuat: M ${angka(g.mag, 1)}, ${tanggal(g.waktu)}`, g.lokasi] : '';
            },
          },
        },
      },
    },
    plugins: [garisKursor, labelPuncak],
  });

  chart.donat = new Chart(el('chart-donat'), {
    type: 'doughnut',
    data: {
      labels: KEDALAMAN.map((k) => `${k.nama} (${k.rentang})`),
      datasets: [{ data: [], backgroundColor: KEDALAMAN.map((k) => k.warna), borderColor: '#ffffff', borderWidth: 2, hoverOffset: 6 }],
    },
    options: {
      cutout: '66%',
      layout: { padding: 6 },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (t) => {
              const total = t.dataset.data.reduce((a, b) => a + b, 0);
              return `${angka(t.raw)} gempa (${persen((t.raw / total) * 100)})`;
            },
          },
        },
      },
    },
    plugins: [labelTengah],
  });

  chart.batang = new Chart(el('chart-batang'), {
    type: 'bar',
    data: { labels: [], datasets: [{ label: 'Jumlah gempa', data: [], backgroundColor: [], maxBarThickness: 24, borderRadius: 4 }] },
    options: {
      indexAxis: 'y',
      interaction: { mode: 'nearest', axis: 'y', intersect: false },
      layout: { padding: { right: 46 } },
      // Klik batang untuk memilih wilayah; klik lagi untuk kembali ke semua wilayah.
      onClick: (_, elemen) => {
        if (!elemen.length) return;
        const w = chart.batang.data.labels[elemen[0].index];
        ubahPilihan({ wilayah: w === pilihan.wilayah ? '' : w });
      },
      scales: {
        x: {
          title: judulSumbu('Jumlah gempa'),
          beginAtZero: true,
          grid: { color: WARNA.kisi },
          border: { display: false },
          ticks: { maxRotation: 0, maxTicksLimit: 6, precision: 0, callback: (v) => angka(v) },
        },
        y: {
          title: judulSumbu('Wilayah'),
          grid: { display: false },
          border: { color: WARNA.sumbu },
          ticks: {
            autoSkip: false,
            color: WARNA.tinta,
            callback(v) {
              const n = this.getLabelForValue(v);
              return n.length > 14 ? n.split(/ (?=Nusa)/) : n;
            },
          },
        },
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (t) => {
              const g = terkuat(gempa.filter((d) => d.wilayah === t.label))[0];
              return [`${angka(t.raw)} gempa ${batasMag()}`, `Terkuat: M ${angka(g.mag, 1)}, ${tanggal(g.waktu)}`];
            },
          },
        },
      },
    },
    plugins: [labelBatang],
  });
}

/* ---------- Menggambar ulang sesuai filter ---------- */

const saring = () => gempa.filter((g) => g.mag >= pilihan.mag && (!pilihan.wilayah || g.wilayah === pilihan.wilayah));
const terkuat = (daftar) => [...daftar].sort((a, b) => b.mag - a.mag || a.waktu.localeCompare(b.waktu));

// Angka berjalan dari nilai lama (awalnya 0) ke nilai baru.
const berjalan = {};
function hitungNaik(id, tujuan, format) {
  const awal = berjalan[id]?.nilai ?? 0;
  cancelAnimationFrame(berjalan[id]?.bingkai);
  const catat = (berjalan[id] = { nilai: awal });
  const tulis = (n) => { catat.nilai = n; el(id).textContent = format(n); };
  if (tenang) { tulis(tujuan); return; }
  let mulaiPada;
  const langkah = (kini) => {
    mulaiPada ??= kini;
    const p = Math.min((kini - mulaiPada) / 1000, 1);
    tulis(p === 1 ? tujuan : awal + (tujuan - awal) * (1 - (1 - p) ** 3));
    if (p < 1) catat.bingkai = requestAnimationFrame(langkah);
  };
  catat.bingkai = requestAnimationFrame(langkah);
}

function gambarRingkasan(daftar, urut) {
  const dangkal = daftar.filter((g) => g.kelas === 0).length;
  hitungNaik('kpi-jumlah', daftar.length, (n) => angka(Math.round(n)));
  hitungNaik('kpi-rata', daftar.length / TAHUN.length, (n) => angka(n, n < 10 ? 1 : 0));
  const ada = daftar.length > 0;
  hitungNaik('kpi-dangkal', ada ? (dangkal / daftar.length) * 100 : 0, (n) => (ada ? persen(n) : '–'));
  hitungNaik('kpi-kuat', ada ? urut[0].mag : 0, (n) => (ada ? `M ${angka(n, 1)}` : '–'));
  el('kpi-jumlah-ket').textContent = `${batasMag()}, ${namaWilayah()}`;
  el('kpi-kuat-ket').textContent = ada ? `${tanggal(urut[0].waktu)}, ${urut[0].lokasi}` : 'Tidak ada gempa';
}

// Bingkai peta mengikuti wilayah terpilih. Skala bujur dan lintang dibuat sama supaya peta tidak gepeng.
function aturBatasPeta() {
  const titik = pilihan.wilayah ? gempa.filter((g) => g.wilayah === pilihan.wilayah) : null;
  const rentang = (kunci, baku, minimum) => {
    const nilai = titik?.map((g) => g[kunci]);
    const [a, b] = nilai ? [Math.min(...nilai) - 1.5, Math.max(...nilai) + 1.5] : baku;
    return { tengah: (a + b) / 2, lebar: Math.max(b - a, minimum) };
  };
  const x = rentang('bujur', [92.5, 141.5], 12);
  const y = rentang('lintang', [-12.5, 7], 8);
  const { width, height } = chart.peta.chartArea;
  const perPiksel = Math.max(x.lebar / width, y.lebar / height);
  const { scales } = chart.peta.options;
  [[scales.x, x, width], [scales.y, y, height]].forEach(([s, r, piksel]) => {
    s.min = r.tengah - (perPiksel * piksel) / 2;
    s.max = r.tengah + (perPiksel * piksel) / 2;
  });
  scales.y.ticks.stepSize = scales.y.max - scales.y.min > 25 ? 10 : 5;
}

function gambarPeta(daftar) {
  aturBatasPeta();
  const besar = (chart.peta.width < 500 ? 0.75 : 1) * (pilihan.wilayah ? 1.3 : 1);
  KEDALAMAN.forEach((_, i) => {
    // Gempa besar digambar lebih dulu supaya tidak menutupi yang kecil.
    const isi = daftar.filter((g) => g.kelas === i).sort((a, b) => b.mag - a.mag);
    const set = chart.peta.data.datasets[i];
    set.data = isi.map((g) => ({ x: g.bujur, y: g.lintang, g }));
    set.pointRadius = isi.map((g) => radius(g.mag) * besar);
    set.pointHoverRadius = isi.map((g) => radius(g.mag) * besar + 2);
  });
  chart.peta.update();

  el('skala').replaceChildren('Ukuran titik:', ...[5, 6, 7, 8, 9].map((m) => {
    const s = document.createElement('span');
    const i = document.createElement('i');
    i.style.width = i.style.height = `${radius(m) * besar * 2}px`;
    s.append(i, `M ${m}`);
    return s;
  }));
  el('judul-peta').textContent = `Lokasi ${angka(daftar.length)} gempa di ${namaWilayah()} menurut kedalaman`;
  el('chart-peta').setAttribute('aria-label', `Scatter plot bujur dan lintang ${angka(daftar.length)} gempa ${batasMag()} di ${namaWilayah()}.`);
}

function gambarGaris(daftar) {
  const jumlah = TAHUN.map(() => 0);
  daftar.forEach((g) => { jumlah[g.tahun - TAHUN[0]]++; });
  chart.garis.data.datasets[0].data = jumlah;
  chart.garis.update();

  const maks = Math.max(...jumlah);
  const puncak = TAHUN.filter((_, i) => jumlah[i] === maks);
  const teks = puncak.length > 3
    ? `Paling banyak ${angka(maks)} gempa dalam setahun, terjadi pada ${puncak.length} tahun berbeda.`
    : `Paling banyak terjadi pada ${puncak.join(' dan ')}, ${angka(maks)} gempa${puncak.length > 1 ? ' per tahun' : ''}.`;
  el('judul-garis').textContent = `Jumlah gempa per tahun di ${namaWilayah()}`;
  el('catatan-garis').textContent = maks ? teks : 'Tidak ada gempa pada pilihan ini.';
  el('chart-garis').setAttribute('aria-label', `Line chart. ${teks}`);
}

function gambarDonat(daftar) {
  const jumlah = KEDALAMAN.map((_, i) => daftar.filter((g) => g.kelas === i).length);
  const set = chart.donat.data.datasets[0];
  set.data = jumlah;
  set.borderWidth = jumlah.filter(Boolean).length > 1 ? 2 : 0;
  chart.donat.update();

  el('legenda-donat').replaceChildren(...KEDALAMAN.map((k, i) => {
    const li = document.createElement('li');
    const bulat = document.createElement('i');
    bulat.style.background = k.warna;
    const [nama, porsi, banyak] = ['span', 'b', 'small'].map((t) => document.createElement(t));
    nama.textContent = `${k.nama} (${k.rentang})`;
    porsi.textContent = persen(daftar.length ? (jumlah[i] / daftar.length) * 100 : 0);
    banyak.textContent = angka(jumlah[i]);
    li.append(bulat, nama, porsi, banyak);
    return li;
  }));
  el('judul-donat').textContent = `Kedalaman gempa di ${namaWilayah()}`;
  el('chart-donat').setAttribute('aria-label',
    `Doughnut chart. ${KEDALAMAN.map((k, i) => `${k.nama}: ${angka(jumlah[i])} gempa`).join(', ')}.`);
}

function gambarBatang() {
  const kuat = gempa.filter((g) => g.mag >= pilihan.mag);
  const urut = WILAYAH
    .map((nama) => ({ nama, jumlah: kuat.filter((g) => g.wilayah === nama).length }))
    .sort((a, b) => b.jumlah - a.jumlah);
  const set = chart.batang.data.datasets[0];
  chart.batang.data.labels = urut.map((w) => w.nama);
  set.data = urut.map((w) => w.jumlah);
  set.backgroundColor = urut.map((w) => (!pilihan.wilayah || w.nama === pilihan.wilayah ? WARNA.utama : WARNA.redup));
  chart.batang.update();

  const teks = `${urut[0].nama} dan ${urut[1].nama} mencatat ${persen(((urut[0].jumlah + urut[1].jumlah) / kuat.length) * 100)} dari semua gempa.`;
  el('catatan-batang').textContent = `${teks} Klik batang untuk memilih wilayah.`;
  el('chart-batang').setAttribute('aria-label', `Bar chart. ${urut.map((w) => `${w.nama}: ${angka(w.jumlah)}`).join(', ')}.`);
}

function gambarTabel(urut) {
  const atas = urut.slice(0, 10);
  el('judul-tabel').textContent = `${atas.length ? `${atas.length} gempa` : 'Gempa'} terkuat di ${namaWilayah()}`;
  el('isi-tabel').replaceChildren(...atas.map((g) => {
    const tr = document.createElement('tr');
    [angka(g.mag, 1), tanggal(g.waktu), `${angka(g.km)} km`, g.lokasi].forEach((teks) => {
      tr.insertCell().textContent = teks;
    });
    return tr;
  }));
  if (!atas.length) {
    const sel = el('isi-tabel').insertRow().insertCell();
    sel.colSpan = 4;
    sel.textContent = `Tidak ada gempa ${batasMag()} dalam data.`;
  }
}

function ubahPilihan(perubahan) {
  Object.assign(pilihan, perubahan);
  el('pilih-wilayah').value = pilihan.wilayah;
  el('pilih-mag').value = pilihan.mag;

  // Tutup tooltip yang masih terbuka, karena isinya milik pilihan sebelumnya.
  Object.values(chart).forEach((c) => {
    c.setActiveElements([]);
    c.tooltip.setActiveElements([], { x: 0, y: 0 });
  });

  const daftar = saring();
  const urut = terkuat(daftar);
  gambarRingkasan(daftar, urut);
  gambarPeta(daftar);
  gambarGaris(daftar);
  gambarDonat(daftar);
  gambarBatang();
  gambarTabel(urut);
}

/* ---------- Mulai ---------- */

try {
  el('pilih-wilayah').append(...WILAYAH.map((w) => new Option(w, w)));
  buatChart();
  ubahPilihan({});
  // Animasi pembuka 1 detik, animasi saat filter berubah lebih singkat.
  if (!tenang) Object.values(chart).forEach((c) => { c.options.animation = { duration: 400 }; });
} catch (e) {
  console.error(e);
  el('galat').hidden = false;
  document.body.classList.add('gagal');
}

el('filter').addEventListener('submit', (e) => e.preventDefault());
el('pilih-wilayah').addEventListener('change', (e) => ubahPilihan({ wilayah: e.target.value }));
el('pilih-mag').addEventListener('change', (e) => ubahPilihan({ mag: Number(e.target.value) }));
