import { notFound, redirect } from 'next/navigation'
import { PageHeader } from '@/components/pb/ui'
import { Card } from '@/components/ui/primitives'
import { rupiah } from '@/lib/donation/rules'
import { simulationAllowed } from '@/lib/server/donation'
import { getFamily, getParent, payloadClient } from '@/lib/server/payload'
import { SimulasiButtons } from './buttons'

export const metadata = { title: 'Simulasi pembayaran' }

/** Pengganti halaman Midtrans saat pengembangan lokal (tanpa MIDTRANS_SERVER_KEY). Tidak ada di production. */
export default async function SimulasiPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  if (!simulationAllowed()) notFound()
  const [parent, ctx] = await Promise.all([getParent(), getFamily()])
  if (!parent || !ctx) redirect('/masuk')
  const { id } = await searchParams
  const payload = await payloadClient()
  const d = id
    ? (await payload.find({ collection: 'donations', where: { and: [{ donationId: { equals: id } }, { family: { equals: ctx.family.id } }] }, limit: 1, depth: 0, overrideAccess: false, user: parent })).docs[0]
    : null
  if (!d) notFound()
  return (
    <>
      <PageHeader title="Simulasi bayar" subtitle="Hanya untuk pengembangan lokal" />
      <Card tone="warn">
        <p className="text-[0.9375rem]">Kunci Midtrans belum diisi, jadi pembayaran disimulasikan. Di server production halaman ini tidak ada.</p>
      </Card>
      <Card>
        <p className="text-sm text-ink-2">Donasi {d.donationId}</p>
        <p className="mt-1 text-2xl font-bold tabular-nums">{rupiah(d.amount)}</p>
        {d.message && <p className="mt-1 text-sm text-ink-2">“{d.message}”</p>}
        <p className="mt-1 text-sm text-ink-2">Status: {d.status}</p>
      </Card>
      {d.status === 'pending' && <SimulasiButtons donationId={d.donationId} />}
    </>
  )
}
