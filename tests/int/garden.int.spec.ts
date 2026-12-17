// @vitest-environment node
// Kebun antarpekan dan rangkuman pekanan. Bagian rangkuman membutuhkan PostgreSQL lokal.
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { addDays, localNow } from '@/lib/curriculum/core'
import { gardenWeeks, treeSize, weekStartOf } from '@/lib/curriculum/garden'
import { weekRecap } from '@/lib/server/recap'
import config from '@/payload.config'
import type { Child, Family, Parent } from '@/payload-types'

describe('kebun antarpekan', () => {
  it('pekan dimulai hari Senin', () => {
    expect(weekStartOf('2026-12-17')).toBe('2026-12-14') // Kamis → Senin
    expect(weekStartOf('2026-12-14')).toBe('2026-12-14')
    expect(weekStartOf('2026-12-20')).toBe('2026-12-14') // Ahad masih pekan yang sama
  })

  it('satu pohon per pekan; pekan sepi tetap ada sebagai tunas', () => {
    const logs = [
      { date: '2026-12-01', steps: 10, majelis: true },
      { date: '2026-12-03', steps: 8, majelis: false },
      { date: '2026-12-16', steps: 5, majelis: true },
    ]
    const w = gardenWeeks(logs, '2026-12-17', '2026-11-25')
    expect(w.map((x) => x.start)).toEqual(['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14'])
    expect(w.map((x) => x.steps)).toEqual([0, 18, 0, 5])
    expect(w.map((x) => x.majelis)).toEqual([0, 1, 0, 1])
    expect(w.map((x) => x.current)).toEqual([false, false, false, true])
  })

  it('paling banyak 12 pekan terakhir', () => {
    expect(gardenWeeks([], '2026-12-17', '2025-01-01')).toHaveLength(12)
  })

  it('ukuran pohon naik bertahap, tidak pernah hilang', () => {
    expect([0, 1, 14, 15, 44, 45, 300].map(treeSize)).toEqual([0, 1, 1, 2, 2, 3, 3])
  })
})

describe('rangkuman pekanan', () => {
  let payload: Payload
  const tag = `g${Date.now()}`
  const today = localNow(7).date
  const from = weekStartOf(today)
  let parent: Parent & { collection: 'parents' }
  let family: Family
  let child: Child

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    const p = (await payload.create({ collection: 'parents', data: { name: 'Uji', email: `kebun-${tag}@uji.test`, password: 'rahasia-uji-123' } })) as Parent
    parent = { ...p, collection: 'parents' }
    family = (await payload.create({ collection: 'families', data: { name: 'K Kebun', members: [{ parent: p.id, role: 'owner' }], city: 'jakarta', themeStart: today, themeOffset: 0 } })) as Family
    child = (await payload.create({ collection: 'children', data: { family: family.id, name: 'Kamil', dob: '2020-01-01' } })) as Child
    const mk = (collection: 'dailyLogs' | 'moments' | 'quranEntries', data: Record<string, unknown>) => payload.create({ collection, data: { family: family.id, ...data } } as never)
    await mk('dailyLogs', { child: child.id, date: today, done: ['a', 'b', 'q-due'] })
    await mk('dailyLogs', { date: today, done: ['majelis'] })
    await mk('dailyLogs', { child: child.id, date: addDays(from, -1), done: ['pekan-lalu'] }) // di luar pekan ini
    await mk('moments', { child: child.id, date: today, category: 'bisa', source: 'target', milestoneKey: 't-b5-0', text: 'Tercapai' })
    await mk('moments', { child: child.id, date: today, category: 'lucu', source: 'manual', text: 'Lucu' })
    await mk('moments', { child: child.id, date: today, category: 'syukur', source: 'majelis', text: 'Syukur' }) // tidak dihitung
    await mk('quranEntries', { child: child.id, label: 'An-Nas', base: today, done: [] })
  })

  afterAll(async () => {
    for (const c of ['dailyLogs', 'moments', 'quranEntries', 'children'] as const) await payload.delete({ collection: c, where: { family: { equals: family.id } } })
    await payload.delete({ collection: 'families', id: family.id })
    await payload.delete({ collection: 'parents', id: parent.id })
  })

  it('hanya menghitung pekan berjalan dan yang sudah dilakukan', async () => {
    const r = await weekRecap({ parent, family, children: [child] }, today)
    expect(r).toMatchObject({ from, to: today, days: 1, steps: 4, majelis: 1, murajaah: 1, setoran: 1, moments: 2, targets: 1 })
  })
})
