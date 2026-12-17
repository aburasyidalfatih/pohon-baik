'use client'

import { BookCheck, Check, Clock, Server, Sparkles } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'
import { useToast } from '@/components/pb/feedback'
import { PageHeader } from '@/components/pb/ui'
import { Button, Card, Field, Input, SectionLabel, Textarea } from '@/components/ui/primitives'
import { amountError, DONATION_PRESETS, MESSAGE_MAX, MIN_DONATION, parseAmount, rupiah } from '@/lib/donation/rules'
import { fmtDate } from '@/lib/format'
import type { DonationRow } from '@/lib/server/donation'
import { cn } from '@/lib/utils'
import { startDonation } from './actions'

const shortDate = (iso: string) => fmtDate(iso).split(', ')[1]
const STATUS_LABEL: Record<string, string> = { pending: 'Menunggu', paid: 'Diterima', failed: 'Gagal', expired: 'Kedaluwarsa', refunded: 'Dikembalikan' }

const USES = [
  { icon: Server, text: 'Server, penyimpanan foto momen, dan pengingat waktu shalat' },
  { icon: BookCheck, text: 'Peninjauan materi oleh ustadz dan psikolog anak' },
  { icon: Sparkles, text: 'Fitur baru dan perbaikan dari masukan orang tua' },
]

export function DonasiView({ donations, returned, canPay }: { donations: DonationRow[]; returned: { status: string; amount: number } | null; canPay: boolean }) {
  const router = useRouter()
  const toast = useToast()
  const [preset, setPreset] = useState<number | null>(null)
  const [custom, setCustom] = useState('')
  const [message, setMessage] = useState('')
  const [paying, startPaying] = useTransition()

  const amount = preset ?? (custom.trim() ? parseAmount(custom) : null)
  const customError = preset === null && custom.trim() ? amountError(amount) : null
  const valid = amount !== null && !amountError(amount)

  function donate() {
    if (!valid) return
    startPaying(async () => {
      const r = await startDonation(String(amount), message)
      if (r.error || !r.url) return toast(r.error ?? 'Donasi belum bisa dimulai.', { variant: 'error' })
      if (r.url.startsWith('/')) router.push(r.url)
      else window.location.assign(r.url)
    })
  }

  return (
    <>
      <PageHeader title="Dukung Pohon Baik" subtitle="Gratis untuk semua keluarga. Donasi sepenuhnya sukarela." />

      {returned?.status === 'paid' && (
        <Card tone="tint" role="status" className="flex items-start gap-3">
          <Check size={20} className="mt-0.5 flex-none text-brand" aria-hidden />
          <p className="text-[0.9375rem] text-brand-ink">
            <b>Jazākumullāhu khairan.</b> Donasi {rupiah(returned.amount)} sudah kami terima. Semoga menjadi amal jariyah yang terus mengalir untuk keluarga Anda.
          </p>
        </Card>
      )}
      {returned?.status === 'pending' && (
        <Card tone="gold" role="status" className="flex items-start gap-3">
          <Clock size={20} className="mt-0.5 flex-none text-gold-ink" aria-hidden />
          <p className="text-[0.9375rem] text-gold-ink">Menunggu pembayaran. Bila sudah membayar, status berubah dalam beberapa saat. <button type="button" className="font-semibold underline" onClick={() => router.refresh()}>Muat ulang</button></p>
        </Card>
      )}
      {(returned?.status === 'failed' || returned?.status === 'expired') && (
        <Card tone="warn" role="status"><p className="text-[0.9375rem]">Pembayaran belum berhasil. Tidak ada dana yang terpotong. Anda boleh mencoba lagi kapan saja.</p></Card>
      )}

      <Card>
        <p className="text-[0.9375rem] text-ink-2">
          Pohon Baik dibuat agar setiap keluarga bisa mendampingi tumbuh kembang anaknya tanpa terhalang biaya.
          Semua fitur terbuka untuk semua, berdonasi atau tidak. Bila Anda merasakan manfaatnya dan berkenan, donasi Anda dipakai untuk:
        </p>
        <ul className="mt-3 grid gap-2.5">
          {USES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-[0.9375rem]">
              <span aria-hidden className="grid size-9 flex-none place-items-center rounded-tile bg-brand-soft text-brand"><Icon size={17} /></span>
              {text}
            </li>
          ))}
        </ul>
      </Card>

      <SectionLabel>Jumlah donasi</SectionLabel>
      <div role="group" aria-label="Pilihan jumlah" className="grid grid-cols-2 gap-2">
        {DONATION_PRESETS.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={preset === n}
            onClick={() => { setPreset(preset === n ? null : n); setCustom('') }}
            className={cn(
              'pressable min-h-14 rounded-card text-[1.0625rem] font-bold tabular-nums shadow-card transition-colors',
              preset === n ? 'bg-brand text-white' : 'bg-surface text-ink',
            )}
          >
            {rupiah(n)}
          </button>
        ))}
      </div>
      <div className="mt-3">
        <Field label="Atau tulis jumlah lain" id="donasi-jumlah" error={customError ?? undefined} hint={`Berapa pun, minimal ${rupiah(MIN_DONATION)}`}>
          <Input
            id="donasi-jumlah"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Misalnya 15000"
            value={custom}
            aria-invalid={!!customError}
            onChange={(e) => { setCustom(e.target.value); setPreset(null) }}
          />
        </Field>
        <Field label="Pesan atau doa untuk tim (opsional)" id="donasi-pesan">
          <Textarea id="donasi-pesan" value={message} maxLength={MESSAGE_MAX} onChange={(e) => setMessage(e.target.value)} placeholder="Misalnya: semoga bermanfaat untuk banyak keluarga" />
        </Field>
      </div>

      <Button variant="primary" block className="mt-1" disabled={!valid || paying || !canPay} aria-busy={paying} onClick={donate}>
        {paying ? 'Membuka halaman bayar…' : valid ? `Donasi ${rupiah(amount!)}` : 'Pilih atau tulis jumlah donasi'}
      </Button>
      {!canPay && <p role="alert" className="mt-2 text-center text-sm text-danger">Donasi belum bisa diterima saat ini. Terima kasih atas niat baiknya.</p>}
      <p className="mt-2 px-1 text-[0.8125rem] text-ink-3">
        Bayar dengan QRIS, e-wallet, atau transfer bank di halaman Midtrans. Sekali bayar, tanpa tagihan berulang, dan tidak ada pengingat untuk berdonasi lagi.
      </p>

      {donations.length > 0 && (
        <>
          <SectionLabel>Riwayat donasi keluarga</SectionLabel>
          <div className="overflow-hidden rounded-card bg-surface shadow-card">
            {donations.map((d) => (
              <div key={d.donationId} className="flex min-h-14 items-center justify-between gap-3 border-b border-line px-4 py-3 last:border-b-0">
                <span className="min-w-0">
                  <b className="block text-[0.9375rem] tabular-nums">{rupiah(d.amount)}</b>
                  <span className="block text-[0.8125rem] text-ink-2">{shortDate(d.createdAt.slice(0, 10))}</span>
                </span>
                {d.paymentUrl ? (
                  <a href={d.paymentUrl} className="flex-none text-sm font-semibold text-brand-2">Lanjutkan bayar</a>
                ) : (
                  <span className={cn('flex-none rounded-md px-2 py-0.5 text-[0.75rem] font-semibold', d.status === 'paid' ? 'bg-brand-soft text-brand' : 'bg-fill text-ink-2')}>{STATUS_LABEL[d.status] ?? d.status}</span>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}
