// Pohon Baik gratis untuk semua keluarga. Pengembangannya didukung donasi sukarela berapa pun.
// Fungsi murni tanpa akses database, dipakai server, tampilan, dan uji.

/** Batas bawah agar biaya transaksi gerbang bayar tidak menghabiskan donasi. */
export const MIN_DONATION = 5_000
/** Batas atas per transaksi (pencegah salah ketik); donasi lebih besar bisa dipecah atau lewat tim. */
export const MAX_DONATION = 50_000_000
/** Pilihan cepat di layar donasi. Tidak ada yang dipilih otomatis. */
export const DONATION_PRESETS = [10_000, 25_000, 50_000, 100_000] as const
export const MESSAGE_MAX = 300

/** Ubah isian bebas ("25.000", "Rp 25rb", "25000") menjadi rupiah bulat, atau null bila tidak terbaca. */
export function parseAmount(input: string | number): number | null {
  if (typeof input === 'number') return Number.isFinite(input) ? Math.round(input) : null
  const s = input.toLowerCase().replace(/rp|\s/g, '')
  const m = s.match(/^(\d[\d.,]*)(rb|ribu|k|jt|juta)?$/)
  if (!m) return null
  const unit = m[2] ? (/^(jt|juta)$/.test(m[2]) ? 1_000_000 : 1_000) : 1
  // Dengan satuan, koma/titik dianggap desimal ("2,5jt"); tanpa satuan, titik/koma adalah pemisah ribuan.
  const n = unit > 1 ? Number(m[1].replace(',', '.')) : Number(m[1].replace(/[.,]/g, ''))
  return Number.isFinite(n) ? Math.round(n * unit) : null
}

export function amountError(n: number | null): string | null {
  if (n === null || !Number.isInteger(n)) return 'Tulis jumlah dalam rupiah, misalnya 20000'
  if (n < MIN_DONATION) return `Minimal ${rupiah(MIN_DONATION)}`
  if (n > MAX_DONATION) return `Maksimal ${rupiah(MAX_DONATION)} per transaksi`
  return null
}

export const rupiah = (n: number) => `Rp${n.toLocaleString('id-ID')}`
