import { lazy } from 'react'
import { createBrowserRouter, RouterProvider, Link } from 'react-router'
import PublicLayout from './layouts/PublicLayout.jsx'

// Each page loads only when visited, keeping the first download small.
const Home = lazy(() => import('./pages/public/Home.jsx'))
const Campaigns = lazy(() => import('./pages/public/Campaigns.jsx'))
const Campaign = lazy(() => import('./pages/public/Campaign.jsx'))
const Organisations = lazy(() => import('./pages/public/Organisations.jsx'))
const Organisation = lazy(() => import('./pages/public/Organisation.jsx'))
const HowItWorks = lazy(() => import('./pages/public/HowItWorks.jsx'))
const Faq = lazy(() => import('./pages/public/Faq.jsx'))
const DesignSystem = lazy(() => import('./pages/DesignSystem.jsx'))

function NotFound() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-start gap-4 px-6 py-24">
      <p className="font-mono text-xs uppercase tracking-[0.18em] text-thread-text">404</p>
      <h1 className="font-display text-4xl">This page isn’t here.</h1>
      <Link to="/" className="font-semibold text-amanat underline underline-offset-4">Back to Amanat</Link>
    </div>
  )
}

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
      { path: '*', element: <NotFound /> },
    ],
  },
  { path: '/design', element: <DesignSystem /> },
])

export default function App() {
  return <RouterProvider router={router} />
}
