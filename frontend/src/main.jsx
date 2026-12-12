import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { MotionConfig } from 'motion/react'
import App from './App'
import { ThemeProvider } from './theme'
import { ToastProvider } from './toast'
import './styles.css'
import './motion-theme.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode><ThemeProvider><MotionConfig reducedMotion="user"><ToastProvider><BrowserRouter><App /></BrowserRouter></ToastProvider></MotionConfig></ThemeProvider></React.StrictMode>
)
