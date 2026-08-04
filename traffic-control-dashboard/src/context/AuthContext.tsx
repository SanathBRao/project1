import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

type User = {
  name: string
  role: string
  initials: string
}

type AuthContextValue = {
  user: User | null
  login: (email: string, password: string) => void
  logout: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const storageKey = 'traffic-control-user'

function getStoredUser() {
  const raw = window.localStorage.getItem(storageKey)

  if (!raw) {
    return null
  }

  return JSON.parse(raw) as User
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser())

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      login: (email: string) => {
        const nextUser = {
          name: email.split('@')[0] || 'Traffic Admin',
          role: 'Admin Controller',
          initials: 'TA',
        }
        window.localStorage.setItem(storageKey, JSON.stringify(nextUser))
        setUser(nextUser)
      },
      logout: () => {
        window.localStorage.removeItem(storageKey)
        setUser(null)
      },
    }),
    [user],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }

  return context
}
