import { useState } from 'react'
import { SettingsNav } from '../components/settings/SettingsNav'
import type { SettingsSectionId } from '../components/settings/SettingsNav'
import { ProfileSection } from '../components/settings/ProfileSection'
import { RecordingPreferences } from '../components/settings/RecordingPreferences'
import { MicrophonePreferences } from '../components/settings/MicrophonePreferences'
import { AiPreferences } from '../components/settings/AiPreferences'
import { AccountSection } from '../components/settings/AccountSection'
import { PageHeader } from '../components/layout/PageHeader'

export function SettingsPage() {
  const [section, setSection] = useState<SettingsSectionId>('profile')

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Manage your profile, recording defaults, and the way Meetly writes for you."
      />

      <div className="grid items-start gap-5 lg:grid-cols-[228px_minmax(0,1fr)]">
        <SettingsNav active={section} onChange={setSection} />
        <div key={section} className="min-w-0 animate-fade-in">
          {section === 'profile' ? <ProfileSection /> : null}
          {section === 'recording' ? <RecordingPreferences /> : null}
          {section === 'microphone' ? <MicrophonePreferences /> : null}
          {section === 'ai' ? <AiPreferences /> : null}
          {section === 'account' ? <AccountSection /> : null}
        </div>
      </div>
    </div>
  )
}
