import { useNavigate } from 'react-router'
import { Badge, Button, Card, DefinitionList, EmptyState, LinkButton, Loading, PageHeader, SectionTitle, useToast } from '../components/ui'
import { canCurate, useAuth } from '../lib/auth'
import { useData } from '../lib/data'
import { resetDemoData } from '../lib/repo'

const ROLE_TEXT = {
  viewer: 'You can read every published record and export references.',
  curator: 'You can draft and edit records and submit them for review.',
  admin: 'You can approve, publish and archive records and assign roles.',
}

export default function Account() {
  const { user, loading, mode, signOut } = useAuth()
  const { reload } = useData()
  const navigate = useNavigate()
  const toast = useToast()
  if (loading) return <Loading label="Loading your account" />
  if (!user)
    return (
      <>
        <PageHeader eyebrow="Account" title="You are not signed in" />
        <EmptyState title="Sign in to see your account" action={<LinkButton to="/login?next=/account" variant="primary">Sign in</LinkButton>}>
          Reading the database does not require an account.
        </EmptyState>
      </>
    )
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader eyebrow="Account" title="Your account" />
      <Card>
        <DefinitionList
          items={[
            { term: 'Email', value: user.email },
            {
              term: 'Role',
              value: (
                <span className="flex flex-wrap items-center gap-2">
                  <Badge tone="green">{user.role === 'admin' ? 'Administrator' : user.role === 'curator' ? 'Curator' : 'Viewer'}</Badge>
                  <span className="text-subtle">{ROLE_TEXT[user.role]}</span>
                </span>
              ),
            },
            { term: 'Data back end', value: mode === 'demo' ? 'Demo data stored in this browser' : 'Supabase (PostgreSQL)' },
          ]}
        />
        <div className="mt-5 flex flex-wrap gap-2">
          {canCurate(user) && (
            <LinkButton to="/admin" variant="primary">
              Open the curation workspace
            </LinkButton>
          )}
          <Button
            onClick={async () => {
              await signOut()
              toast.success('Signed out.')
              navigate('/')
            }}
          >
            Sign out
          </Button>
        </div>
      </Card>
      {mode === 'demo' && (
        <Card>
          <SectionTitle hint="Removes every edit and revision made in this browser and restores the curated seed data">Reset demo data</SectionTitle>
          <Button
            variant="danger"
            onClick={async () => {
              resetDemoData()
              await reload()
              toast.success('Demo data restored to the curated seed.')
            }}
          >
            Reset demo data
          </Button>
        </Card>
      )}
    </div>
  )
}
