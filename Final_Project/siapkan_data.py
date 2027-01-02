"""Menyiapkan data.js dari katalog gempa USGS dan garis pantai Natural Earth.

Cara pakai (butuh numpy):
  1. Unduh data mentah ke satu folder, misalnya "mentah":
       gempa-1.csv dan gempa-2.csv dari
         https://earthquake.usgs.gov/fdsnws/event/1/query?format=csv&eventtype=earthquake
         &minmagnitude=5&minlatitude=-13&maxlatitude=8&minlongitude=93&maxlongitude=143
         &orderby=time-asc&starttime=2000-01-01&endtime=2013-01-01   (lalu 2013-01-01 s.d. 2027-01-01)
       negara.geojson dari
         https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson
  2. python3 siapkan_data.py mentah

Aturan penyaringan: gempa dipakai bila daratan terdekat dari episentrumnya adalah Indonesia
dan jaraknya paling jauh 500 km. Wilayahnya mengikuti pulau terdekat itu.
"""
import csv
import json
import re
import sys
from pathlib import Path

import numpy as np

WILAYAH = ['Sumatra', 'Jawa', 'Bali dan Nusa Tenggara', 'Kalimantan', 'Sulawesi', 'Maluku', 'Papua']
JARAK_MAKS_KM = 500
KM_PER_DERAJAT = 111.2

ARAH = {
    'N': 'utara', 'NNE': 'utara-timur laut', 'NE': 'timur laut', 'ENE': 'timur-timur laut',
    'E': 'timur', 'ESE': 'timur-tenggara', 'SE': 'tenggara', 'SSE': 'selatan-tenggara',
    'S': 'selatan', 'SSW': 'selatan-barat daya', 'SW': 'barat daya', 'WSW': 'barat-barat daya',
    'W': 'barat', 'WNW': 'barat-barat laut', 'NW': 'barat laut', 'NNW': 'utara-barat laut',
}
TEMPAT = {
    'Banda Sea': 'Laut Banda', 'Molucca Sea': 'Laut Maluku', 'Flores Sea': 'Laut Flores',
    'Java Sea': 'Laut Jawa', 'Savu Sea': 'Laut Sawu', 'Arafura Sea': 'Laut Arafura', 'Celebes Sea': 'Laut Sulawesi',
    'South Indian Ocean': 'Samudra Hindia', 'India region': 'Dekat Kepulauan Nikobar',
    'off the west coast of northern Sumatra': 'Lepas pantai barat Sumatra bagian utara',
    'northwest of Australia': 'Barat laut Australia', 'Philippine Islands region': 'Dekat Filipina',
    '2004 Great Sumatra-Andaman Islands Earthquake': 'Gempa Aceh–Andaman',
    '2005 Nias-Simeulue Earthquake': 'Gempa Nias–Simeulue',
    '2007 Bengkulu Earthquake': 'Gempa Bengkulu',
    '2012 Wharton Basin Earthquake': 'Gempa Samudra Hindia',
}


# Sisa istilah Inggris pada kolom lokasi, diganti berurutan.
ISTILAH = [
    (r', Indonesia$', ''), ('Philippines', 'Filipina'), ('Papua New Guinea', 'Papua Nugini'),
    ('Java', 'Jawa'), ('Ceram Sea', 'Laut Seram'),
    (r'^(.+) region$', r'Sekitar \1'),
    (r'^southern (.+)$', r'\1 bagian selatan'), (r'^northern (.+)$', r'\1 bagian utara'),
    (r'^near the south coast of ', 'Dekat pantai selatan '), (r'^near the north coast of ', 'Dekat pantai utara '),
    (r'^southwest of ', 'Barat daya '), (r'^south of ', 'Selatan '),
]


def nama_tempat(teks):
    if teks in TEMPAT:
        return TEMPAT[teks]
    m = re.match(r'(\d+) km ([NSEW]+) of (.+)$', teks)
    if m:
        teks = f'{m[1]} km {ARAH[m[2]]} {m[3]}'
    for pola, ganti in ISTILAH:
        teks = re.sub(pola, ganti, teks, flags=re.IGNORECASE)
    return teks


def pulau(cincin):
    """Kelompok pulau untuk satu poligon Indonesia, dari titik tengahnya."""
    x, y = (cincin.min(0) + cincin.max(0)) / 2
    if x < 106.2 and y > -6 or x < 103:
        return 'Sumatra'
    if y < -5.6 and x < 114.45 or (110 < x < 111 and y < -5.5):
        return 'Jawa'
    if y < -7.9 and x < 125.3:
        return 'Bali dan Nusa Tenggara'
    if 106.2 <= x < 117.95 and y > -5:
        return 'Kalimantan'
    if x < 125.35 and y > -7.9 or (x < 127.1 and y > 2.6):
        return 'Sulawesi'
    if x > 134 and y > -9 and not (y < -5 and x < 135) or (x > 129.5 and y > -2.3):
        return 'Papua'
    return 'Maluku'


def cincin_luar(geometri):
    daftar = geometri['coordinates'] if geometri['type'] == 'MultiPolygon' else [geometri['coordinates']]
    return [np.array(p[0], float)[:, :2] for p in daftar]


