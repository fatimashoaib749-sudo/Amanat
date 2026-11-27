import { useId, useState } from 'react'
import { Plus, Trash2, Info } from 'lucide-react'
import { DOMAIN_LIST } from '../../data/domains.js'
import { formatAvax } from '../../lib/format.js'
import { PageHeader, Panel } from '../../components/app/Portal.jsx'
import Button from '../../components/ui/Button.jsx'

const DEST_TYPES = ['Ration shop', 'Hospital', 'School', 'Transport company', 'Supplier']
const WALLET = /^0x[0-9a-fA-F]{40}$/
const blank = () => ({ title: '', amount: '', destName: '', destType: 'Ration shop', wallet: '' })

const input = 'h-11 w-full rounded-[var(--radius-seal)] border bg-paper px-3 text-ink'

function Field({ id, label, error, hint, children }) {
  return (
    <div className="flex flex-col gap-1.5 text-sm">
      <label htmlFor={id} className="font-medium text-ink">{label}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="text-xs text-ink-3">{hint}</p>}
      {error && <p id={`${id}-err`} className="text-xs font-medium text-alert">{error}</p>}
    </div>
  )
}

export default function OrgNewCampaign() {
  const id = useId()
  const [f, setF] = useState({ title: '', domain: 'flood', district: '', province: 'Sindh', summary: '' })
  const [ms, setMs] = useState([blank()])
  const [errors, setErrors] = useState({})
  const [preview, setPreview] = useState(null)

  const goal = ms.reduce((a, m) => a + (Number(m.amount) || 0), 0)
  const setM = (i, k, v) => { setMs((x) => x.map((m, j) => (j === i ? { ...m, [k]: v } : m))); setPreview(null) }
  const err = (k) => errors[k]
  const cls = (k) => `${input} ${err(k) ? 'border-alert' : 'border-line-strong'}`
  const aria = (k) => ({ 'aria-invalid': !!err(k), 'aria-describedby': err(k) ? `${id}-${k}-err` : undefined })

  function validate() {
    const e = {}
    if (f.title.trim().length < 10) e.title = 'Give the campaign a clear title (at least 10 characters).'
    if (!f.district.trim()) e.district = 'Add the district where the work happens.'
    if (f.summary.trim().length < 20) e.summary = 'Describe the campaign in at least 20 characters.'
    ms.forEach((m, i) => {
      if (!m.title.trim()) e[`m${i}title`] = 'Name this milestone.'
      if (!(Number(m.amount) > 0)) e[`m${i}amount`] = 'Enter an amount above 0.'
      if (!m.destName.trim()) e[`m${i}destName`] = 'Who will be paid?'
      if (!WALLET.test(m.wallet.trim())) e[`m${i}wallet`] = 'Enter a valid wallet address: 0x followed by 40 hexadecimal characters.'
    })
    return e
  }

  function submit(ev) {
    ev.preventDefault()
    const e = validate()
    setErrors(e)
    if (Object.keys(e).length) {
      setPreview(null)
      document.getElementById(`${id}-${Object.keys(e)[0]}`)?.focus()
      return
    }
    setPreview({ ...f, goal, milestones: ms })
  }

  return (
    <>
      <PageHeader back={['/org/campaigns', 'Campaigns']} kicker="Organisation" title="New campaign">
        Set out the plan in milestones. Each milestone pays one destination directly, only after you submit evidence.
      </PageHeader>

      <form onSubmit={submit} noValidate className="flex flex-col gap-6">
        <Panel title="About the campaign">
          <div className="grid gap-5 md:grid-cols-2">
            <div className="md:col-span-2">
              <Field id={`${id}-title`} label="Title" error={err('title')}>
                <input id={`${id}-title`} className={cls('title')} {...aria('title')} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
              </Field>
            </div>
            <Field id={`${id}-domain`} label="Cause">
              <select id={`${id}-domain`} className={`${input} border-line-strong`} value={f.domain} onChange={(e) => setF({ ...f, domain: e.target.value })}>
                {DOMAIN_LIST.filter((d) => !d.comingSoon).map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field id={`${id}-district`} label="District" error={err('district')}>
                <input id={`${id}-district`} className={cls('district')} {...aria('district')} value={f.district} onChange={(e) => setF({ ...f, district: e.target.value })} />
              </Field>
              <Field id={`${id}-province`} label="Province">
                <select id={`${id}-province`} className={`${input} border-line-strong`} value={f.province} onChange={(e) => setF({ ...f, province: e.target.value })}>
                  {['Sindh', 'Punjab', 'Khyber Pakhtunkhwa', 'Balochistan', 'Gilgit-Baltistan', 'Azad Jammu & Kashmir', 'Islamabad Capital Territory'].map((p) => <option key={p}>{p}</option>)}
                </select>
              </Field>
            </div>
            <div className="md:col-span-2">
              <Field id={`${id}-summary`} label="Summary" error={err('summary')} hint="Shown to donors. Never include beneficiaries’ names, CNICs or photos of faces.">
                <textarea id={`${id}-summary`} rows={3} className={`${cls('summary')} h-auto py-2`} {...aria('summary')} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} />
              </Field>
            </div>
          </div>
        </Panel>

        <Panel title={`Milestones · goal ${formatAvax(goal)}`}>
          <ol className="flex flex-col gap-6">
            {ms.map((m, i) => (
              <li key={i} className="flex flex-col gap-4 rounded-md border border-line bg-paper p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-ink">Milestone {i + 1}</h3>
                  {ms.length > 1 && (
                    <Button variant="quiet" size="sm" onClick={() => setMs((x) => x.filter((_, j) => j !== i))} aria-label={`Remove milestone ${i + 1}`}>
                      <Trash2 className="size-4" aria-hidden="true" /> Remove
                    </Button>
                  )}
                </div>
                <div className="grid gap-4 md:grid-cols-[1fr_10rem]">
                  <Field id={`${id}-m${i}title`} label="What will be paid for" error={err(`m${i}title`)}>
                    <input id={`${id}-m${i}title`} className={cls(`m${i}title`)} {...aria(`m${i}title`)} value={m.title} onChange={(e) => setM(i, 'title', e.target.value)} />
                  </Field>
                  <Field id={`${id}-m${i}amount`} label="Amount (AVAX)" error={err(`m${i}amount`)}>
                    <input id={`${id}-m${i}amount`} inputMode="decimal" className={`${cls(`m${i}amount`)} font-mono`} {...aria(`m${i}amount`)} value={m.amount} onChange={(e) => setM(i, 'amount', e.target.value.replace(/[^0-9.]/g, ''))} />
                  </Field>
                  <Field id={`${id}-m${i}destName`} label="Destination name" error={err(`m${i}destName`)}>
                    <input id={`${id}-m${i}destName`} className={cls(`m${i}destName`)} {...aria(`m${i}destName`)} value={m.destName} onChange={(e) => setM(i, 'destName', e.target.value)} />
                  </Field>
                  <Field id={`${id}-m${i}destType`} label="Type">
                    <select id={`${id}-m${i}destType`} className={`${input} border-line-strong`} value={m.destType} onChange={(e) => setM(i, 'destType', e.target.value)}>
                      {DEST_TYPES.map((t) => <option key={t}>{t}</option>)}
                    </select>
                  </Field>
                  <div className="md:col-span-2">
                    <Field id={`${id}-m${i}wallet`} label="Destination wallet" error={err(`m${i}wallet`)} hint="The contract will pay this address directly. It can’t be changed later.">
                      <input id={`${id}-m${i}wallet`} className={`${cls(`m${i}wallet`)} font-mono text-sm`} {...aria(`m${i}wallet`)} value={m.wallet} placeholder="0x…" onChange={(e) => setM(i, 'wallet', e.target.value)} />
                    </Field>
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <Button variant="secondary" size="sm" className="mt-5" onClick={() => setMs((x) => [...x, blank()])}><Plus className="size-4" aria-hidden="true" /> Add milestone</Button>
        </Panel>

        <div className="flex flex-col items-start gap-3">
          <Button type="submit" size="lg">Review and create</Button>
          {Object.keys(errors).length > 0 && <p role="alert" className="text-sm font-medium text-alert">Please fix the highlighted fields.</p>}
        </div>

        {preview && (
          <div role="status" className="flex gap-3 rounded-lg border border-dashed border-line-strong bg-paper-sunken p-5">
            <Info className="mt-0.5 size-5 shrink-0 text-thread-text" aria-hidden="true" />
            <div className="text-sm text-ink-2">
              <p><strong className="text-ink">Simulated.</strong> This would call <code className="font-mono text-ink">createCampaign()</code> with a goal of {formatAvax(preview.goal)} across {preview.milestones.length} milestone{preview.milestones.length > 1 ? 's' : ''}. Nothing was sent and no campaign was created.</p>
              <ul className="mt-2 list-disc pl-5">
                {preview.milestones.map((m, i) => <li key={i}>{m.title}: {formatAvax(Number(m.amount))} → {m.destName}</li>)}
              </ul>
            </div>
          </div>
        )}
      </form>
    </>
  )
}
