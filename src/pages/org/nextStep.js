/** What each milestone state asks of the organisation next. */
export function nextStep(m) {
  if (m.state === 'allocated') return 'Submit evidence when the work is ready to be paid.'
  if (m.state === 'objection_open') return `Waiting for the objection window to close (${m.objectionEnds}).`
  if (m.state === 'frozen') return 'Frozen by donors. Upload corrected evidence; the next step after a freeze is not decided yet.'
  return null
}
