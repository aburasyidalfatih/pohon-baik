import type { CollectionConfig } from 'payload'
import { familyDataStaff, familyMemberWhere, staffHas } from '@/access'

/**
 * Donasi sukarela untuk pengembangan Pohon Baik. Dibuat dan diubah hanya oleh server (overrideAccess):
 * orang tua bisa membaca donasi keluarganya, tidak bisa membuat atau mengubahnya lewat API.
 * Donasi tidak membuka fitur apa pun; semua fitur gratis untuk semua keluarga.
 */
export const Donations: CollectionConfig = {
  slug: 'donations',
  labels: { singular: 'Donasi', plural: 'Donasi' },
  admin: {
    useAsTitle: 'donationId',
    group: 'Keluarga',
    defaultColumns: ['donationId', 'donorName', 'amount', 'status', 'createdAt'],
    hidden: ({ user }) => !(user?.collection === 'users' && (user as { roles?: string[] }).roles?.some((r) => r === 'admin' || r === 'dukungan')),
  },
  defaultSort: '-createdAt',
  access: {
    read: ({ req }) => familyMemberWhere(req, 'family'),
    create: ({ req }) => staffHas(req, 'admin'),
    update: ({ req }) => staffHas(req, 'admin'),
    delete: ({ req }) => staffHas(req, 'admin'),
  },
  fields: [
    { name: 'donationId', label: 'Nomor donasi', type: 'text', required: true, unique: true, index: true },
    // Tidak wajib: bila keluarga dihapus, catatan donasi tetap ada (nama tersimpan di donorName).
    { name: 'family', type: 'relationship', relationTo: 'families', index: true },
    { name: 'parent', label: 'Donatur', type: 'relationship', relationTo: 'parents' },
    { name: 'donorName', label: 'Nama donatur saat berdonasi', type: 'text', required: true },
    { name: 'amount', label: 'Jumlah (Rp)', type: 'number', required: true },
    { name: 'message', label: 'Pesan atau doa', type: 'textarea' },
    { name: 'status', label: 'Status', type: 'select', required: true, defaultValue: 'pending', index: true, options: [
      { label: 'Menunggu pembayaran', value: 'pending' },
      { label: 'Diterima', value: 'paid' },
      { label: 'Gagal/dibatalkan', value: 'failed' },
      { label: 'Kedaluwarsa', value: 'expired' },
      { label: 'Dikembalikan (refund)', value: 'refunded' },
    ] },
    { name: 'gateway', label: 'Gerbang', type: 'select', required: true, options: [
      { label: 'Midtrans', value: 'midtrans' },
      { label: 'Simulasi (pengembangan)', value: 'simulasi' },
    ] },
    { name: 'paymentUrl', label: 'Tautan pembayaran', type: 'text' },
    { name: 'paymentType', label: 'Metode', type: 'text' },
    { name: 'paidAt', label: 'Diterima pada', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'lastNotification', label: 'Notifikasi terakhir dari gerbang', type: 'json', access: { read: ({ req }) => familyDataStaff(req) }, admin: { readOnly: true } },
  ],
}
