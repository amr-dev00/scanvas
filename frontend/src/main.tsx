import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@fontsource-variable/readex-pro'
import './index.css'
import './layout.css'
import './app/app.css'
import App from './App'
import { AuthProvider } from './lib/auth'
import { I18nFromAuth } from './lib/I18nFromAuth'
import { ToastProvider } from './lib/toast'

const queryClient = new QueryClient({ defaultOptions: { queries: { refetchOnWindowFocus: false } } })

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
