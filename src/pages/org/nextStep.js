export function nextStep(m) {
  if (!m) return null
  if (m.state === 'allocated') return 'Submit evidence when the work is ready.'
  if (m.state === 'objection_open') return `Waiting for the objection window to close (${m.objectionEnds}).`
  if (m.state === 'frozen') return 'Upload corrected evidence.'
  return null
}
