import { useState } from 'react'
import useAsync from '../../lib/useAsync.js'
import { getActivity } from '../../services/portal.js'
import { SOURCES } from '../../design/status.js'
import { PageHeader, Panel } from '../../components/app/Portal.jsx'
import { LoadingState, ErrorState } from '../../components/ui/States.jsx'
import ActivityList from './ActivityList.jsx'

export default function AdminActivity() {
  const [src, setSrc] = useState('')
  const { data, loading, error, retry } = useAsync(getActivity, [])
  const list = (data ?? []).filter((e) => !src || e.source === src)

  return (
    <>
      <PageHeader kicker="Administrator" title="Activity">Everything that has happened on the platform, newest first.</PageHeader>
      <div role="group" aria-label="Filter by source" className="mb-6 flex flex-wrap gap-2">
        {[['', 'All'], ...['chain', 'evidence', 'attested', 'problem', 'neutral'].map((k) => [k, SOURCES[k].label])].map(([k, l]) => (
          <button key={l} type="button" aria-pressed={src === k} onClick={() => setSrc(k)}
            className={`rounded-full border px-3 py-1 text-sm ${src === k ? 'border-ink bg-ink text-paper' : 'border-line-strong text-ink-2 hover:text-ink'}`}>
            {l}
          </button>
        ))}
      </div>
      {loading ? <LoadingState rows={6} /> : error ? <ErrorState onRetry={retry}>Activity could not be loaded.</ErrorState> : (
        <Panel><ActivityList events={list} /></Panel>
      )}
    </>
  )
}
