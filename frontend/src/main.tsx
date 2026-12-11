import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { PublicSite } from './PublicSite'
import './styles.css'
import './public.css'

function RouteView() {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  if (path === '/' || path === '/demo') return <PublicSite page={path === '/demo' ? 'demo' : 'home'} />
  return <App />
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <RouteView />
  </React.StrictMode>,
)
