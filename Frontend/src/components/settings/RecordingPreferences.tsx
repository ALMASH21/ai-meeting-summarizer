import { useState } from 'react'
import { Video } from 'lucide-react'
import { SectionCard, SettingRow } from './Section'
import { Button } from '../ui/Button'
import { Select, Switch } from '../ui/Field'
import { useToast } from '../../hooks/useToast'

export function RecordingPreferences() {
  const { toast } = useToast()
  const [autoStart, setAutoStart] = useState(false)
  const [noiseSuppression, setNoiseSuppression] = useState(true)
  const [saveAudio, setSaveAudio] = useState(false)
  const [deleteAudio, setDeleteAudio] = useState(true)
  const [language, setLanguage] = useState('en-US')
  const [quality, setQuality] = useState('high')

  return (
    <SectionCard
      icon={Video}
      title="Recording preferences"
      description="Defaults applied whenever you start a new recording."
      footer={
        <>
          <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-faint">
            Applies to new recordings only
          </span>
          <Button size="sm" onClick={() => toast('Recording preferences saved.')}>
            Save changes
          </Button>
        </>
      }
    >
      <SettingRow
        label="Auto-start recording"
        description="Begin recording when a calendar meeting starts."
      >
        <Switch checked={autoStart} onChange={setAutoStart} label="Auto-start recording" />
      </SettingRow>

      <SettingRow
        label="Noise suppression"
        description="Filter background noise and normalize speaker levels."
      >
        <Switch
          checked={noiseSuppression}
          onChange={setNoiseSuppression}
          label="Noise suppression"
        />
      </SettingRow>

      <SettingRow
        label="Keep original audio"
        description="Store the source audio file alongside the transcript."
      >
        <Switch checked={saveAudio} onChange={setSaveAudio} label="Keep original audio" />
      </SettingRow>

      <SettingRow
        label="Delete audio after processing"
        description="Remove audio once the transcript and summary are generated."
      >
        <Switch checked={deleteAudio} onChange={setDeleteAudio} label="Delete audio after processing" />
      </SettingRow>

      <SettingRow
        label="Transcript language"
        description="Meetly transcribes and summarizes in this language."
        htmlFor="recording-language"
      >
        <Select
          id="recording-language"
          value={language}
          onChange={(event) => setLanguage(event.target.value)}
          wrapperClassName="w-[190px]"
        >
          <option value="en-US">English (US)</option>
          <option value="en-GB">English (UK)</option>
          <option value="es-ES">Spanish</option>
          <option value="fr-FR">French</option>
          <option value="de-DE">German</option>
          <option value="pt-BR">Portuguese (Brazil)</option>
        </Select>
      </SettingRow>

      <SettingRow
        label="Audio quality"
        description="Higher quality uses more bandwidth during recording."
        htmlFor="recording-quality"
      >
        <Select
          id="recording-quality"
          value={quality}
          onChange={(event) => setQuality(event.target.value)}
          wrapperClassName="w-[150px]"
        >
          <option value="standard">Standard</option>
          <option value="high">High</option>
          <option value="lossless">Lossless</option>
        </Select>
      </SettingRow>
    </SectionCard>
  )
}
