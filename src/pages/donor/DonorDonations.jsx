import useAsync from '../../lib/useAsync.js'
import { getDonorDonations } from '../../services/portal.js'
import { PageHeader, Panel } from '../../components/app/Portal.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'
import DonationList from './DonationList.jsx'

export default function DonorDonations() {
  const { data, loading, error, retry } = useAsync(getDonorDonations, [])
  const list = Array.isArray(data) ? data : []

  return (
    <>
      <PageHeader kicker="Donor" title="My donations">Track each donation and print a receipt.</PageHeader>
      {loading ? <LoadingState rows={5} /> : error ? <ErrorState onRetry={retry}>Your donations could not be loaded.</ErrorState> : (
        <Panel>
          {list.length ? <DonationList donations={list} /> : <EmptyState title="No donations yet">When you give, each donation appears here.</EmptyState>}
        </Panel>
      )}
    </>
  )
}
