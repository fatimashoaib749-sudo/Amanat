import useAsync from '../../lib/useAsync.js'
import { getDonorDonations } from '../../services/portal.js'
import { PageHeader } from '../../components/app/Portal.jsx'
import { LoadingState, ErrorState, EmptyState } from '../../components/ui/States.jsx'
import DonationList from './DonationList.jsx'

export default function DonorDonations() {
  const { data, loading, error, retry } = useAsync(getDonorDonations, [])
  return (
    <>
      <PageHeader kicker="Donor" title="My donations">Open a donation to follow its journey and download a receipt.</PageHeader>
      {loading ? <LoadingState rows={5} /> : error ? <ErrorState onRetry={retry}>Your donations could not be loaded.</ErrorState> : data.length ? (
        <DonationList donations={data} />
      ) : (
        <EmptyState title="No donations yet">When you give, each donation appears here.</EmptyState>
      )}
    </>
  )
}
