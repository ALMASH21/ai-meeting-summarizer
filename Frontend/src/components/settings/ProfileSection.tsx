import { Camera, UserRound } from 'lucide-react'
import { SectionCard } from './Section'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Input, Label } from '../ui/Field'
import { useAuth } from '../../hooks/useAuth'
import { useToast } from '../../hooks/useToast'
import { formatDate } from '../../utils/format'

export function ProfileSection() {
  const { user } = useAuth()
  const { toast } = useToast()
  const name = user?.name ?? ''
  const email = user?.email ?? ''
  const roleLabel = user?.role === 'admin' ? 'Admin' : 'Member'

  return (
    <SectionCard
      icon={UserRound}
      title="Profile"
      description="The account details stored on the Meetly backend."
      footer={
        <>
          <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
            {user?.createdAt ? `Member since ${formatDate(user.createdAt)}` : 'Signed in'}
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              toast(
                'Profile editing is not exposed by the Meetly backend yet. Your details come from registration.',
                'info',
              )
            }
          >
            Save changes
          </Button>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-4 border-b border-line/70 px-5 py-5 sm:px-6">
        <Avatar name={name || 'Your account'} size="xl" />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-medium text-ink">{name || 'Your name'}</p>
          <p className="text-[11.5px] text-ink-muted">{email}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                toast('Photo uploads are not supported by the Meetly backend yet.', 'info')
              }
            >
              <Camera className="h-3.5 w-3.5" />
              Upload photo
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 px-5 py-5 sm:grid-cols-2 sm:px-6">
        <div>
          <Label htmlFor="profile-name" className="mb-1.5">
            Full name
          </Label>
          <Input id="profile-name" value={name} readOnly disabled />
        </div>
        <div>
          <Label htmlFor="profile-email" className="mb-1.5">
            Email
          </Label>
          <Input id="profile-email" type="email" value={email} readOnly disabled />
        </div>
        <div>
          <Label htmlFor="profile-role" className="mb-1.5">
            Role
          </Label>
          <Input id="profile-role" value={roleLabel} readOnly disabled />
        </div>
        <div>
          <Label htmlFor="profile-created" className="mb-1.5">
            Account created
          </Label>
          <Input
            id="profile-created"
            value={user?.createdAt ? formatDate(user.createdAt) : '—'}
            readOnly
            disabled
          />
        </div>
      </div>
    </SectionCard>
  )
}
