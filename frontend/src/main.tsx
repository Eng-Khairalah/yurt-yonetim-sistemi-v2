import React from 'react'
import ReactDOM from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router'
import App from './App'
import { ToastProvider } from './components'
import { ConfirmationProvider } from './confirmation-provider'
import './styles.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 20_000, refetchOnWindowFocus: true, retry: 1 },
    mutations: { retry: 0 },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <ConfirmationProvider>
          <BrowserRouter><App /></BrowserRouter>
        </ConfirmationProvider>
      </ToastProvider>
    </QueryClientProvider>
  </React.StrictMode>,
)
