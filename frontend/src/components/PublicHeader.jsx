import React from 'react'
import { Link } from 'react-router-dom'
import { Moon, Sparkles, Sun } from 'lucide-react'
import { useTheme } from '../theme'

export default function PublicHeader() {
  const { resolved, setPreference } = useTheme()
  return (
    <header className="public-header">
      <Link to="/" className="public-brand" aria-label="BizGrowth AI home">
        <span className="public-brand-mark"><Sparkles size={17}/></span>
        <span>BizGrowth <b>AI</b></span>
      </Link>
      <nav aria-label="Main navigation">
        <Link to="/about">Project overview</Link>
        <Link to="/tour">Guided tour</Link>
      </nav>
      <div className="public-header-actions">
        <button
          type="button"
          className="public-theme-toggle"
          onClick={() => setPreference(resolved === 'dark' ? 'light' : 'dark')}
          aria-label={`Switch to ${resolved === 'dark' ? 'light' : 'dark'} mode`}
        >
          {resolved === 'dark' ? <Sun size={17}/> : <Moon size={17}/>}
        </button>
        <Link className="public-signin" to="/login">Sign in</Link>
      </div>
    </header>
  )
}
