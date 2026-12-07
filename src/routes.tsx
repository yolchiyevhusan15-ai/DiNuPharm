import { lazy } from 'react'
import { createBrowserRouter, createMemoryRouter } from 'react-router'
import { AppShell } from './components/layout/AppShell'
import { ErrorState } from './components/ui'
import Dashboard from './pages/Dashboard'
import { tr } from './lib/i18n'

const Plants = lazy(() => import('./pages/Plants'))
const PlantProfile = lazy(() => import('./pages/PlantProfile'))
const Compounds = lazy(() => import('./pages/Compounds'))
const CompoundProfile = lazy(() => import('./pages/CompoundProfile'))
const Pharmacology = lazy(() => import('./pages/Pharmacology'))
const Adme = lazy(() => import('./pages/Adme'))
const Safety = lazy(() => import('./pages/Safety'))
const MapPage = lazy(() => import('./pages/MapPage'))
const Opportunities = lazy(() => import('./pages/Opportunities'))
const Library = lazy(() => import('./pages/Library'))
const Compare = lazy(() => import('./pages/Compare'))
const Mechanisms = lazy(() => import('./pages/Mechanisms'))
const Learn = lazy(() => import('./pages/Learn'))
const About = lazy(() => import('./pages/About'))
const Login = lazy(() => import('./pages/Login'))
const Account = lazy(() => import('./pages/Account'))
const Admin = lazy(() => import('./pages/admin/Admin'))
const NotFound = lazy(() => import('./pages/NotFound'))

function RouteError() {
  return (
    <div className="mx-auto max-w-xl p-6">
      <ErrorState title={tr('This page could not be displayed')} message={tr('An unexpected error occurred. Reload the page to try again.')} onRetry={() => window.location.reload()} />
    </div>
  )
}

const routes = [
  {
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'plants', element: <Plants /> },
      { path: 'plants/:id', element: <PlantProfile /> },
      { path: 'compounds', element: <Compounds /> },
      { path: 'compounds/:id', element: <CompoundProfile /> },
      { path: 'pharmacology', element: <Pharmacology /> },
      { path: 'adme', element: <Adme /> },
      { path: 'safety', element: <Safety /> },
      { path: 'map', element: <MapPage /> },
      { path: 'opportunities', element: <Opportunities /> },
      { path: 'library', element: <Library /> },
      { path: 'compare', element: <Compare /> },
      { path: 'mechanisms', element: <Mechanisms /> },
      { path: 'learn', element: <Learn /> },
      { path: 'about', element: <About /> },
      { path: 'login', element: <Login /> },
      { path: 'account', element: <Account /> },
      { path: 'admin', element: <Admin /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]

// A build made as one self-contained file has no address bar to rely on, so it routes in memory.
export const router = import.meta.env.VITE_PREVIEW ? createMemoryRouter(routes) : createBrowserRouter(routes, { basename: import.meta.env.BASE_URL })
