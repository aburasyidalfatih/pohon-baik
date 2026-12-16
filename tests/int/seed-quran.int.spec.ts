// @vitest-environment node
// Penjaga data seed: ayat tema, ayat kisah, dan poin cerita Majelis Malam harus lengkap dan konsisten.
// Tidak memeriksa kebenaran isi (itu tugas peninjau), hanya bentuk dan kelengkapannya.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { SURAH_ARABIC } from '@/lib/quran/surah-names'

const SEED = path.resolve(__dirname, '../../seed')
const read = <T>(f: string) => JSON.parse(fs.readFileSync(path.join(SEED, f), 'utf8')) as T
type Verse = { ref: string; surah: string; arabic: string; translation: string }
type Point = { day: number; points: string[]; quranRef: string | null; check: boolean; note: string }
const ARABIC = /[؀-ۿ]/
const okVerse = (v: Verse) => /^\d+:\d+$/.test(v.ref) && ARABIC.test(v.arabic) && !ARABIC.test(v.translation) && v.translation.length > 10 && !!v.surah

describe('seed ayat dan poin cerita', () => {
  it('12 tema punya ayat berteks Arab dan terjemahan, dengan sumber tercantum', () => {
    const t = read<{ source: string; themes: Record<string, Verse[]> }>('quran/theme-verses.json')
    expect(t.source).toMatch(/Kemenag/)
    expect(Object.keys(t.themes)).toHaveLength(12)
    for (const list of Object.values(t.themes)) {
      expect(list.length).toBeGreaterThan(0)
      for (const v of list) expect(okVerse(v), v.ref).toBe(true)
    }
    // Al-Fatihah utuh 7 ayat.
    expect(t.themes['1'].map((v) => v.ref)).toEqual(['1:1', '1:2', '1:3', '1:4', '1:5', '1:6', '1:7'])
  })

  it('nama 114 surah beraksara Arab tersedia', () => {
    expect(SURAH_ARABIC).toHaveLength(115)
    for (let n = 1; n <= 114; n++) expect(ARABIC.test(SURAH_ARABIC[n]), String(n)).toBe(true)
  })

  it('336 Majelis punya 3–4 poin cerita tanpa teks Arab yang diketik', () => {
    for (let t = 1; t <= 12; t++) {
      const list = read<Point[]>(`majelis-points/tema-${String(t).padStart(2, '0')}.json`)
      expect(list.map((e) => e.day)).toEqual(Array.from({ length: 28 }, (_, i) => i + 1))
      for (const e of list) {
        expect(e.points.length, `tema ${t} hari ${e.day}`).toBeGreaterThanOrEqual(3)
        expect(e.points.length).toBeLessThanOrEqual(4)
        for (const p of e.points) {
          expect(p.length).toBeLessThanOrEqual(170)
          expect(ARABIC.test(p.replace(/ﷺ/g, ''))).toBe(false)
        }
        if (e.quranRef) expect(e.quranRef).toMatch(/^\d+:\d+(-\d+)?$/)
      }
    }
  })

  it('ayat kisah hanya untuk kisah yang merujuk ayat, maksimal 3 ayat, dan cocok dengan rujukannya', () => {
    const mv = read<{ items: Record<string, Verse[]> }>('quran/majelis-verses.json')
    for (const [key, verses] of Object.entries(mv.items)) {
      const [t, day] = key.split('-').map(Number)
      const e = read<Point[]>(`majelis-points/tema-${String(t).padStart(2, '0')}.json`)[day - 1]
      const m = /^(\d+):(\d+)(?:-(\d+))?$/.exec(e.quranRef ?? '')!
      expect(m, key).toBeTruthy()
      expect(verses.length).toBeLessThanOrEqual(3)
      expect(verses[0].ref).toBe(`${m[1]}:${m[2]}`)
      for (const v of verses) expect(okVerse(v), `${key} ${v.ref}`).toBe(true)
    }
  })
})
