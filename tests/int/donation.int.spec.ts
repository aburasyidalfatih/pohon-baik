// Uji donasi sukarela: pembacaan jumlah, tanda tangan Midtrans, perlindungan koleksi donasi,
// dan semua fitur terbuka tanpa bayar. Bagian database membutuhkan PostgreSQL lokal (docker compose up -d).
import { getPayload, type Payload } from 'payload'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { localNow } from '@/lib/curriculum/core'
import { amountError, MAX_DONATION, MIN_DONATION, parseAmount } from '@/lib/donation/rules'
import { mapStatus, verifySignature } from '@/lib/payment/midtrans-core'
import { settleDonation } from '@/lib/server/donation'
import config from '@/payload.config'
import type { Child, Family, Parent } from '@/payload-types'

describe('jumlah donasi', () => {
  it('membaca berbagai cara menulis rupiah', () => {
    expect(parseAmount('25000')).toBe(25000)
    expect(parseAmount('25.000')).toBe(25000)
    expect(parseAmount('Rp 25.000')).toBe(25000)
    expect(parseAmount('25rb')).toBe(25000)
    expect(parseAmount('2,5jt')).toBe(2_500_000)
    expect(parseAmount('1.250.000')).toBe(1_250_000)
    expect(parseAmount('dua puluh')).toBeNull()
    expect(parseAmount('')).toBeNull()
  })

  it('batas minimal dan maksimal', () => {
    expect(amountError(MIN_DONATION)).toBeNull()
    expect(amountError(MIN_DONATION - 1)).toMatch(/Minimal/)
    expect(amountError(MAX_DONATION + 1)).toMatch(/Maksimal/)
    expect(amountError(null)).toBeTruthy()
  })
})

describe('Midtrans', () => {
  const n = { order_id: 'PB-1', status_code: '200', gross_amount: '25000.00' }
  const sig = '67eb2258ad1b65fc286f918c9696b3265ae79259a5b3831fa3b8f0313d1e0f6c4401803cb7bde8a0df11fbf1b8db62fec4cbe91def393a90241c0ec7df20258e'

  it('tanda tangan sah diterima, yang diubah ditolak', () => {
    expect(verifySignature({ ...n, signature_key: sig }, 'SB-Mid-server-uji')).toBe(true)
    expect(verifySignature({ ...n, gross_amount: '1.00', signature_key: sig }, 'SB-Mid-server-uji')).toBe(false)
    expect(verifySignature({ ...n, signature_key: sig }, 'kunci-lain')).toBe(false)
    expect(verifySignature({ ...n, signature_key: sig }, '')).toBe(false)
  })

  it('pemetaan status', () => {
    expect(mapStatus('settlement')).toBe('paid')
    expect(mapStatus('capture', 'accept')).toBe('paid')
    expect(mapStatus('capture', 'challenge')).toBe('pending')
    expect(mapStatus('pending')).toBe('pending')
    expect(mapStatus('expire')).toBe('expired')
    expect(mapStatus('deny')).toBe('failed')
    expect(mapStatus('refund')).toBe('refunded')
  })
})

describe('donasi di database', () => {
  let payload: Payload
  const tag = `d${Date.now()}`
  let parent: Parent & { collection: 'parents' }
  let family: Family
  let child: Child
  const today = localNow(7).date

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    const p = (await payload.create({ collection: 'parents', data: { name: 'Uji', email: `donasi-${tag}@uji.test`, password: 'rahasia-uji-123' } })) as Parent
    parent = { ...p, collection: 'parents' }
    family = (await payload.create({
      collection: 'families',
      data: { name: 'Keluarga Uji Donasi', members: [{ parent: p.id, role: 'owner' }], city: 'jakarta', themeStart: today, themeOffset: 0 },
    })) as Family
    child = (await payload.create({ collection: 'children', data: { family: family.id, name: 'Kamil', dob: '2020-01-01' } })) as Child
  })

  afterAll(async () => {
    await payload.delete({ collection: 'donations', where: { family: { equals: family.id } } })
    await payload.delete({ collection: 'dailyLogs', where: { family: { equals: family.id } } })
    await payload.delete({ collection: 'children', where: { family: { equals: family.id } } })
    await payload.delete({ collection: 'families', id: family.id })
    await payload.delete({ collection: 'parents', id: parent.id })
  })

  it('tanpa donasi apa pun, anak tetap bisa dicentang', async () => {
    const log = await payload.create({ collection: 'dailyLogs', data: { family: family.id, child: child.id, date: today, done: ['x'] }, user: parent, overrideAccess: false })
    expect(log.id).toBeTruthy()
  })

  it('orang tua tidak bisa membuat donasi "diterima" sendiri lewat API', async () => {
    await expect(
      payload.create({
        collection: 'donations', user: parent, overrideAccess: false,
        data: { donationId: `PB-X-${tag}`, family: family.id, donorName: 'Uji', amount: 1_000_000, status: 'paid', gateway: 'simulasi' },
      }),
    ).rejects.toThrow()
  })

  it('status diterima tidak turun lagi; jumlah harus cocok', async () => {
    const donationId = `PB-T-${tag}`
    await payload.create({
      collection: 'donations',
      data: { donationId, family: family.id, parent: parent.id, donorName: 'Uji', amount: 15000, status: 'pending', gateway: 'simulasi' },
    })
    expect((await settleDonation(donationId, 'paid', { amount: 1000 })).ok).toBe(false)
    expect(await settleDonation(donationId, 'paid', { amount: 15000 })).toEqual({ ok: true, status: 'paid' })
    await settleDonation(donationId, 'pending')
    const d = (await payload.find({ collection: 'donations', where: { donationId: { equals: donationId } } })).docs[0]
    expect(d.status).toBe('paid')
    expect(d.paidAt).toBeTruthy()
    // Orang tua bisa membaca donasi keluarganya.
    const own = await payload.find({ collection: 'donations', where: { family: { equals: family.id } }, user: parent, overrideAccess: false })
    expect(own.docs.map((x) => x.donationId)).toContain(donationId)
  })
})
