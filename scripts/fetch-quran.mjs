/**
 * Ambil teks ayat tema (Arab + terjemahan Kemenag) dan daftar nama surah, lalu simpan ke seed/quran/.
 * Jalankan: node scripts/fetch-quran.mjs   (cukup sekali; hasilnya ikut repo dan dipakai `npm run seed`)
 *
 * Sumber: API publik equran.id (https://equran.id/apidev/v2), yang memuat teks Mushaf Standar Indonesia
 * dan Terjemahan Kemenag RI. Teks TIDAK diketik manual. Sebelum rilis, peninjau syariah tetap perlu
 * mencocokkan dengan quran.kemenag.go.id (Terjemahan Kemenag Edisi Penyempurnaan 2019).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const API = 'https://equran.id/api/v2'
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../seed/quran')

// Ayat tiap tema (urutan 1–12), mengikuti kolom `ayat` di THEMES. Rentang inklusif: [surah, dari, sampai].
// Tema 11 (Al-Kahf, 4 kisah) tidak menunjuk ayat tertentu: dipilih doa para pemuda (18:10) sebagai pembuka.
const THEME_VERSES = {
  1: [[1, 1, 7]],
  2: [[96, 1, 5], [68, 1, 1]],
  3: [[76, 2, 3]],
  4: [[5, 88, 88]],
  5: [[13, 12, 13]],
  6: [[16, 68, 69]],
  7: [[57, 25, 25]],
  8: [[29, 41, 41]],
  9: [[2, 275, 282]],
  10: [[27, 18, 18]],
  11: [[18, 10, 10]],
  12: [[31, 12, 19]],
}

const get = async (p) => {
  const res = await fetch(`${API}${p}`, { headers: { Accept: 'application/json' } })
  if (!res.ok) throw new Error(`${p}: HTTP ${res.status}`)
  const json = await res.json()
  if (json.code !== 200) throw new Error(`${p}: ${json.message}`)
  return json.data
}

const cache = new Map()
const surah = async (n) => {
  if (!cache.has(n)) cache.set(n, await get(`/surat/${n}`))
  return cache.get(n)
}

const themes = {}
for (const [order, ranges] of Object.entries(THEME_VERSES)) {
  themes[order] = []
  for (const [s, from, to] of ranges) {
    const d = await surah(s)
    for (let a = from; a <= to; a++) {
      const v = d.ayat.find((x) => x.nomorAyat === a)
      if (!v?.teksArab || !v?.teksIndonesia) throw new Error(`Ayat ${s}:${a} tidak lengkap`)
      themes[order].push({ ref: `${s}:${a}`, surah: d.namaLatin, ayah: a, arabic: v.teksArab.trim(), translation: v.teksIndonesia.trim() })
    }
  }
}

const list = await get('/surat')
if (list.length !== 114) throw new Error(`Daftar surah ${list.length}, seharusnya 114`)
const surahs = list.map((s) => ({ n: s.nomor, latin: s.namaLatin, arabic: s.nama, ayat: s.jumlahAyat, meaning: s.arti }))

mkdirSync(OUT, { recursive: true })
const meta = { source: 'Terjemahan Kemenag RI (melalui API equran.id)', api: API, fetchedAt: new Date().toISOString().slice(0, 10) }
writeFileSync(path.join(OUT, 'theme-verses.json'), JSON.stringify({ ...meta, themes }, null, 2) + '\n', 'utf8')
writeFileSync(path.join(OUT, 'surahs.json'), JSON.stringify({ ...meta, surahs }, null, 2) + '\n', 'utf8')
// Ayat yang dikutip kisah Majelis Malam: rujukan (`quranRef`) berasal dari judul kisah di
// seed/majelis-points/tema-XX.json. Hanya rentang ≤ 3 ayat yang diambil; rentang panjang tidak ditampilkan.
const POINTS = path.resolve(OUT, '../majelis-points')
const items = {}
for (let t = 1; t <= 12; t++) {
  const f = path.join(POINTS, `tema-${String(t).padStart(2, '0')}.json`)
  if (!existsSync(f)) continue
  for (const e of JSON.parse(readFileSync(f, 'utf8'))) {
    const m = /^(\d+):(\d+)(?:-(\d+))?$/.exec(e.quranRef ?? '')
    if (!m) continue
    const [s, from, to] = [Number(m[1]), Number(m[2]), Number(m[3] ?? m[2])]
    if (to - from > 2) continue
    const d = await surah(s)
    const rows = []
    for (let a = from; a <= to; a++) {
      const v = d.ayat.find((x) => x.nomorAyat === a)
      if (!v?.teksArab || !v?.teksIndonesia) throw new Error(`Ayat ${s}:${a} (tema ${t} hari ${e.day}) tidak ditemukan`)
      rows.push({ ref: `${s}:${a}`, surah: d.namaLatin, ayah: a, arabic: v.teksArab.trim(), translation: v.teksIndonesia.trim() })
    }
    items[`${t}-${e.day}`] = rows
  }
}
writeFileSync(path.join(OUT, 'majelis-verses.json'), JSON.stringify({ ...meta, items }, null, 2) + '\n', 'utf8')
console.log(`Ayat kisah Majelis: ${Object.keys(items).length} kisah, ${Object.values(items).flat().length} ayat`)

// Nama surah beraksara Arab untuk tampilan (tracker Qur'an): modul kecil yang bisa diimpor klien.
const TS = path.resolve(OUT, '../../src/lib/quran/surah-names.ts')
mkdirSync(path.dirname(TS), { recursive: true })
writeFileSync(
  TS,
  `// DIBUAT OTOMATIS oleh scripts/fetch-quran.mjs dari ${API}/surat. Jangan diubah manual.\n` +
    `/** Nama surah beraksara Arab, indeks = nomor surah (1–114). */\n` +
    `export const SURAH_ARABIC: readonly string[] = ${JSON.stringify(['', ...surahs.map((s) => s.arabic)])}\n`,
  'utf8',
)
console.log(`Tersimpan: ${Object.values(themes).flat().length} ayat untuk 12 tema, ${surahs.length} surah → ${OUT}`)
