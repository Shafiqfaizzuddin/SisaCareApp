export type Language = 'ms' | 'en'
import wasteNamesMs from '../../../../ai/config/waste_labels_ms.json'
import wasteGuidanceMs from '../../../../ai/config/waste_guidance_ms.json'

const STORAGE_KEY = 'sisacare-language'

export function readLanguage(): Language {
  try { return window.localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'ms' }
  catch { return 'ms' }
}

export function applyLanguage(language: Language): void {
  document.documentElement.lang = language
  document.title = language === 'ms' ? 'SisaCare.AI | Aduan Sisa Komuniti' : 'SisaCare.AI | Community Waste Reporting'
  try { window.localStorage.setItem(STORAGE_KEY, language) }
  catch { /* The selected language still works for this page. */ }
}

export function formatDate(value: string | number | Date, language: Language, options?: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(language === 'ms' ? 'ms-MY' : 'en-MY', {
    timeZone: 'Asia/Kuala_Lumpur', dateStyle: 'medium', timeStyle: 'short', ...options,
  }).format(new Date(value))
}

export const categoryLabels: Record<string, { ms: string; en: string }> = {
  'Recyclable Waste': { ms: 'Sisa Boleh Kitar Semula', en: 'Recyclable Waste' },
  'Non-Recyclable Waste': { ms: 'Sisa Tidak Boleh Kitar Semula', en: 'Non-Recyclable Waste' },
  'Bulky Waste': { ms: 'Sisa Pukal', en: 'Bulky Waste' },
  'Hazardous Waste': { ms: 'Sisa Perlu Pengendalian Khas', en: 'Hazardous Waste' },
  'Needs Confirmation': { ms: 'Perlu Penilaian', en: 'Needs Confirmation' },
  'household': { ms: 'Sisa isi rumah', en: 'Household waste' },
  'recyclable': { ms: 'Bahan boleh kitar semula', en: 'Recyclable materials' },
  'construction_debris': { ms: 'Sisa pembinaan', en: 'Construction debris' },
  'other': { ms: 'Lain-lain', en: 'Other' },
  'Household waste': { ms: 'Sisa isi rumah', en: 'Household waste' },
  'Recyclable materials': { ms: 'Bahan boleh kitar semula', en: 'Recyclable materials' },
  'Construction debris': { ms: 'Sisa pembinaan', en: 'Construction debris' },
  'Other': { ms: 'Lain-lain', en: 'Other' },
}

export function categoryLabel(value: string, language: Language): string {
  return categoryLabels[value]?.[language] ?? value
}

export function wasteName(value: string, language: Language): string {
  return language === 'ms' ? (wasteNamesMs as Record<string, string>)[value] ?? value : value
}

export function wasteGuidance(value: string, language: Language): string {
  return language === 'ms'
    ? (wasteGuidanceMs as Record<string, string>)[value] ?? 'Minta petugas menilai cara pengendalian yang sesuai.'
    : value
}

const ruleQuestionsMs: Record<string, string> = {
  'Confirm the specific plastic material and local disposal route.': 'Semak jenis plastik dan kaedah pelupusan setempat.',
  'Is this item discarded waste rather than in ordinary use?': 'Adakah item ini telah dibuang dan bukan sedang digunakan?',
  'Is this ordinary food or beverage packaging, or an aerosol or chemical container?': 'Adakah ini pembungkus makanan atau minuman biasa, atau bekas aerosol atau bahan kimia?',
  'What material is this container made from, and what did it contain if known?': 'Apakah bahan bekas ini dan kandungannya, jika diketahui?',
  'Confirm the packaging material, condition and supported local disposal stream.': 'Semak bahan pembungkus, keadaannya dan kaedah pelupusan setempat.',
  'What material is the bottle made from?': 'Apakah bahan botol ini?',
  'Did this item contain chemicals or another hazardous substance?': 'Adakah item ini mengandungi bahan kimia atau bahan lain yang memerlukan pengendalian khas?',
  'Is the bottle empty and clean?': 'Adakah botol ini kosong dan bersih?',
}

export function ruleQuestion(value: string, language: Language): string {
  return language === 'ms' ? ruleQuestionsMs[value] ?? value : value
}

const reportStatusesMs: Record<string, string> = {
  submitted: 'Dilaporkan', verified: 'Disahkan', assigned: 'Ditugaskan',
  pending_verification: 'Menunggu pengesahan', processing: 'Sedang diproses',
  in_progress: 'Dalam tindakan', completed: 'Selesai', resolved: 'Diselesaikan', rejected: 'Ditolak',
}

export function reportStatusLabel(value: string, language: Language): string {
  return language === 'ms' ? reportStatusesMs[value] ?? value.replaceAll('_', ' ') : value.replaceAll('_', ' ')
}

const deliveryStatusesMs: Record<string, string> = {
  queued: 'Dalam giliran', retrying: 'Sedang dicuba lagi', sent: 'Dihantar', failed: 'Gagal',
}

export function deliveryStatusLabel(value: string, language: Language): string {
  return language === 'ms' ? deliveryStatusesMs[value] ?? value : value
}
