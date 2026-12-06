import type { AdminReportDetail, CampusWasteCategory } from '../../types'
import type { Language } from '../language/language'
import { categoryLabel, formatDate, wasteName } from '../language/language'

export interface MunicipalIntake {
  submittedAt: string
  location: string
  state: string | null
  coordinates: string | null
  waste: string[]
  categories: string[]
  uncertainty: boolean
}

/** A read-only intake view of saved report facts; it makes no dispatch or legal finding. */
export function municipalIntake(report: AdminReportDetail, language: Language): MunicipalIntake {
  const groups = report.groupedReportItems
  const items = groups.length > 0
    ? groups.map(group => ({ name: group.display_name, category: group.category,
      uncertain: Boolean(group.uncertainty_reason) || group.category === null }))
    : report.confirmedItems.map(item => ({ name: item.name, category: item.category,
      uncertain: item.category === null }))
  const distinct = <T,>(values: T[]) => [...new Set(values)]
  const categories = distinct(items.map(item => item.category).filter((value): value is CampusWasteCategory => value !== null))
  return {
    submittedAt: formatDate(report.createdAt, language),
    location: report.reportLocation?.address || report.location,
    state: report.reportLocation?.state || null,
    coordinates: report.reportLocation
      ? `${report.reportLocation.latitude.toFixed(6)}, ${report.reportLocation.longitude.toFixed(6)}` : null,
    waste: distinct(items.map(item => wasteName(item.name, language))),
    categories: categories.map(category => categoryLabel(category, language)),
    uncertainty: items.some(item => item.uncertain),
  }
}
