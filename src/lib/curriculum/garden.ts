// Kebun keluarga antarpekan (fungsi murni, teruji): satu pohon per pekan (Senin–Ahad).
// Tidak ada pohon yang "mati": pekan yang sepi tetap berupa tunas, bukan kosong.
import { addDays, weekday } from './core'

export const GARDEN_WEEKS = 12
/** Langkah baik sepekan yang membuat tajuk pohon penuh. */
export const FULL_WEEK_STEPS = 60

export const weekStartOf = (date: string) => addDays(date, -((weekday(date) + 6) % 7))

export type DayLog = { date: string; steps: number; majelis: boolean }
export type GardenWeek = { start: string; steps: number; majelis: number; current: boolean }

/**
 * Ringkas catatan harian menjadi pohon per pekan, dari pekan `since` (atau paling lama GARDEN_WEEKS
 * pekan terakhir) sampai pekan berjalan. Pekan tanpa catatan tetap muncul dengan 0 langkah.
 */
export function gardenWeeks(logs: DayLog[], today: string, since: string, n = GARDEN_WEEKS): GardenWeek[] {
  const cur = weekStartOf(today)
  const first = weekStartOf(since)
  const by = new Map<string, { steps: number; majelis: number }>()
  for (const l of logs) {
    const w = weekStartOf(l.date)
    const x = by.get(w) ?? { steps: 0, majelis: 0 }
    x.steps += l.steps
    if (l.majelis) x.majelis++
    by.set(w, x)
  }
  const out: GardenWeek[] = []
  for (let i = n - 1; i >= 0; i--) {
    const start = addDays(cur, -7 * i)
    if (start < first) continue
    out.push({ start, steps: by.get(start)?.steps ?? 0, majelis: by.get(start)?.majelis ?? 0, current: start === cur })
  }
  return out
}

/** Ukuran pohon pekan: 0 tunas · 1 kecil · 2 sedang · 3 rindang. */
export const treeSize = (steps: number) => (steps <= 0 ? 0 : steps < FULL_WEEK_STEPS / 4 ? 1 : steps < FULL_WEEK_STEPS * 0.75 ? 2 : 3)
