import { redirect } from 'next/navigation'
import { PageTransition } from '@/components/pb/page-transition'
import { paymentMode, recentDonations, syncPendingDonations } from '@/lib/server/donation'
import { getFamily, getParent } from '@/lib/server/payload'
import { DonasiView } from './view'

export const metadata = { title: 'Dukung Pohon Baik' }

export default async function DonasiPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const [parent, ctx] = await Promise.all([getParent(), getFamily()])
  if (!parent || !ctx) redirect('/masuk')
  const s = { parent, family: ctx.family }

  // Kembali dari halaman bayar: cocokkan status ke Midtrans dulu.
  await syncPendingDonations(s)
  const donations = await recentDonations(s)
  const { id } = await searchParams
  const returned = id ? donations.find((d) => d.donationId === id) ?? null : null

  return (
    <PageTransition>
      <DonasiView donations={donations} returned={returned ? { status: returned.status, amount: returned.amount } : null} canPay={paymentMode() !== null} />
    </PageTransition>
  )
}
