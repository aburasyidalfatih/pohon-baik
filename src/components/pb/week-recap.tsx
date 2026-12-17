'use client'

import { BookOpen, Camera, Leaf, Moon, Share2, Target, X } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import { haptic } from '@/components/pb/celebrate'
import { useToast } from '@/components/pb/feedback'
import { Button } from '@/components/ui/primitives'
import { fmtShort } from '@/lib/format'
import type { WeekRecap } from '@/lib/server/recap'

const KEY = 'pb-recap-tutup'
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
const readClosed = () => {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}

/**
 * Kartu "Pekan ini keluarga kita…" (tampil Jumat–Ahad). Merayakan yang sudah dilakukan, tidak menagih
 * yang belum: baris bernilai nol tidak ditampilkan, dan tidak ada target atau perbandingan.
 */
export function WeekRecapCard({ recap, family, onOpenGarden }: { recap: WeekRecap; family: string; onOpenGarden: () => void }) {
  const toast = useToast()
  // Ditutup per pekan (disimpan di HP ini). Di server dianggap tertutup agar kartu tidak berkedip saat hidrasi.
  const closedWeek = useSyncExternalStore(subscribe, readClosed, () => recap.from)
  const show = closedWeek !== recap.from

  const rows = [
    { n: recap.majelis, icon: Moon, text: `${recap.majelis} malam berkumpul di Majelis Malam` },
    { n: recap.steps, icon: Leaf, text: `${recap.steps} langkah baik di ${recap.days} hari` },
    { n: recap.murajaah + recap.setoran, icon: BookOpen, text: [recap.setoran ? `${recap.setoran} setoran hafalan baru` : '', recap.murajaah ? `${recap.murajaah} kali murajaah` : ''].filter(Boolean).join(' dan ') },
    { n: recap.targets, icon: Target, text: `${recap.targets} target capaian tercapai` },
    { n: recap.moments - recap.targets, icon: Camera, text: `${recap.moments - recap.targets} momen baru tercatat` },
  ].filter((r) => r.n > 0)
  if (!show || !rows.length) return null

  const close = () => {
    haptic(5)
    try {
      localStorage.setItem(KEY, recap.from)
    } catch {
      // penyimpanan tidak tersedia: abaikan
    }
    listeners.forEach((fn) => fn())
  }

  async function share() {
    const text = `Pekan ini ${family} (${fmtShort(recap.from).slice(0, -5)}–${fmtShort(recap.to)}):\n${rows.map((r) => `• ${r.text}`).join('\n')}\nAlhamdulillah. Sedikit, tapi terus-menerus.`
    if (navigator.share) {
      try {
        await navigator.share({ text })
        return
      } catch {
        // dibatalkan: jatuh ke salin
      }
    }
    await navigator.clipboard?.writeText(text).catch(() => {})
    toast('Rangkuman disalin, siap dikirim ke pasangan', { variant: 'success' })
  }

  return (
    <section aria-label="Rangkuman pekan ini" className="relative my-3 rounded-card bg-gold-soft p-4 text-gold-ink">
      <button type="button" onClick={close} aria-label="Tutup rangkuman pekan ini" className="hit absolute top-2 right-2 grid size-9 place-items-center rounded-full active:bg-black/5">
        <X size={18} aria-hidden />
      </button>
      <p className="text-[0.75rem] font-bold tracking-[.06em] uppercase">Pekan ini keluarga kita</p>
      <ul className="mt-2 space-y-1.5">
        {rows.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-start gap-2.5 text-[0.9375rem] text-ink">
            <Icon size={17} aria-hidden className="mt-0.5 flex-none text-gold-ink" />
            {text}
          </li>
        ))}
      </ul>
      <p className="mt-2.5 text-[0.8125rem]">Alhamdulillah. Sedikit, tapi terus-menerus.</p>
      <div className="mt-3 flex gap-2">
        <Button variant="primary" size="sm" onClick={share}><Share2 size={15} aria-hidden /> Bagikan ke pasangan</Button>
        <Button variant="default" size="sm" onClick={onOpenGarden}>Lihat kebun</Button>
      </div>
    </section>
  )
}
