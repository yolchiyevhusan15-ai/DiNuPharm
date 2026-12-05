import { EmptyState, LinkButton } from '../components/ui'
import { tr } from '../lib/i18n'

export default function NotFound() {
  return (
    <EmptyState title={tr('Page not found')} action={<LinkButton to="/" variant="primary">{tr('Go to the dashboard')}</LinkButton>}>
      {tr('The address does not match any page of the platform.')}
    </EmptyState>
  )
}
