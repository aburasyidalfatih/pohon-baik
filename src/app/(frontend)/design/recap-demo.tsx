'use client'

import { FeedbackProvider } from '@/components/pb/feedback'
import { WeekRecapCard } from '@/components/pb/week-recap'

/** Contoh kartu rangkuman pekanan (di aplikasi hanya tampil Jumat–Ahad). */
export function RecapDemo() {
  return (
    <FeedbackProvider>
      <WeekRecapCard
        family="Keluarga Contoh"
        recap={{ from: '2026-12-14', to: '2026-12-18', days: 5, steps: 42, majelis: 4, murajaah: 6, setoran: 1, moments: 3, targets: 1 }}
        onOpenGarden={() => {}}
      />
    </FeedbackProvider>
  )
}
