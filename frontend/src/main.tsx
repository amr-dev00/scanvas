import { StrictMode } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import '@fontsource-variable/readex-pro'
import './index.css'
import './layout.css'
import App from './App'
import { AuthProvider, ME_KEY, useAuth } from './lib/auth'
import type { PublicUser } from './lib/auth'
import { I18nProvider } from './i18n/i18n'
import { ToastProvider } from './lib/toast'

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } })

/** Feeds the signed-in user's locale into i18n and stores the server's answer after a switch. */
function I18nFromAuth({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  return (
    <I18nProvider
      signedIn={Boolean(user)}
      userLocale={user?.locale ?? null}
      onUserUpdated={(u) => qc.setQueryData(ME_KEY, u as PublicUser)}
    >
      {children}
    </I18nProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <I18nFromAuth>
          <ToastProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </ToastProvider>
        </I18nFromAuth>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
