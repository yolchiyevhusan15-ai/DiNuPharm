import { useNavigate } from 'react-router'
import { Badge, Button, Card, DefinitionList, EmptyState, LinkButton, Loading, PageHeader, SectionTitle, useToast } from '../components/ui'
import { canCurate, useAuth } from '../lib/auth'
import { useData } from '../lib/data'
import { resetDemoData } from '../lib/repo'
import { tr } from '../lib/i18n'

const ROLE_TEXT = {
  viewer: tr('You can read every published record and export references.'),
  curator: tr('You can draft and edit records and submit them for review.'),
  admin: tr('You can approve, publish and archive records and assign roles.'),
}

export default function Account() {
  const { user, loading, mode, signOut } = useAuth()
  const { reload } = useData()
  const navigate = useNavigate()
  const toast = useToast()
  if (loading) return <Loading label={tr('Loading your account')} />
  if (!user)
    return (
      <>
        <PageHeader eyebrow={tr('Account')} title={tr('You are not signed in')} />
        <EmptyState title={tr('Sign in to see your account')} action={<LinkButton to="/login?next=/account" variant="primary">{tr('Sign in')}</LinkButton>}>
          {tr('Reading the database does not require an account.')}
        </EmptyState>
      </>
    )
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader eyebrow={tr('Account')} title={tr('Your account')} />
      <Card>
        <DefinitionList
          items={[
            { term: tr('Email'), value: user.email },
            {
              term: tr('Role'),
              value: (
                <span className="flex flex-wrap items-center gap-2">
                  <Badge tone="green">{user.role === 'admin' ? tr('Administrator') : user.role === 'curator' ? tr('Curator') : tr('Viewer')}</Badge>
                  <span className="text-subtle">{ROLE_TEXT[user.role]}</span>
                </span>
              ),
            },
            { term: tr('Data back end'), value: mode === 'demo' ? tr('Demo data stored in this browser') : 'Supabase (PostgreSQL)' },
          ]}
        />
        <div className="mt-5 flex flex-wrap gap-2">
          {canCurate(user) && (
            <LinkButton to="/admin" variant="primary">
              {tr('Open the curation workspace')}
            </LinkButton>
          )}
          <Button
            onClick={async () => {
              await signOut()
              toast.success(tr('Signed out.'))
              navigate('/')
            }}
          >
            {tr('Sign out')}
          </Button>
        </div>
      </Card>
      {mode === 'demo' && (
        <Card>
          <SectionTitle hint={tr('Removes every edit and revision made in this browser and restores the curated seed data')}>{tr('Reset demo data')}</SectionTitle>
          <Button
            variant="danger"
            onClick={async () => {
              resetDemoData()
              await reload()
              toast.success(tr('Demo data restored to the curated seed.'))
            }}
          >
            {tr('Reset demo data')}
          </Button>
        </Card>
      )}
    </div>
  )
}
