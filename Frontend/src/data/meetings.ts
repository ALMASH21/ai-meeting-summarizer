import type { Meeting, Participant, TranscriptLine } from '../types'
import { isoDaysFromNow } from '../utils/format'

export const DEMO_USER = {
  name: 'Alex Morgan',
  email: 'alex@meetly.ai',
  role: 'Workspace admin',
  plan: 'Business',
  timezone: 'America/Los_Angeles',
}

interface SeedActionItem {
  task: string
  assignee: string
  dueInDays: number
  completed?: boolean
}

interface SeedMeeting {
  id: string
  title: string
  daysAgo: number
  hour: number
  minute?: number
  duration: number
  participants: string[]
  summary: string
  keyPoints: string[]
  decisions: string[]
  actionItems: SeedActionItem[]
  notes?: string
  transcript: Array<[speaker: string, text: string]>
}

function toParticipant(name: string): Participant {
  const isExternal = name.includes('(')
  return {
    id: `p_${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
    name,
    email: isExternal
      ? undefined
      : `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@meetly.ai`,
    role: isExternal ? 'External' : undefined,
  }
}

function buildTranscript(pairs: Array<[string, string]>, duration: number): TranscriptLine[] {
  const step = Math.max(18, Math.floor((duration * 0.88) / Math.max(pairs.length, 1)))
  return pairs.map(([speaker, text], index) => ({
    id: `line_${index}`,
    speaker,
    timestamp: 4 + index * step,
    text,
  }))
}

const SEEDS: SeedMeeting[] = [
  {
    id: 'mtg_roadmap_q4',
    title: 'Q4 Product Roadmap Review',
    daysAgo: 0,
    hour: 10,
    duration: 3240,
    participants: ['Alex Morgan', 'Priya Shah', 'Marcus Lee', 'Dana Whitfield'],
    summary:
      'The team aligned on the Q4 roadmap, prioritizing the summarization pipeline and a rebuild of the calendar onboarding flow. Mobile offline mode was deferred to Q1 to protect engineering capacity, and support capacity was flagged as a risk if hiring slips. Dana will circulate the final roadmap for sign-off by Friday.',
    keyPoints: [
      'Summarization latency is the top complaint in support tickets; the target is under 8 seconds at p95.',
      'Onboarding drop-off peaks at the calendar connection step, which loses 31% of new accounts.',
      'Two engineers move from integrations to the summarization pipeline for six weeks.',
      'Support is absorbing 18% more volume than last quarter with no additional headcount.',
    ],
    decisions: [
      'Ship the summarization pipeline v2 before the onboarding redesign.',
      'Defer mobile offline mode to Q1 2027.',
      'Move to a two-week roadmap review cadence.',
    ],
    actionItems: [
      { task: 'Draft and circulate the Q4 roadmap document', assignee: 'Dana Whitfield', dueInDays: 2 },
      { task: 'Scope the summarization v2 milestones with engineering', assignee: 'Marcus Lee', dueInDays: 6 },
      { task: 'Run five user interviews on calendar onboarding', assignee: 'Priya Shah', dueInDays: 8 },
      { task: 'Share the support hiring plan with finance', assignee: 'Alex Morgan', dueInDays: -2 },
    ],
    transcript: [
      ['Alex Morgan', 'Let’s start with the roadmap. We have six weeks left in the quarter and two competing priorities.'],
      ['Priya Shah', 'From support, summarization latency is still the number one complaint. Anything above ten seconds and people abandon the summary entirely.'],
      ['Marcus Lee', 'We can get p95 under eight seconds if we cache the transcript embedding step. That is roughly a two-week change.'],
      ['Dana Whitfield', 'Design has the onboarding redesign ready, but it depends on the calendar permissions rework.'],
      ['Alex Morgan', 'So the real question is whether we do both, or sequence them.'],
      ['Marcus Lee', 'Sequencing is safer. Pipeline first, then onboarding in the second half of the quarter.'],
      ['Priya Shah', 'Agreed. But if onboarding waits, we should at least fix the calendar error state. That is where people drop.'],
      ['Dana Whitfield', 'I can ship a smaller fix for the error state without the full redesign.'],
      ['Alex Morgan', 'Good. Marcus owns the pipeline milestones, Dana owns the roadmap doc. Anything on offline mode?'],
      ['Marcus Lee', 'It is a bigger lift than we scoped. I would rather push it to Q1 than half-build it.'],
      ['Alex Morgan', 'Then it is deferred. Let’s review again in two weeks.'],
    ],
  },
  {
    id: 'mtg_eng_standup',
    title: 'Weekly Engineering Standup',
    daysAgo: 1,
    hour: 9,
    minute: 30,
    duration: 1080,
    participants: ['Alex Morgan', 'Marcus Lee', 'Sofia Ramirez', 'Tom Becker'],
    summary:
      'The team reviewed platform health and the week’s delivery risks. API latency held at 420ms p95, the token refresh bug is resolved, and the flaky transcript test suite is being cleaned up ahead of the December deploy freeze. On-call rotation moves to weekly starting Monday.',
    keyPoints: [
      'API p95 latency is stable at 420ms after the cache change.',
      'The auth token refresh bug is fixed and deployed to all regions.',
      'Fourteen flaky transcript tests were quarantined to unblock merges.',
      'Deploy freeze begins December 20 and runs through January 4.',
    ],
    decisions: [
      'Freeze deploys after December 20.',
      'Rotate on-call weekly instead of biweekly.',
      'Quarantine flaky tests rather than blocking merges.',
    ],
    actionItems: [
      { task: 'Clean up the quarantined transcript tests', assignee: 'Sofia Ramirez', dueInDays: 1 },
      { task: 'Update the auth runbook for token refresh', assignee: 'Tom Becker', dueInDays: 3, completed: true },
      { task: 'Publish the December deploy freeze schedule', assignee: 'Marcus Lee', dueInDays: -1 },
    ],
    transcript: [
      ['Alex Morgan', 'Quick round. Anything blocking delivery this week?'],
      ['Marcus Lee', 'Latency is stable at 420ms p95. The token refresh fix is live in every region and error rates dropped by 60%.'],
      ['Sofia Ramirez', 'I quarantined fourteen flaky transcript tests. They were failing intermittently and blocking unrelated merges.'],
      ['Tom Becker', 'I will update the auth runbook today, but I need a second pair of eyes on the rollback steps.'],
      ['Alex Morgan', 'Sofia can review. What about the deploy freeze?'],
      ['Marcus Lee', 'Freeze starts December 20. I will publish the schedule so support knows what is shipping before then.'],
      ['Tom Becker', 'On-call is still biweekly. With the freeze coming, weekly rotation would spread the load better.'],
      ['Alex Morgan', 'Let’s switch to weekly starting Monday. Anything else?'],
      ['Sofia Ramirez', 'That is everything from me.'],
    ],
  },
  {
    id: 'mtg_acme_discovery',
    title: 'Acme Corp — Discovery Call',
    daysAgo: 2,
    hour: 14,
    duration: 2520,
    participants: ['Alex Morgan', 'Priya Shah', 'Rachel Kim (Acme Corp)', 'Daniel Osei (Acme Corp)'],
    summary:
      'Acme is evaluating Meetly for a 120-person sales organization and is primarily motivated by CRM hygiene. They need Salesforce sync, SSO, and SOC 2 Type II before signing, and budget is already approved for Q1. The next step is a technical demo with their security lead.',
    keyPoints: [
      'Acme runs a 120-seat sales organization across three regions.',
      'They use Salesforce as their system of record and HubSpot for marketing.',
      'Security requires SOC 2 Type II and SSO before procurement can proceed.',
      'They are also evaluating Fireflies and Otter.',
    ],
    decisions: [
      'Send the SOC 2 report and security questionnaire this week.',
      'Schedule a technical demo with Acme’s security lead in two weeks.',
      'Propose annual pricing with a 15% multi-year discount.',
    ],
    actionItems: [
      { task: 'Send the SOC 2 report and security questionnaire', assignee: 'Alex Morgan', dueInDays: -1 },
      { task: 'Schedule the technical demo with Acme security', assignee: 'Priya Shah', dueInDays: 5 },
      { task: 'Prepare the annual pricing proposal', assignee: 'Alex Morgan', dueInDays: 7 },
    ],
    transcript: [
      ['Alex Morgan', 'Thanks for making the time. What prompted you to look at meeting intelligence now?'],
      ['Rachel Kim (Acme Corp)', 'Our reps log maybe half their calls. The CRM is full of gaps and forecasting is unreliable.'],
      ['Priya Shah', 'So the core problem is CRM hygiene rather than note-taking?'],
      ['Daniel Osei (Acme Corp)', 'Both. Reps hate writing notes, but leadership needs structured data in Salesforce.'],
      ['Alex Morgan', 'We can push summaries, outcomes, and next steps directly into Salesforce fields.'],
      ['Rachel Kim (Acme Corp)', 'What does security look like? We need SOC 2 Type Two and SSO before procurement will even open a ticket.'],
      ['Priya Shah', 'We have SOC 2 Type Two, SAML SSO, and SCIM provisioning on the business plan.'],
      ['Daniel Osei (Acme Corp)', 'Send the report and questionnaire over. If those clear, we can do a technical demo with our security lead.'],
      ['Alex Morgan', 'Will do. And budget is already approved for Q1?'],
      ['Rachel Kim (Acme Corp)', 'Yes. If the security review is clean, we would sign before the end of January.'],
    ],
  },
  {
    id: 'mtg_design_critique',
    title: 'Design Critique — Summary Experience',
    daysAgo: 5,
    hour: 11,
    duration: 2160,
    participants: ['Alex Morgan', 'Dana Whitfield', 'Priya Shah', 'Sofia Ramirez'],
    summary:
      'The critique focused on making the summary page scannable within thirty seconds. The team agreed to lead with a three-sentence summary, collapse the full transcript by default, and move action items above decisions. A second pass will test the new hierarchy with five customers.',
    keyPoints: [
      'Users should understand the meeting outcome within 30 seconds of opening the page.',
      'The full transcript should be collapsed by default on mobile.',
      'Action items are the most requested section after the summary itself.',
      'Section spacing is inconsistent between desktop and mobile.',
    ],
    decisions: [
      'Adopt the new section order: summary, key points, action items, decisions.',
      'Collapse the transcript by default on every screen size.',
      'Run usability tests before the next release.',
    ],
    actionItems: [
      { task: 'Update the summary page mockups with the new hierarchy', assignee: 'Dana Whitfield', dueInDays: 3 },
      { task: 'Recruit five customers for usability tests', assignee: 'Priya Shah', dueInDays: -2 },
      { task: 'Audit icon usage across the summary page', assignee: 'Sofia Ramirez', dueInDays: 4, completed: true },
    ],
    transcript: [
      ['Dana Whitfield', 'The goal for this pass is simple: can someone understand the meeting in thirty seconds?'],
      ['Alex Morgan', 'Right now the transcript dominates the page. It feels like a document, not a summary.'],
      ['Priya Shah', 'Customers open the page to find two things: what happened, and what they need to do.'],
      ['Dana Whitfield', 'So the summary leads, then action items, then decisions and the transcript.'],
      ['Sofia Ramirez', 'On mobile the transcript takes four scrolls before you reach action items. It should be collapsed.'],
      ['Dana Whitfield', 'Agreed, collapsed by default everywhere. I will also tighten the section spacing.'],
      ['Alex Morgan', 'Let’s test this with five customers before we ship it. Priya, can you recruit?'],
      ['Priya Shah', 'Yes, I have a list of accounts who asked for a cleaner summary view.'],
      ['Sofia Ramirez', 'I will audit the icons in the meantime. Some of them are decorative and add noise.'],
    ],
  },
  {
    id: 'mtg_cs_qbr',
    title: 'Customer Success QBR',
    daysAgo: 7,
    hour: 15,
    minute: 30,
    duration: 3660,
    participants: ['Alex Morgan', 'Elena Petrova', 'James Chen', 'Aisha Khan'],
    summary:
      'Q3 retention held at 94% net revenue retention, with expansion driven by team-plan upgrades. The largest risk is onboarding time for enterprise accounts, which averages 23 days against a 14-day target. Customer Success will pilot a guided onboarding program with the next ten enterprise customers.',
    keyPoints: [
      'Net revenue retention is 94%, up from 91% last quarter.',
      'Churn is concentrated in solo plans with low weekly usage.',
      'Enterprise onboarding averages 23 days against a 14-day target.',
      'Shared workspaces is the most requested feature from enterprise accounts.',
    ],
    decisions: [
      'Pilot guided onboarding for the next ten enterprise customers.',
      'Invest in shared workspaces for Q1.',
      'Retire the legacy import tool at the end of the quarter.',
    ],
    actionItems: [
      { task: 'Build the guided onboarding checklist', assignee: 'Elena Petrova', dueInDays: 10 },
      { task: 'Draft shared workspaces requirements', assignee: 'James Chen', dueInDays: 14 },
      { task: 'Sunset the legacy import tool', assignee: 'Aisha Khan', dueInDays: 21 },
    ],
    transcript: [
      ['Elena Petrova', 'Retention is at 94%, which is the best quarter we have had. Expansion is coming from team-plan upgrades.'],
      ['Alex Morgan', 'Where is the remaining churn?'],
      ['Elena Petrova', 'Almost all of it is solo plans with fewer than two meetings a week. Low usage, low habit.'],
      ['James Chen', 'Enterprise onboarding is the bigger risk. It averages 23 days and our target is 14.'],
      ['Aisha Khan', 'The delay is mostly security review and workspace setup. Customers wait on us for both.'],
      ['Alex Morgan', 'Then let’s pilot a guided onboarding program with the next ten enterprise accounts.'],
      ['Elena Petrova', 'I can build a checklist and assign a named CS owner to each account.'],
      ['James Chen', 'Shared workspaces would remove a lot of setup friction too. It is the top request in every enterprise review.'],
      ['Alex Morgan', 'Let’s scope it for Q1. And retire the legacy import tool at the end of the quarter.'],
    ],
  },
  {
    id: 'mtg_hiring_debrief',
    title: 'Hiring Loop Debrief — Senior Frontend',
    daysAgo: 8,
    hour: 16,
    duration: 1680,
    participants: ['Alex Morgan', 'Marcus Lee', 'Dana Whitfield', 'Sofia Ramirez'],
    summary:
      'The loop agreed to move Jordan Ellis to the final round. Jordan showed strong React and design-systems depth, with clear communication during the pair exercise. Concerns about system design scope were addressed in the architecture review. Reference checks begin this week.',
    keyPoints: [
      'Strong React fundamentals and component API design.',
      'Pair exercise was the strongest of the loop so far.',
      'System design depth is solid for a senior IC role.',
      'Compensation expectation is within the posted band.',
    ],
    decisions: [
      'Advance Jordan Ellis to the final round.',
      'Keep the take-home exercise at 90 minutes.',
      'Add a design-systems pairing session to the loop.',
    ],
    actionItems: [
      { task: 'Schedule the final round for Jordan Ellis', assignee: 'Sofia Ramirez', dueInDays: 2, completed: true },
      { task: 'Run reference checks for Jordan Ellis', assignee: 'Marcus Lee', dueInDays: 4 },
    ],
    transcript: [
      ['Sofia Ramirez', 'Let’s start with the pair exercise. I thought Jordan was the strongest we have seen this quarter.'],
      ['Dana Whitfield', 'Agreed. The component API they proposed was clean and they explained trade-offs without being prompted.'],
      ['Marcus Lee', 'System design was solid. Not the deepest I have seen, but well above the bar for a senior IC.'],
      ['Alex Morgan', 'Any concerns?'],
      ['Marcus Lee', 'Only that they have not owned a design system end to end. But they have contributed to one.'],
      ['Dana Whitfield', 'That is fine. We can support that growth.'],
      ['Alex Morgan', 'Then let’s move them to the final round and start references this week.'],
      ['Sofia Ramirez', 'I will schedule the final and keep the take-home at ninety minutes.'],
    ],
  },
  {
    id: 'mtg_marketing_launch',
    title: 'Marketing Launch Sync',
    daysAgo: 12,
    hour: 10,
    duration: 1980,
    participants: ['Alex Morgan', 'Aisha Khan', 'James Chen', 'Nina Alvarez'],
    summary:
      'Launch is on track for the 8th. The landing page is in final QA, the demo video is cut, and the webinar has 340 registrations. Paid spend will shift toward retargeting after launch week. The team agreed to hold the press embargo until the morning of launch.',
    keyPoints: [
      'Landing page is in final QA with two copy changes outstanding.',
      'Demo video is cut and captioned.',
      'Webinar has 340 registrations against a 250 target.',
      'Paid budget shifts to retargeting after launch week.',
    ],
    decisions: [
      'Hold the press embargo until 9am on launch day.',
      'Shift 60% of paid spend to retargeting after week one.',
      'Publish the customer story alongside the launch post.',
    ],
    actionItems: [
      { task: 'Finalize the launch checklist', assignee: 'Aisha Khan', dueInDays: -3 },
      { task: 'Approve the paid budget shift', assignee: 'James Chen', dueInDays: 3 },
      { task: 'Publish the customer story', assignee: 'Nina Alvarez', dueInDays: 6 },
    ],
    transcript: [
      ['Aisha Khan', 'We are on track for the 8th. Landing page is in QA, video is cut, webinar is at 340 registrations.'],
      ['Nina Alvarez', 'That is well above the 250 target. Do we want to open a second session?'],
      ['Alex Morgan', 'Let’s keep one session and use the waitlist for the next webinar.'],
      ['James Chen', 'Paid spend is front-loaded right now. After launch week I would shift 60% to retargeting.'],
      ['Aisha Khan', 'Agreed. Retargeting converts better once people have seen the demo.'],
      ['Nina Alvarez', 'The customer story is ready to publish. I would run it the same morning as the launch post.'],
      ['Alex Morgan', 'Do it. And let’s hold the press embargo until 9am on launch day.'],
    ],
  },
  {
    id: 'mtg_model_eval',
    title: 'AI Model Evaluation Review',
    daysAgo: 14,
    hour: 13,
    duration: 2820,
    participants: ['Alex Morgan', 'Marcus Lee', 'Sofia Ramirez', 'Lena Fischer'],
    summary:
      'The team compared three summarization models across 200 internal meetings. The current model remains best on factual consistency, while the challenger is 40% cheaper and noticeably faster. A hybrid routing approach will be tested with 10% of production traffic before any migration decision.',
    keyPoints: [
      'Current model wins on factual consistency and action-item accuracy.',
      'Challenger model is 40% cheaper with 35% lower latency.',
      'Hallucination rate is 2.1% for the challenger versus 0.8% for the current model.',
      'The evaluation set needs to grow from 200 to 500 meetings.',
    ],
    decisions: [
      'Test hybrid routing with 10% of production traffic.',
      'Keep the current model as the default for now.',
      'Build an internal evaluation dashboard.',
    ],
    actionItems: [
      { task: 'Implement the 10% hybrid routing experiment', assignee: 'Marcus Lee', dueInDays: 5 },
      { task: 'Expand the evaluation set to 500 meetings', assignee: 'Lena Fischer', dueInDays: 9 },
      { task: 'Build the internal eval dashboard', assignee: 'Sofia Ramirez', dueInDays: 12 },
    ],
    transcript: [
      ['Lena Fischer', 'We ran 200 meetings through all three models. The current model is still the most factually consistent.'],
      ['Marcus Lee', 'By how much?'],
      ['Lena Fischer', 'Hallucination rate is 0.8% versus 2.1% for the challenger. Action-item accuracy is 94% versus 88%.'],
      ['Sofia Ramirez', 'But the challenger is 35% faster and 40% cheaper. That is hard to ignore at our volume.'],
      ['Alex Morgan', 'Could we route by meeting type? Long internal meetings to the cheaper model, customer calls to the accurate one.'],
      ['Marcus Lee', 'That is reasonable. I would start with 10% of traffic and watch the quality metrics.'],
      ['Lena Fischer', 'I also want to expand the eval set to 500 meetings before we make a final call.'],
      ['Alex Morgan', 'Agreed. Hybrid routing at 10%, current model stays default, and we build a dashboard so this is not a one-off.'],
    ],
  },
  {
    id: 'mtg_security_review',
    title: 'Security & Compliance Review',
    daysAgo: 19,
    hour: 9,
    duration: 3120,
    participants: ['Alex Morgan', 'Tom Becker', 'Elena Petrova', 'Grace Okafor'],
    summary:
      'Security reviewed the new recording storage design and approved it with two conditions: encryption keys rotate every 90 days and recordings are purged 30 days after account deletion. SOC 2 evidence collection is on schedule for the December audit, and the penetration test is booked for December 10.',
    keyPoints: [
      'Storage design approved with two conditions.',
      'Key rotation must happen every 90 days.',
      'Deleted accounts must purge recordings within 30 days.',
      'Penetration test is booked for December 10.',
    ],
    decisions: [
      'Approve the storage design with conditions.',
      'Book the penetration test for December 10.',
      'Move audit evidence into a shared tracker.',
    ],
    actionItems: [
      { task: 'Implement 90-day encryption key rotation', assignee: 'Tom Becker', dueInDays: 14 },
      { task: 'Add the deletion purge job', assignee: 'Tom Becker', dueInDays: 18 },
      { task: 'Schedule the penetration test', assignee: 'Grace Okafor', dueInDays: 8, completed: true },
    ],
    transcript: [
      ['Grace Okafor', 'The storage design is sound. I have two conditions before I sign off.'],
      ['Tom Becker', 'Go ahead.'],
      ['Grace Okafor', 'Keys rotate every 90 days, and recordings are purged within 30 days of account deletion.'],
      ['Tom Becker', 'Rotation is straightforward. The purge job needs a scheduled worker, but it is not complex.'],
      ['Elena Petrova', 'Does the purge include transcripts and summaries, or just audio?'],
      ['Grace Okafor', 'Everything derived from the recording. That is what the policy requires.'],
      ['Alex Morgan', 'Then we scope both into the December sprint. What about the audit?'],
      ['Grace Okafor', 'Evidence collection is on schedule. The pen test is booked for December 10.'],
      ['Tom Becker', 'I will move the evidence into a shared tracker so we stop chasing screenshots.'],
    ],
  },
  {
    id: 'mtg_slack_kickoff',
    title: 'Partner Integration Kickoff — Slack',
    daysAgo: 21,
    hour: 11,
    minute: 30,
    duration: 2340,
    participants: ['Alex Morgan', 'Marcus Lee', 'Priya Shah', 'Kevin Wu (Slack)'],
    summary:
      'Kickoff with Slack’s partner team covered scope, review timelines, and distribution. The integration will post summaries and action items into channels, with a review expected in four weeks. Slack will feature Meetly in its partner directory at launch.',
    keyPoints: [
      'Scope is summaries and action items posted into channels.',
      'Slack review is expected within four weeks.',
      'Directory listing requires final assets two weeks before launch.',
      'OAuth scopes are limited to channels:read and chat:write.',
    ],
    decisions: [
      'Ship summaries and action items only in the first version.',
      'Target a four-week review window.',
      'Deliver directory assets two weeks before launch.',
    ],
    actionItems: [
      { task: 'Send the technical scoping doc to Slack', assignee: 'Marcus Lee', dueInDays: 3 },
      { task: 'Draft the partner launch plan', assignee: 'Priya Shah', dueInDays: 7 },
      { task: 'Confirm directory listing assets', assignee: 'Alex Morgan', dueInDays: 10 },
    ],
    transcript: [
      ['Kevin Wu (Slack)', 'Thanks for the kickoff. The scope looks reasonable for a first version.'],
      ['Marcus Lee', 'We want to keep permissions tight. channels:read and chat:write only.'],
      ['Kevin Wu (Slack)', 'That will speed up review. Anything beyond that adds a security review cycle.'],
      ['Priya Shah', 'What is the expected timeline once we submit?'],
      ['Kevin Wu (Slack)', 'About four weeks for review, assuming the scopes stay as described.'],
      ['Alex Morgan', 'And the directory listing?'],
      ['Kevin Wu (Slack)', 'Send the assets two weeks before launch and we can feature you in the partner directory.'],
      ['Marcus Lee', 'I will send the technical scoping doc this week so there are no surprises.'],
    ],
  },
  {
    id: 'mtg_all_hands',
    title: 'Monthly All Hands',
    daysAgo: 27,
    hour: 9,
    duration: 3480,
    participants: ['Alex Morgan', 'Elena Petrova', 'James Chen', 'Aisha Khan', 'Marcus Lee', 'Priya Shah'],
    summary:
      'The all hands covered Q3 results, Q4 priorities, and a demo of the new summary experience. Revenue grew 22% quarter over quarter and the team welcomed four new hires. The next all hands is scheduled for the last Thursday of the month.',
    keyPoints: [
      'Revenue grew 22% quarter over quarter.',
      'Four new hires joined across engineering and support.',
      'The new summary experience ships in early December.',
      'Support volume is up 18% with flat headcount.',
    ],
    decisions: [
      'Move the all hands to the last Thursday of each month.',
      'Publish recordings within 24 hours.',
      'Open Q4 OKR updates to the whole company.',
    ],
    actionItems: [
      { task: 'Share the recorded all hands', assignee: 'Aisha Khan', dueInDays: 1, completed: true },
      { task: 'Collect Q4 OKR updates from team leads', assignee: 'Elena Petrova', dueInDays: 5 },
    ],
    transcript: [
      ['Alex Morgan', 'Revenue grew 22% quarter over quarter. That is our strongest quarter yet.'],
      ['Elena Petrova', 'Retention held too, so the growth is not coming at the cost of churn.'],
      ['James Chen', 'Q4 priorities are summarization quality, onboarding, and the enterprise pipeline.'],
      ['Aisha Khan', 'We also welcomed four new hires across engineering and support this month.'],
      ['Marcus Lee', 'The new summary experience is on track for early December. I will demo it next week.'],
      ['Alex Morgan', 'Let’s move the all hands to the last Thursday of the month so it lines up with reporting.'],
    ],
  },
  {
    id: 'mtg_pricing_readout',
    title: 'Pricing Experiment Readout',
    daysAgo: 29,
    hour: 14,
    minute: 30,
    duration: 1860,
    participants: ['Alex Morgan', 'James Chen', 'Priya Shah', 'Nina Alvarez'],
    summary:
      'The usage-based pricing test converted 18% better than seat-based pricing but produced more billing questions. The team will keep seat-based pricing for self-serve and offer usage-based pricing to enterprise only. Billing FAQ content is needed before the enterprise rollout.',
    keyPoints: [
      'Usage-based pricing converted 18% better in the test.',
      'Billing-related support tickets doubled during the test.',
      'Self-serve customers prefer predictable seat pricing.',
      'Enterprise buyers prefer usage-based contracts.',
    ],
    decisions: [
      'Keep seat-based pricing for self-serve.',
      'Offer usage-based pricing to enterprise only.',
      'Add billing FAQ content before rollout.',
    ],
    actionItems: [
      { task: 'Document pricing guardrails', assignee: 'James Chen', dueInDays: 4 },
      { task: 'Update the enterprise pricing page', assignee: 'Nina Alvarez', dueInDays: 8 },
      { task: 'Add a billing FAQ to the help center', assignee: 'Priya Shah', dueInDays: 6, completed: true },
    ],
    transcript: [
      ['James Chen', 'The usage-based test converted 18% better, but billing tickets doubled.'],
      ['Priya Shah', 'Most of those tickets were people surprised by mid-cycle charges.'],
      ['Alex Morgan', 'So the model is better for enterprise, worse for self-serve?'],
      ['James Chen', 'That is what the data says. Self-serve wants a predictable number.'],
      ['Nina Alvarez', 'Enterprise buyers actually asked for usage-based contracts in three deals last month.'],
      ['Alex Morgan', 'Then we keep seat-based self-serve and offer usage-based to enterprise only.'],
      ['Priya Shah', 'I will add a billing FAQ to the help center before we roll it out.'],
    ],
  },
  {
    id: 'mtg_support_escalations',
    title: 'Support Escalation Review',
    daysAgo: 36,
    hour: 10,
    duration: 1560,
    participants: ['Alex Morgan', 'Priya Shah', 'Aisha Khan', 'Tom Becker'],
    summary:
      'Support reviewed the five escalations from the past month. Three traced to stale browser sessions, one to a calendar permission bug, and one to a transcription outage. Mitigations are in place and the outage postmortem is published internally.',
    keyPoints: [
      'Three of five escalations came from stale browser sessions.',
      'One escalation traced to a calendar permission regression.',
      'The transcription outage lasted 42 minutes.',
      'Session expiry warnings are the top preventive fix.',
    ],
    decisions: [
      'Add session expiry warnings to the app.',
      'Publish the outage postmortem internally.',
      'Add a calendar permission regression test.',
    ],
    actionItems: [
      { task: 'Publish the outage postmortem', assignee: 'Tom Becker', dueInDays: 2, completed: true },
      { task: 'Add session expiry warnings', assignee: 'Tom Becker', dueInDays: 9 },
    ],
    transcript: [
      ['Priya Shah', 'Five escalations this month. Three were stale browser sessions that looked like data loss.'],
      ['Tom Becker', 'That is a UX problem, not a data problem. The session expires and the app does not say so.'],
      ['Aisha Khan', 'The calendar permission bug affected two accounts for about a day.'],
      ['Tom Becker', 'Fixed now, and I added it to the regression suite.'],
      ['Alex Morgan', 'And the transcription outage?'],
      ['Priya Shah', 'Forty-two minutes. The postmortem is written and the mitigation is deployed.'],
      ['Alex Morgan', 'Let’s publish the postmortem internally and add session expiry warnings. That prevents the majority of these.'],
    ],
  },
  {
    id: 'mtg_board_prep',
    title: 'Board Update Prep',
    daysAgo: 42,
    hour: 16,
    minute: 30,
    duration: 2640,
    participants: ['Alex Morgan', 'Elena Petrova', 'James Chen'],
    summary:
      'The team prepared the narrative for the November board update: growth efficiency, the AI roadmap, and hiring. The deck will lead with retention and net revenue, then cover the summarization investment and the enterprise pipeline. James will pull the final pipeline report before the dry run.',
    keyPoints: [
      'Lead the deck with retention and net revenue.',
      'Frame the summarization investment as a retention lever.',
      'Enterprise pipeline grew 34% quarter over quarter.',
      'Hiring plan needs one additional support role.',
    ],
    decisions: [
      'Lead with retention and net revenue.',
      'Keep the deck to twelve slides.',
      'Hold a dry run two days before the board meeting.',
    ],
    actionItems: [
      { task: 'Finalize the board deck', assignee: 'Alex Morgan', dueInDays: 3, completed: true },
      { task: 'Pull the enterprise pipeline report', assignee: 'James Chen', dueInDays: -5 },
      { task: 'Review the hiring plan appendix', assignee: 'Elena Petrova', dueInDays: 4 },
    ],
    transcript: [
      ['Alex Morgan', 'The board cares about three things this quarter: growth efficiency, the AI roadmap, and hiring.'],
      ['Elena Petrova', 'Then we lead with retention and net revenue. That answers the efficiency question immediately.'],
      ['James Chen', 'Enterprise pipeline is up 34%. That is the strongest part of the story.'],
      ['Alex Morgan', 'We should frame the summarization investment as a retention lever, not a cost center.'],
      ['Elena Petrova', 'Agreed. Usage data supports that. Accounts that use summaries churn 40% less.'],
      ['James Chen', 'I will pull the final pipeline report before the dry run.'],
      ['Alex Morgan', 'Keep the deck to twelve slides. We can put everything else in the appendix.'],
    ],
  },
]

function buildMeeting(seed: SeedMeeting): Meeting {
  const date = isoDaysFromNow(-seed.daysAgo, seed.hour, seed.minute ?? 0)
  return {
    id: seed.id,
    title: seed.title,
    date,
    duration: seed.duration,
    status: 'completed',
    participants: seed.participants.map(toParticipant),
    summary: seed.summary,
    keyPoints: seed.keyPoints,
    decisions: seed.decisions,
    actionItems: seed.actionItems.map((item, index) => ({
      id: `${seed.id}_action_${index}`,
      task: item.task,
      assignee: item.assignee,
      dueDate: isoDaysFromNow(item.dueInDays, 17),
      completed: Boolean(item.completed),
    })),
    notes: seed.notes ?? '',
    transcript: buildTranscript(seed.transcript, seed.duration),
  }
}

export const seedMeetings: Meeting[] = SEEDS.map(buildMeeting).sort(
  (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
)
