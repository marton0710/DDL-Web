import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from 'next-themes'
import { BrowserRouter } from 'react-router'
import App from './App'
import { SessionProvider } from './hooks/useSession'
import './index.css'

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <ThemeProvider attribute="class" storageKey="ddl-theme-preference" defaultTheme="system" enableSystem>
      <SessionProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </SessionProvider>
    </ThemeProvider>
  </StrictMode>,
)
