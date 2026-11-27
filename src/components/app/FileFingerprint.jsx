import { useId, useState } from 'react'
import { FileUp, Fingerprint } from 'lucide-react'

async function sha256Hex(file) {
  const buf = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return '0x' + [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Evidence picker. It computes a real SHA-256 fingerprint of the chosen file
 * in the browser (this is what would be stored on chain), but uploads nothing.
 */
export default function FileFingerprint({ onHash }) {
  const id = useId()
  const [file, setFile] = useState(null)
  const [hash, setHash] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function pick(e) {
    const f = e.target.files?.[0]
    setFile(f ?? null)
    setHash('')
    setError('')
    if (!f) return
    if (f.size > 20 * 1024 * 1024) {
      setError('Files over 20 MB are not accepted.')
      return
    }
    setBusy(true)
    try {
      const h = await sha256Hex(f)
      setHash(h)
      onHash?.(h, f)
    } catch {
      setError('Could not read this file. Try another one.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor={id} className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-line-strong bg-paper px-6 py-8 text-center hover:border-evidence">
        <FileUp className="size-7 text-evidence" aria-hidden="true" />
        <span className="font-semibold text-ink">{file ? file.name : 'Choose a receipt, bill or photo'}</span>
        <span className="text-xs text-ink-3">PDF, JPG or PNG, up to 20 MB. Never include beneficiaries’ names, CNICs or faces.</span>
        <input id={id} type="file" accept=".pdf,image/*" className="sr-only" onChange={pick} />
      </label>
      {busy && <p role="status" className="text-sm text-ink-3">Computing fingerprint…</p>}
      {error && <p role="alert" className="text-sm text-alert">{error}</p>}
      {hash && (
        <div className="flex flex-col gap-1.5 rounded-md border border-dashed border-evidence p-3">
          <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink"><Fingerprint className="size-4 text-evidence" aria-hidden="true" /> SHA-256 fingerprint</span>
          <code className="font-mono text-xs break-all text-ink-2">{hash}</code>
          <span className="text-xs text-ink-3">Computed in your browser. The file was not uploaded anywhere.</span>
        </div>
      )}
    </div>
  )
}
