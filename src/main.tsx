import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ThemeProvider } from 'next-themes'
import { BrowserRouter } from 'react-router'
import App from './App'
import { SessionProvider } from './hooks/useSession'
import './index.css'

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    {/* 首屏主题已由 index.html 设置，客户端不再执行 next-themes 的服务端初始化脚本。 */}
    <ThemeProvider attribute="class" storageKey="ddl-theme-preference" scriptProps={{ type: 'text/plain' }}>
      <SessionProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </SessionProvider>
    </ThemeProvider>
  </StrictMode>,
)
