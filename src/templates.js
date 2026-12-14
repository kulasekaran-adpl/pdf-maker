export const TEMPLATES = [
  {
    id: 'blank', name: 'Blank document', type: 'ESSENTIALS', description: 'A clean page for any kind of work.',
    title: 'Untitled document', content: '<p></p>',
  },
  {
    id: 'proposal', name: 'Business proposal', type: 'BUSINESS', description: 'Present an opportunity, approach, and next steps.',
    title: 'Business proposal', content: `<h1>Business proposal</h1><p>A clear path from opportunity to execution.</p><h2>Executive summary</h2><p>This proposal outlines a collaborative approach to defining the opportunity, delivering measurable outcomes, and building a foundation for sustainable growth.</p><h2>Understanding the opportunity</h2><p>Successful initiatives begin with a shared understanding of the challenge. We recommend aligning stakeholders around the current landscape, the desired outcome, and the measures that will define success.</p><h2>Our approach</h2><p>Our approach brings strategy and execution together through three focused phases:</p><ol><li><p><strong>Discover.</strong> Establish priorities, gather requirements, and agree on the definition of success.</p></li><li><p><strong>Deliver.</strong> Develop and implement the solution in close collaboration with stakeholders.</p></li><li><p><strong>Improve.</strong> Measure progress, share learnings, and refine the work over time.</p></li></ol><h2>Next steps</h2><p>Review the proposed approach together, confirm the scope and priorities, and agree on a practical timeline for moving forward.</p>`
  },
  {
    id: 'report', name: 'Business report', type: 'STRATEGY', description: 'Organize findings and recommendations.',
    title: 'Business report', content: `<h1>Business report</h1><p>A structured view of performance, insights, and priorities.</p><h2>Executive summary</h2><p>This report brings together the principal findings and recommendations to support informed decision-making.</p><h2>Context and objectives</h2><p>Establish the background, scope, and objectives of the review. Define the questions the report is intended to answer.</p><h2>Key findings</h2><p>Present the evidence and observations that are most relevant to the objectives. Distinguish verified facts from interpretation.</p><h2>Recommendations</h2><p>Translate the findings into clear actions, identifying ownership, dependencies, and expected outcomes.</p><h2>Conclusion</h2><p>Summarize the decisions required and the next steps for stakeholders.</p>`
  },
  {
    id: 'brief', name: 'Project brief', type: 'PLANNING', description: 'Align your team around the work ahead.',
    title: 'Project brief', content: `<h1>Project brief</h1><p>A shared foundation for focused, effective work.</p><h2>Background</h2><p>Describe the context for this initiative and the problem it is intended to address.</p><h2>Objectives and success measures</h2><p>Define the desired outcomes and how progress will be measured.</p><h2>Scope and deliverables</h2><p>Set out what is included, what is excluded, and the deliverables expected from the project.</p><h2>Stakeholders and responsibilities</h2><p>Identify the people involved, their responsibilities, and how decisions will be made.</p><h2>Timeline and next steps</h2><p>Agree on key milestones, dependencies, and immediate actions.</p>`
  },
  {
    id: 'meeting', name: 'Meeting notes', type: 'OPERATIONS', description: 'Capture decisions and keep work moving.',
    title: 'Meeting notes', content: `<h1>Meeting notes</h1><p>A record of the discussion, decisions, and actions.</p><h2>Meeting details</h2><p>Record the date, participants, and purpose of the meeting.</p><h2>Discussion</h2><p>Capture the key points, context, and questions raised during the conversation.</p><h2>Decisions</h2><p>Document the decisions made and the rationale behind them.</p><h2>Action items</h2><p>List each action with an owner and a target date so that everyone knows what happens next.</p>`
  },
];
export const DEFAULT_SETTINGS = { pageSize: 'A4', margin: 'normal', accent: '#097dc2', showHeader: true, showFooter: true };
export function newDocument(template = TEMPLATES[0]) {
  return { id: crypto.randomUUID(), title: template.title, content: template.content, settings: { ...DEFAULT_SETTINGS }, updatedAt: new Date().toISOString() };
}
