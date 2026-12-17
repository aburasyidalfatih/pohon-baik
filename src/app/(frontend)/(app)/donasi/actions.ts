'use server'

import { revalidatePath } from 'next/cache'
import { createDonation, settleDonation, simulationAllowed } from '@/lib/server/donation'
import { getFamily, getParent, payloadClient } from '@/lib/server/payload'

// Galat dikembalikan sebagai nilai (bukan throw) agar pesannya tetap terbaca di production.
type Result = { url?: string; error?: string }

async function session() {
  const [parent, ctx] = await Promise.all([getParent(), getFamily()])
  if (!parent || !ctx) return null
  return { parent, family: ctx.family }
}

export async function startDonation(amount: string, message: string): Promise<Result> {
  const s = await session()
  if (!s) return { error: 'Sesi berakhir, silakan masuk lagi' }
  try {
    return { url: await createDonation(s, { amount, message }) }
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Donasi belum bisa dimulai. Coba lagi sebentar lagi.' }
  }
}

/** Hanya pengembangan lokal tanpa kunci Midtrans: tandai donasi sendiri diterima/gagal. */
export async function simulateDonation(donationId: string, outcome: 'paid' | 'failed'): Promise<Result> {
  if (!simulationAllowed()) return { error: 'Simulasi tidak tersedia' }
  const s = await session()
  if (!s) return { error: 'Sesi berakhir, silakan masuk lagi' }
  const payload = await payloadClient()
  const own = await payload.find({
    collection: 'donations',
    where: { and: [{ donationId: { equals: donationId } }, { family: { equals: s.family.id } }, { gateway: { equals: 'simulasi' } }] },
    limit: 1, depth: 0, overrideAccess: false, user: s.parent,
  })
  if (!own.docs[0]) return { error: 'Donasi tidak ditemukan' }
  await settleDonation(donationId, outcome, { amount: own.docs[0].amount, paymentType: 'simulasi' })
  for (const p of ['/donasi', '/keluarga']) revalidatePath(p)
  return { url: `/donasi?id=${encodeURIComponent(donationId)}` }
}
