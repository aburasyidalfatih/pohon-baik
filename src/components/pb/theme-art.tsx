import { Apple, CloudLightning, Coins, Compass, Flower2, Hammer, HeartHandshake, HeartPulse, Landmark, Network, PenLine, Users, type LucideIcon } from 'lucide-react'
import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'

// Identitas visual 12 tema: satu ikon dan satu rona per tema (urutan = urutan tema 1–12),
// supaya tiap tema dikenali sekilas di kartu, kalender, dan Hari ini.
const ART: { icon: LucideIcon; hue: number }[] = [
  { icon: Compass, hue: 150 }, // Pembuka: Diri & Tujuan
  { icon: PenLine, hue: 215 }, // Membaca & Menulis
  { icon: HeartPulse, hue: 350 }, // Tubuh Manusia
  { icon: Apple, hue: 25 }, // Makanan Halal-Thayyib
  { icon: CloudLightning, hue: 200 }, // Cuaca & Bencana
  { icon: Flower2, hue: 95 }, // Alam & Ekosistem
  { icon: Hammer, hue: 30 }, // Teknologi & Material
  { icon: Network, hue: 265 }, // Jaringan & Dunia Digital
  { icon: Coins, hue: 45 }, // Ekonomi & Muamalah
  { icon: Users, hue: 185 }, // Masyarakat & Kepemimpinan
  { icon: Landmark, hue: 285 }, // Sejarah, Identitas & Ujian
  { icon: HeartHandshake, hue: 330 }, // Hikmah & Keluarga
]

const art = (order: number) => ART[(Math.max(1, order) - 1) % ART.length]

/** Latar kartu bernuansa rona tema; bercampur dengan warna permukaan sehingga aman di mode terang dan gelap. */
export const themeTint = (order: number): CSSProperties => {
  const h = art(order).hue
  return { background: `linear-gradient(135deg, color-mix(in oklab, hsl(${h} 70% 50%) 16%, var(--surface)), var(--surface) 70%)` }
}

/** Lencana ikon tema. */
export function ThemeBadge({ order, size = 44, className }: { order: number; size?: number; className?: string }) {
  const { icon: Icon, hue } = art(order)
  return (
    <span
      aria-hidden
      className={cn('grid flex-none place-items-center rounded-[30%] text-white', className)}
      style={{ width: size, height: size, background: `hsl(${hue} 45% 38%)` }}
    >
      <Icon size={Math.round(size * 0.5)} />
    </span>
  )
}
