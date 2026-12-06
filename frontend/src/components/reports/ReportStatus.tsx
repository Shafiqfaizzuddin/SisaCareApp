import type { ReportStatus as ReportStatusValue } from '../../types'
import { useLanguage } from '../../features/language/LanguageProvider'
import { reportStatusLabel } from '../../features/language/language'

const labels: Record<ReportStatusValue, string> = {
  submitted: 'Reported',
  verified: 'Verified',
  assigned: 'Assigned',
  pending_verification: 'Pending verification',
  processing: 'Processing',
  in_progress: 'In progress',
  completed: 'Completed',
  resolved: 'Resolved',
  rejected: 'Rejected',
}

interface ReportStatusProps {
  status: ReportStatusValue
}

export function ReportStatus({ status }: ReportStatusProps) {
  const { language } = useLanguage()
  return (
    <span className={`status status--${status}`}>
      <span className="status__dot" aria-hidden="true" />
      {language === 'ms' ? reportStatusLabel(status, language) : labels[status]}
    </span>
  )
}
