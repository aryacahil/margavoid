'use client'
import { useState, useEffect } from 'react'

export function useTheme() {
  const [dark, setDark] = useState(true)

  useEffect(() => {
    const saved = localStorage.getItem('void-theme')
    setDark(saved ? saved === 'dark' : true)
  }, [])

  const toggle = () => {
    const next = !dark
    setDark(next)
    localStorage.setItem('void-theme', next ? 'dark' : 'light')
  }

  return { dark, toggle }
}

// Helper: pick dark or light value
export const t = (dark: boolean, darkVal: string, lightVal: string) =>
  dark ? darkVal : lightVal