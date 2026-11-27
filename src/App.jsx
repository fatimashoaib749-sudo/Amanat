import { lazy } from 'react'
import { createBrowserRouter, RouterProvider, Link } from 'react-router'
import PublicLayout from './layouts/PublicLayout.jsx'
import PortalLayout from './layouts/PortalLayout.jsx'
import { SessionProvider } from './auth/session.jsx'
import RequireRole from './auth/RequireRole.jsx'

// Each page loads only when visited, keeping the first download small.
const page = (load) => lazy(load)

const Home = page(() => import('./pages/public/Home.jsx'))
const Campaigns = page(() => import('./pages/public/Campaigns.jsx'))
const Campaign = page(() => import('./pages/public/Campaign.jsx'))
const Organisations = page(() => import('./pages/public/Organisations.jsx'))
const Organisation = page(() => import('./pages/public/Organisation.jsx'))
const HowItWorks = page(() => import('./pages/public/HowItWorks.jsx'))
const Faq = page(() => import('./pages/public/Faq.jsx'))
const Ledger = page(() => import('./pages/public/Ledger.jsx'))
const Transaction = page(() => import('./pages/public/Transaction.jsx'))
const Track = page(() => import('./pages/public/Track.jsx'))
const Transparency = page(() => import('./pages/public/Transparency.jsx'))
const MapPage = page(() => import('./pages/public/MapPage.jsx'))
const Library = page(() => import('./pages/public/Library.jsx'))
const DesignSystem = page(() => import('./pages/DesignSystem.jsx'))
const Connect = page(() => import('./pages/Connect.jsx'))

const DonorOverview = page(() => import('./pages/donor/DonorOverview.jsx'))
const DonorDonations = page(() => import('./pages/donor/DonorDonations.jsx'))
const DonorDonation = page(() => import('./pages/donor/DonorDonation.jsx'))
const DonorObjections = page(() => import('./pages/donor/DonorObjections.jsx'))
const DonorRefunds = page(() => import('./pages/donor/DonorRefunds.jsx'))

const OrgOverview = page(() => import('./pages/org/OrgOverview.jsx'))
const OrgCampaigns = page(() => import('./pages/org/OrgCampaigns.jsx'))
const OrgCampaign = page(() => import('./pages/org/OrgCampaign.jsx'))
const OrgNewCampaign = page(() => import('./pages/org/OrgNewCampaign.jsx'))
const OrgProfile = page(() => import('./pages/org/OrgProfile.jsx'))

const AdminOverview = page(() => import('./pages/admin/AdminOverview.jsx'))
const AdminVerification = page(() => import('./pages/admin/AdminVerification.jsx'))
const AdminCampaigns = page(() => import('./pages/admin/AdminCampaigns.jsx'))
const AdminFrozen = page(() => import('./pages/admin/AdminFrozen.jsx'))
const AdminRoles = page(() => import('./pages/admin/AdminRoles.jsx'))
const AdminActivity = page(() => import('./pages/admin/AdminActivity.jsx'))

const AuditorOverview = page(() => import('./pages/auditor/AuditorOverview.jsx'))
const AuditorReviews = page(() => import('./pages/auditor/AuditorReviews.jsx'))
const AuditorReview = page(() => import('./pages/auditor/AuditorReview.jsx'))
const AuditorFindings = page(() => import('./pages/auditor/AuditorFindings.jsx'))

function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-start gap-4 px-6 py-24">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">404</p>
      <h1 className="font-display text-4xl">This page isn’t here.</h1>
      <Link to="/" className="font-semibold text-amanat underline underline-offset-4">Back to Amanat</Link>
    </div>
  )
}

/** A portal: guarded by role, rendered inside the shared portal shell. */
const portal = (role, path, children) => ({
  path,
  element: <RequireRole role={role}><PortalLayout /></RequireRole>,
  children,
})

const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'campaigns', element: <Campaigns /> },
      { path: 'campaigns/:id', element: <Campaign /> },
      { path: 'organisations', element: <Organisations /> },
      { path: 'organisations/:id', element: <Organisation /> },
      { path: 'how-it-works', element: <HowItWorks /> },
      { path: 'faq', element: <Faq /> },
      { path: 'transparency', element: <Transparency /> },
      { path: 'ledger', element: <Ledger /> },
      { path: 'ledger/tx/:hash', element: <Transaction /> },
      { path: 'track', element: <Track /> },
      { path: 'map', element: <MapPage /> },
      { path: 'library', element: <Library /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  { path: '/connect', element: <Connect /> },
  { path: '/design', element: <DesignSystem /> },
  portal('donor', '/donor', [
    { index: true, element: <DonorOverview /> },
    { path: 'donations', element: <DonorDonations /> },
    { path: 'donations/:id', element: <DonorDonation /> },
    { path: 'objections', element: <DonorObjections /> },
    { path: 'refunds', element: <DonorRefunds /> },
  ]),
  portal('organisation', '/org', [
    { index: true, element: <OrgOverview /> },
    { path: 'campaigns', element: <OrgCampaigns /> },
    { path: 'campaigns/new', element: <OrgNewCampaign /> },
    { path: 'campaigns/:id', element: <OrgCampaign /> },
    { path: 'profile', element: <OrgProfile /> },
  ]),
  portal('admin', '/admin', [
    { index: true, element: <AdminOverview /> },
    { path: 'verification', element: <AdminVerification /> },
    { path: 'campaigns', element: <AdminCampaigns /> },
    { path: 'frozen', element: <AdminFrozen /> },
    { path: 'roles', element: <AdminRoles /> },
    { path: 'activity', element: <AdminActivity /> },
  ]),
  portal('auditor', '/auditor', [
    { index: true, element: <AuditorOverview /> },
    { path: 'reviews', element: <AuditorReviews /> },
    { path: 'reviews/:id', element: <AuditorReview /> },
    { path: 'findings', element: <AuditorFindings /> },
  ]),
])

export default function App() {
  return (
    <SessionProvider>
      <RouterProvider router={router} />
    </SessionProvider>
  )
}
