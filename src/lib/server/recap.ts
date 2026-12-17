import 'server-only'
import type { Child, Family, Parent } from '@/payload-types'
import { weekStartOf } from '@/lib/curriculum/garden'
import { FAMILY_MAJELIS } from './day'
import { payloadClient } from './payload'

type Ctx = { parent: Parent; family: Family; children: Child[] }
export type WeekRecap = {
  from: string
  to: string
  /** Hari yang ada langkah baiknya. */
  days: number
  steps: number
  majelis: number
  /** Hari-anak yang menuntaskan murajaah. */
  murajaah: number
  /** Setoran hafalan baru. */
  setoran: number
  /** Momen yang dicatat (di luar syukur Majelis). */
  moments: number
  targets: number
}

/** Rangkuman pekan berjalan (Senin s.d. hari ini): hanya menghitung yang SUDAH dilakukan. */
export async function weekRecap(ctx: Ctx, today: string): Promise<WeekRecap> {
  const from = weekStartOf(today)
  const payload = await payloadClient()
  const own = { family: { equals: ctx.family.id } }
  const user = { overrideAccess: false as const, user: ctx.parent }
  const [logs, moments, setoran] = await Promise.all([
    payload.find({ collection: 'dailyLogs', where: { and: [own, { date: { greater_than_equal: from } }, { date: { less_than_equal: today } }] }, limit: 0, pagination: false, depth: 0, select: { done: true, date: true, child: true }, ...user }),
    payload.find({ collection: 'moments', where: { and: [own, { date: { greater_than_equal: from } }, { date: { less_than_equal: today } }, { source: { not_equals: 'majelis' } }] }, limit: 0, pagination: false, depth: 0, select: { source: true }, ...user }),
    payload.count({ collection: 'quranEntries', where: { and: [own, { base: { greater_than_equal: from } }, { base: { less_than_equal: today } }] }, ...user }),
  ])
  const days = new Set<string>()
  let steps = 0, majelis = 0, murajaah = 0
  for (const l of logs.docs) {
    const done = (l.done as string[]) ?? []
    steps += done.length
    if (done.length) days.add(l.date)
    if (!l.child && done.includes(FAMILY_MAJELIS)) majelis++
    if (l.child && done.includes('q-due')) murajaah++
  }
  return {
    from, to: today, days: days.size, steps, majelis, murajaah,
    setoran: setoran.totalDocs,
    moments: moments.docs.length,
    targets: moments.docs.filter((m) => m.source === 'target').length,
  }
}
