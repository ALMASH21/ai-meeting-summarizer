import { useState } from 'react'
import { Camera, UserRound } from 'lucide-react'
import { SectionCard } from './Section'
import { Avatar } from '../ui/Avatar'
import { Button } from '../ui/Button'
import { Input, Label, Select } from '../ui/Field'
import { DEMO_USER } from '../../data/meetings'
import { useToast } from '../../hooks/useToast'

const TIMEZONES = [
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Singapore',
  'Asia/Tokyo',
]

export function ProfileSection() {
  const { toast } = useToast()
  const [name, setName] = useState(DEMO_USER.name)
  const [email, setEmail] = useState(DEMO_USER.email)
  const [jobTitle, setJobTitle] = useState('Head of Product')
  const [timezone, setTimezone] = useState(DEMO_USER.timezone)

  return (
    <SectionCard
      icon={UserRound}
      title="Profile"
      description="How you appear to teammates across Meetly."
      footer={
        <>
          <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
            Member since March 2024
          </span>
          <Button
            size="sm"
            onClick={() => toast('Profile updated.')}
            disabled={!name.trim() || !email.trim()}
          >
            Save changes
          </Button>
        </>
      }
    >
      <div className="flex flex-wrap items-center gap-4 border-b border-line/70 px-5 py-5 sm:px-6">
        <Avatar name={name || 'Alex Morgan'} size="xl" />
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-medium text-ink">{name || 'Your name'}</p>
          <p className="text-[11.5px] text-ink-muted">{jobTitle}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => toast('Photo uploads are disabled in this demo.', 'info')}
            >
              <Camera className="h-3.5 w-3.5" />
              Upload photo
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => toast('Profile photo removed.', 'info')}
            >
              Remove
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 px-5 py-5 sm:grid-cols-2 sm:px-6">
        <div>
          <Label htmlFor="profile-name" className="mb-1.5">
            Full name
          </Label>
          <Input
            id="profile-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Your name"
          />
        </div>
        <div>
          <Label htmlFor="profile-email" className="mb-1.5">
            Email
          </Label>
          <Input
            id="profile-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@company.com"
          />
        </div>
        <div>
          <Label htmlFor="profile-title" className="mb-1.5">
            Job title
          </Label>
          <Input
            id="profile-title"
            value={jobTitle}
            onChange={(event) => setJobTitle(event.target.value)}
            placeholder="Your role"
          />
        </div>
        <div>
          <Label htmlFor="profile-timezone" className="mb-1.5">
            Timezone
          </Label>
          <Select
            id="profile-timezone"
            value={timezone}
            onChange={(event) => setTimezone(event.target.value)}
          >
            {TIMEZONES.map((zone) => (
              <option key={zone} value={zone}>
                {zone.replace('_', ' ')}
              </option>
            ))}
          </Select>
        </div>
      </div>
    </SectionCard>
  )
}
