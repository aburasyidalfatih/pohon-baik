import 'server-only'
import { randomBytes } from 'node:crypto'
import { headers } from 'next/headers'
import { localNow } from '@/lib/curriculum/core'
import { amountError, MESSAGE_MAX, parseAmount } from '@/lib/donation/rules'
import { createSnapTransaction, fetchStatus, mapStatus, midtransConfigured, type OrderStatus } from '@/lib/payment/midtrans'
import type { Donation, Family, Parent } from '@/payload-types'
import { payloadClient } from './payload'

type Ctx = { parent: Parent; family: Family }

/** Simulasi hanya untuk pengembangan lokal tanpa kunci Midtrans; tidak pernah aktif di production. */
export const simulationAllowed = () => process.env.NODE_ENV !== 'production' && !midtransConfigured()
export const paymentMode = (): Donation['gateway'] | null => (midtransConfigured() ? 'midtrans' : simulationAllowed() ? 'simulasi' : null)

async function appOrigin() {
  const env = process.env.SERVER_URL || process.env.NEXT_PUBLIC_SERVER_URL
  if (env) return env.replace(/\/$/, '')
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${proto}://${host}`
}

const newDonationId = (today: string) => `PB-${today.replaceAll('-', '')}-${randomBytes(5).toString('hex').toUpperCase()}`

/** Catat donasi baru dan kembalikan alamat halaman bayar. */
export async function createDonation(ctx: Ctx, input: { amount: string | number; message?: string }): Promise<string> {
  const mode = paymentMode()
  if (!mode) throw new Error('Donasi belum bisa diterima saat ini. Terima kasih atas niat baiknya.')
  const amount = parseAmount(input.amount)
  const err = amountError(amount)
  if (err) throw new Error(err)

  const today = localNow(Number(ctx.family.tz ?? 7)).date
  const donationId = newDonationId(today)
  const message = (input.message ?? '').trim().slice(0, MESSAGE_MAX) || null

  const payload = await payloadClient()
  const doc = await payload.create({
    collection: 'donations',
    overrideAccess: true,
    data: { donationId, family: ctx.family.id, parent: ctx.parent.id, donorName: ctx.parent.name, amount: amount!, message, status: 'pending', gateway: mode },
  })

  if (mode === 'simulasi') return `/donasi/simulasi?id=${encodeURIComponent(donationId)}`

  try {
    const snap = await createSnapTransaction({
      orderId: donationId,
      amount: amount!,
      items: [{ id: 'donasi', name: 'Donasi pengembangan Pohon Baik', price: amount! }],
      customer: { name: ctx.parent.name, email: ctx.parent.email },
      finishUrl: `${await appOrigin()}/donasi?id=${encodeURIComponent(donationId)}`,
    })
    await payload.update({ collection: 'donations', id: doc.id, overrideAccess: true, data: { paymentUrl: snap.redirectUrl } })
    return snap.redirectUrl
  } catch (e) {
    console.error('[donasi] gagal membuat transaksi Midtrans', e)
    await payload.update({ collection: 'donations', id: doc.id, overrideAccess: true, data: { status: 'failed' } })
    throw new Error('Halaman pembayaran belum bisa dibuka. Coba lagi sebentar lagi.')
  }
}

const FINAL: OrderStatus[] = ['paid', 'refunded']

/** Terapkan status pembayaran ke donasi. Status "diterima" tidak turun lagi kecuali menjadi refund. */
export async function settleDonation(donationId: string, status: OrderStatus, meta: { amount?: number; paymentType?: string; notification?: unknown } = {}) {
  const payload = await payloadClient()
  const doc = (await payload.find({ collection: 'donations', where: { donationId: { equals: donationId } }, limit: 1, depth: 0, overrideAccess: true })).docs[0]
  if (!doc) return { ok: false as const, reason: 'not-found' }
  if (status === 'paid' && meta.amount !== undefined && Math.round(meta.amount) !== doc.amount) {
    console.error(`[donasi] jumlah tidak cocok untuk ${donationId}: ${meta.amount} ≠ ${doc.amount}`)
    return { ok: false as const, reason: 'amount-mismatch' }
  }
  const next: OrderStatus = FINAL.includes(doc.status as OrderStatus) && status !== 'refunded' ? (doc.status as OrderStatus) : status
  await payload.update({
    collection: 'donations',
    id: doc.id,
    overrideAccess: true,
    data: {
      status: next,
      ...(meta.paymentType ? { paymentType: meta.paymentType } : {}),
      ...(meta.notification !== undefined ? { lastNotification: meta.notification as Record<string, unknown> } : {}),
      ...(next === 'paid' && !doc.paidAt ? { paidAt: new Date().toISOString() } : {}),
    },
  })
  return { ok: true as const, status: next }
}

/** Cocokkan donasi Midtrans yang masih menunggu (24 jam terakhir) langsung ke API, untuk jaga-jaga notifikasi terlambat. */
export async function syncPendingDonations(ctx: Ctx) {
  if (!midtransConfigured()) return
  const payload = await payloadClient()
  const since = new Date(Date.now() - 24 * 3600_000).toISOString()
  const pending = await payload.find({
    collection: 'donations',
    where: { and: [{ family: { equals: ctx.family.id } }, { status: { equals: 'pending' } }, { gateway: { equals: 'midtrans' } }, { createdAt: { greater_than: since } }] },
    limit: 5, depth: 0, overrideAccess: true,
  })
  for (const d of pending.docs) {
    try {
      const st = await fetchStatus(d.donationId)
      if (st) await settleDonation(d.donationId, mapStatus(st.transaction_status, st.fraud_status), { amount: Number(st.gross_amount), paymentType: st.payment_type })
    } catch (e) {
      console.warn('[donasi] gagal mengecek status', d.donationId, e)
    }
  }
}

export type DonationRow = { donationId: string; createdAt: string; amount: number; status: string; paymentUrl: string | null }

export async function recentDonations(ctx: Ctx): Promise<DonationRow[]> {
  const payload = await payloadClient()
  const res = await payload.find({
    collection: 'donations',
    where: { family: { equals: ctx.family.id } },
    sort: '-createdAt', limit: 10, depth: 0, overrideAccess: false, user: ctx.parent,
  })
  return res.docs.map((d) => ({
    donationId: d.donationId,
    createdAt: d.createdAt,
    amount: d.amount,
    status: d.status,
    paymentUrl: d.status === 'pending' ? d.paymentUrl ?? null : null,
  }))
}

/** Sudah pernah berdonasi (diterima)? Dipakai untuk ucapan terima kasih di menu Keluarga. */
export async function hasDonated(ctx: Ctx) {
  const payload = await payloadClient()
  const res = await payload.count({ collection: 'donations', where: { and: [{ family: { equals: ctx.family.id } }, { status: { equals: 'paid' } }] }, overrideAccess: true })
  return res.totalDocs > 0
}
