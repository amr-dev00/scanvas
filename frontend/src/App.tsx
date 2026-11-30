import { lazy, Suspense } from 'react'
import { Outlet, Route, Routes } from 'react-router'
import { Header } from './components/Header'
import { VerifyBanner } from './components/VerifyBanner'
import { useI18n } from './i18n/i18n'
import Home from './pages/Home'
import Login from './pages/auth/Login'
import Signup from './pages/auth/Signup'
import Verify from './pages/auth/Verify'
import Forgot from './pages/auth/Forgot'
import Reset from './pages/auth/Reset'
import NotFound from './pages/NotFound'
import { PlanBanner } from './app/PlanBanner'
import { RequireAuth } from './app/RequireAuth'

const Dashboard = lazy(() => import('./app/Dashboard'))
const NewCode = lazy(() => import('./app/NewCode'))
const Editor = lazy(() => import('./app/editor/Editor'))
const Settings = lazy(() => import('./app/Settings'))

/** Everything under /app needs a session. */
function AppArea() {
  return (
    <RequireAuth>
      <PlanBanner />
      <Outlet />
    </RequireAuth>
  )
}

function Layout() {
  const { t } = useI18n()
  return (
    <>
      <a href="#main" className="skip">
        {t('common.skip')}
      </a>
      <Header />
      <VerifyBanner />
      <main id="main">
        <Suspense fallback={<p className="wrap page-pad muted">{t('common.loading')}</p>}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="site-footer">
        <div className="wrap site-footer-row">
          <p className="muted">{t('footer.line')}</p>
        </div>
      </footer>
    </>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Signup />} />
        <Route path="verify" element={<Verify />} />
        <Route path="forgot" element={<Forgot />} />
        <Route path="reset" element={<Reset />} />
        <Route path="app" element={<AppArea />}>
          <Route index element={<Dashboard />} />
          <Route path="new" element={<NewCode />} />
          <Route path="new/:type" element={<Editor />} />
          <Route path="codes/:id" element={<Editor />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<NotFound />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
