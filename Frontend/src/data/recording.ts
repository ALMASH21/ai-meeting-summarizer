import type { ProcessingStep } from '../types'

export const LIVE_TRANSCRIPT: Array<{ speaker: string; text: string }> = [
  {
    speaker: 'Alex Morgan',
    text: 'Let’s get started. The goal today is to align on the launch plan and leave with clear owners.',
  },
  {
    speaker: 'Priya Shah',
    text: 'Support has been tracking the top requests from the last two weeks. Summaries and action items are far ahead of everything else.',
  },
  {
    speaker: 'Marcus Lee',
    text: 'That matches the usage data. People open the summary first, then jump straight to the action items.',
  },
  {
    speaker: 'Dana Whitfield',
    text: 'From a design standpoint, the summary page should make that path obvious instead of hiding it below the transcript.',
  },
  {
    speaker: 'Alex Morgan',
    text: 'Agreed. Let’s move action items above the transcript in the next iteration.',
  },
  {
    speaker: 'Priya Shah',
    text: 'One thing to flag: onboarding still loses about a third of new accounts at the calendar connection step.',
  },
  {
    speaker: 'Marcus Lee',
    text: 'The permission flow is the problem. If a user declines the first prompt, we never ask again.',
  },
  {
    speaker: 'Dana Whitfield',
    text: 'We could show a clear recovery state instead of a silent failure. That is a small change.',
  },
  {
    speaker: 'Alex Morgan',
    text: 'Let’s ship the recovery state this sprint and keep the full redesign for next quarter.',
  },
  {
    speaker: 'Priya Shah',
    text: 'I’ll pull the support tickets so we can see exactly which error messages people hit.',
  },
  {
    speaker: 'Marcus Lee',
    text: 'Engineering can have the recovery state behind a flag by Thursday.',
  },
  {
    speaker: 'Dana Whitfield',
    text: 'I’ll share the updated mockups today so there is no ambiguity on the copy.',
  },
  {
    speaker: 'Alex Morgan',
    text: 'Good. What about the enterprise pipeline? Anything at risk this week?',
  },
  {
    speaker: 'Priya Shah',
    text: 'Acme is waiting on the security documents. Once those are out, their review should take about a week.',
  },
  {
    speaker: 'Alex Morgan',
    text: 'I’ll send those today. Anything else before we wrap?',
  },
  {
    speaker: 'Marcus Lee',
    text: 'Only the deploy freeze schedule. I’ll publish it so support knows what is shipping before December 20.',
  },
  {
    speaker: 'Dana Whitfield',
    text: 'Nothing else from design. The summary hierarchy is the only open item.',
  },
  {
    speaker: 'Alex Morgan',
    text: 'Then let’s close there. I’ll send a recap with owners and due dates this afternoon.',
  },
]

export const PROCESSING_STEPS: ProcessingStep[] = [
  {
    id: 1,
    label: 'Processing audio',
    description: 'Normalizing levels and removing background noise',
  },
  {
    id: 2,
    label: 'Generating transcript',
    description: 'Identifying speakers and aligning timestamps',
  },
  {
    id: 3,
    label: 'Analyzing meeting',
    description: 'Extracting key points, decisions, and owners',
  },
  {
    id: 4,
    label: 'Creating AI summary',
    description: 'Writing your summary and action items',
  },
]

export const MICROPHONES = [
  { id: 'mic_macbook', label: 'MacBook Pro Microphone', detail: 'Built-in · Default' },
  { id: 'mic_airpods', label: 'AirPods Pro', detail: 'Bluetooth' },
  { id: 'mic_shure', label: 'Shure MV7', detail: 'USB' },
  { id: 'mic_rode', label: 'Rode NT-USB Mini', detail: 'USB' },
]

export const RECORDING_PARTICIPANTS = [
  'Alex Morgan',
  'Priya Shah',
  'Marcus Lee',
  'Dana Whitfield',
]