def di_dalam(x, y, c, kotak):
    if not (kotak[0] <= x <= kotak[2] and kotak[1] <= y <= kotak[3]):
        return False
    x1, y1 = c[:-1].T
    x2, y2 = c[1:].T
    potong = (y1 > y) != (y2 > y)
    with np.errstate(divide='ignore', invalid='ignore'):
        return bool(np.sum(potong & (x < (x2 - x1) * (y - y1) / (y2 - y1) + x1)) % 2)


def sederhanakan(c, toleransi):
    """Douglas-Peucker, supaya garis pantai ringan dimuat."""
    simpan = np.zeros(len(c), bool)
    simpan[[0, len(c) // 2, -1]] = True
    tumpuk = [(0, len(c) // 2), (len(c) // 2, len(c) - 1)]
    while tumpuk:
        a, b = tumpuk.pop()
        if b - a < 2:
            continue
        d = c[b] - c[a]
        v = c[a + 1:b] - c[a]
        jarak = np.abs(d[0] * v[:, 1] - d[1] * v[:, 0]) / (np.hypot(*d) or 1)
        i = int(jarak.argmax())
        if jarak[i] > toleransi:
            simpan[a + 1 + i] = True
            tumpuk += [(a, a + 1 + i), (a + 1 + i, b)]
    return c[simpan]


def main(folder):
    negara = json.loads((folder / 'negara.geojson').read_text())['features']
    ruas, pemilik, poligon, pantai = [], [], [], {'indonesia': [], 'lain': []}
    for f in negara:
        nama = f['properties']['ADMIN']
        for c in cincin_luar(f['geometry']):
            (x0, y0), (x1, y1) = c.min(0), c.max(0)
            if x1 < 80 or x0 > 155 or y1 < -30 or y0 > 25:
                continue
            label = pulau(c) if nama == 'Indonesia' else None
            poligon.append((c, (x0, y0, x1, y1), label))
            ruas.append(np.hstack([c[:-1], c[1:]]))
            pemilik += [label] * (len(c) - 1)
            halus = sederhanakan(c, 0.06)
            if len(halus) > 3:
                pantai['indonesia' if label else 'lain'].append(
                    [round(float(v), 2) for v in halus.ravel()])
    ruas = np.vstack(ruas)
    a, d = ruas[:, :2], ruas[:, 2:] - ruas[:, :2]

    baris, buang, periksa = [], {}, {'cocok': 0, 'beda': []}
    for berkas in ('gempa-1.csv', 'gempa-2.csv'):
        for r in csv.DictReader(open(folder / berkas, encoding='utf-8')):
            x, y = float(r['longitude']), float(r['latitude'])
            label = next(((w,) for c, kotak, w in poligon if di_dalam(x, y, c, kotak)), None)
            jarak = 0.0
            if label is None:
                skala = np.array([np.cos(np.radians(y)), 1.0])
                p, dd = (np.array([x, y]) - a) * skala, d * skala
                t = np.clip((p * dd).sum(1) / np.maximum((dd * dd).sum(1), 1e-12), 0, 1)
                j = np.hypot(*(p - dd * t[:, None]).T)
                i = int(j.argmin())
                label, jarak = (pemilik[i],), float(j[i]) * KM_PER_DERAJAT
            dipakai = label[0] is not None and jarak <= JARAK_MAKS_KM
            asal = r['place'].split(',')[-1].strip()
            if dipakai == (asal == 'Indonesia'):
                periksa['cocok'] += 1
            else:
                periksa['beda'].append((asal, dipakai))
            if not dipakai:
                buang[asal] = buang.get(asal, 0) + 1
                continue
            baris.append([r['time'][:16].replace('T', ' '), round(float(r['mag']), 1), round(float(r['depth']), 1),
                          round(y, 2), round(x, 2), WILAYAH.index(label[0]), nama_tempat(r['place'])])

    baris.sort(key=lambda b: b[0])
    ringkas = dict(ensure_ascii=False, separators=(',', ':'))
    tulis = [
        '// Dibuat oleh siapkan_data.py. Sumber: USGS Earthquake Catalog (gempa) dan Natural Earth (garis pantai).',
        f'const WILAYAH = {json.dumps(WILAYAH, ensure_ascii=False)};',
        '// [waktu UTC, magnitudo, kedalaman km, lintang, bujur, indeks wilayah, lokasi]',
        'const GEMPA = [', *(json.dumps(b, **ringkas) + ',' for b in baris), '];',
        '// Tiap poligon: [bujur, lintang, bujur, lintang, ...]',
        f'const PANTAI = {json.dumps(pantai, **ringkas)};', '']
    Path(__file__).with_name('data.js').write_text('\n'.join(tulis), encoding='utf-8')

    print(len(baris), 'gempa dipakai;', sum(buang.values()), 'dibuang:', buang)
    beda = {}
    for b in periksa['beda']:
        beda[b] = beda.get(b, 0) + 1
    print('Sama dengan label negara USGS:', periksa['cocok'], '; berbeda:', beda)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
