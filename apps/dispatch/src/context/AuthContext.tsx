import React, { createContext, useContext, useEffect, useState } from 'react'
import { getMe, login as apiLogin, UserProfile } from '../services/api'

interface AuthContextType {
  user: UserProfile | null
  token: string | null
  loading: boolean
  login: (identifier: string, pass: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [token, setToken] = useState<string | null>(localStorage.getItem('stms_dispatch_token'))
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const initAuth = async () => {
      if (token) {
        try {
          const profile = await getMe()
          setUser(profile)
        } catch {
          // Token expired or invalid
          localStorage.removeItem('stms_dispatch_token')
          setToken(null)
          setUser(null)
        }
      }
      setLoading(false)
    }
    initAuth()
  }, [token])

  const login = async (identifier: string, pass: string) => {
    const res = await apiLogin(identifier, pass)
    const jwt = res.access_token
    localStorage.setItem('stms_dispatch_token', jwt)
    setToken(jwt)
    const profile = await getMe()
    setUser(profile)
  }

  const logout = () => {
    localStorage.removeItem('stms_dispatch_token')
    setToken(null)
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, token, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
