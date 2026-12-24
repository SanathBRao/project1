import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

export type UserRole = 'admin' | 'ambulance' | 'dispatch' | 'driver' | 'dispatcher'

export function normalizeRole(role: UserRole): 'admin' | 'ambulance' | 'dispatch' {
  if (role === 'driver' || role === 'ambulance') return 'ambulance'
  if (role === 'dispatcher' || role === 'dispatch') return 'dispatch'
  return 'admin'
}

export function getRoleDashboardPath(_role?: UserRole | null): string {
  return '/admin/dashboard'
}

export function getRoleLoginPath(_role?: UserRole | null): string {
  return '/admin/login'
}

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
  roleLabel: string
  initials: string
  badgeId?: string
  ambulanceId?: string
  hospitalName?: string
  department?: string
  phone?: string
  vehicleModel?: string
  stationId?: string
}

export interface RegisterPayload {
  name: string
  email: string
  password?: string
  role: UserRole
  badgeId?: string
  ambulanceId?: string
  hospitalName?: string
  department?: string
  phone?: string
  vehicleModel?: string
  stationId?: string
}

interface AuthContextValue {
  user: User | null
  registeredUsers: User[]
  login: (email: string, role?: UserRole, customUser?: Partial<User>) => void
  register: (payload: RegisterPayload) => User
  logout: () => void
  deleteUser?: (id: string) => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

const CURRENT_USER_KEY = 'stms_current_user'
const REGISTERED_USERS_KEY = 'stms_registered_accounts'

// Default seed accounts for instant login
export const DEFAULT_ACCOUNTS: Record<'admin' | 'ambulance' | 'dispatch', User> = {
  admin: {
    id: 'USR-ADM-01',
    name: 'Chief Traffic Officer',
    email: 'admin@stms.gov.in',
    role: 'admin',
    roleLabel: 'Traffic Operations Controller',
    initials: 'TO',
    department: 'Bengaluru Traffic Police Command Hub',
    badgeId: 'BTP-CTRL-882',
    phone: '+91 80 2294 2222',
  },
  ambulance: {
    id: 'USR-AMB-01',
    name: 'Ravi Kumar (Pilot)',
    email: 'ambulance@108.gov.in',
    role: 'ambulance',
    roleLabel: 'Emergency Ambulance Pilot',
    initials: 'RK',
    ambulanceId: 'AMB-108-KA-01',
    badgeId: '108-PLT-402',
    hospitalName: 'Victoria Hospital Super Specialty Base Hub',
    phone: '+91 98450 10801',
    vehicleModel: 'Force Traveller ALS (Type D)',
  },
  dispatch: {
    id: 'USR-DIS-01',
    name: 'Pooja Hegde',
    email: 'dispatch@108.gov.in',
    role: 'dispatch',
    roleLabel: '108 Emergency Dispatcher & ER Liaison',
    initials: 'PH',
    badgeId: '108-DSP-119',
    hospitalName: 'Victoria Hospital Emergency Command',
    stationId: 'KA-BLR-CTRL-108',
    phone: '+91 80 108 0000',
  },
}

function getStoredUser(): User | null {
  try {
    const raw = window.localStorage.getItem(CURRENT_USER_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function getStoredRegisteredUsers(): User[] {
  try {
    const raw = window.localStorage.getItem(REGISTERED_USERS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
    return Object.values(DEFAULT_ACCOUNTS)
  } catch {
    return Object.values(DEFAULT_ACCOUNTS)
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getStoredUser() || DEFAULT_ACCOUNTS.admin)
  const [registeredUsers, setRegisteredUsers] = useState<User[]>(() => getStoredRegisteredUsers())

  const value = useMemo<AuthContextValue>(() => ({
    user,
    registeredUsers,
    login: (email: string, role?: UserRole, customUser?: Partial<User>) => {
      const registered = getStoredRegisteredUsers()
      const found = registered.find((u) => u.email.toLowerCase() === email.toLowerCase())

      const requestedRole: UserRole = role || found?.role || (
        email.includes('ambulance') || email.includes('driver')
          ? 'ambulance'
          : email.includes('dispatch')
          ? 'dispatch'
          : 'admin'
      )

      const normRole = normalizeRole(requestedRole)
      const base = found || DEFAULT_ACCOUNTS[normRole]

      const nameParts = (customUser?.name || base.name || email.split('@')[0]).split(' ')
      const initials = nameParts.length >= 2
        ? `${nameParts[0][0]}${nameParts[1][0]}`.toUpperCase()
        : (nameParts[0] || 'TA').substring(0, 2).toUpperCase()

      const finalUser: User = {
        ...base,
        id: customUser?.id || base.id || `USR-${Math.floor(1000 + Math.random() * 9000)}`,
        name: customUser?.name || base.name,
        email: email,
        role: normRole,
        roleLabel: normRole === 'admin'
          ? 'Traffic Operations Controller'
          : normRole === 'ambulance'
          ? 'Emergency Ambulance Pilot'
          : '108 Emergency Dispatcher & ER Liaison',
        initials,
        badgeId: customUser?.badgeId || base.badgeId,
        ambulanceId: customUser?.ambulanceId || base.ambulanceId,
        hospitalName: customUser?.hospitalName || base.hospitalName,
        department: customUser?.department || base.department,
        phone: customUser?.phone || base.phone,
        vehicleModel: customUser?.vehicleModel || base.vehicleModel,
        stationId: customUser?.stationId || base.stationId,
      }

      window.localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(finalUser))
      setUser(finalUser)
    },

    register: (payload: RegisterPayload): User => {
      const normRole = normalizeRole(payload.role)
      const nameParts = payload.name.trim().split(' ')
      const initials = nameParts.length >= 2
        ? `${nameParts[0][0]}${nameParts[1][0]}`.toUpperCase()
        : payload.name.substring(0, 2).toUpperCase()

      const newUser: User = {
        id: `USR-${normRole.toUpperCase().substring(0, 3)}-${Math.floor(1000 + Math.random() * 9000)}`,
        name: payload.name,
        email: payload.email,
        role: normRole,
        roleLabel: normRole === 'admin'
          ? 'Traffic Operations Controller'
          : normRole === 'ambulance'
          ? 'Emergency Ambulance Pilot'
          : '108 Emergency Dispatcher & ER Liaison',
        initials,
        badgeId: payload.badgeId || `${normRole.toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
        ambulanceId: payload.ambulanceId || (normRole === 'ambulance' ? 'AMB-108-KA-01' : undefined),
        hospitalName: payload.hospitalName || 'Victoria Hospital Emergency Hub',
        department: payload.department || 'Emergency Traffic Operations Command',
        phone: payload.phone,
        vehicleModel: payload.vehicleModel || 'Force Traveller ALS Unit',
        stationId: payload.stationId || 'KA-108-HUB',
      }

      const existing = getStoredRegisteredUsers().filter((u) => u.email.toLowerCase() !== payload.email.toLowerCase())
      const updatedList = [...existing, newUser]
      window.localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(updatedList))
      setRegisteredUsers(updatedList)

      window.localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(newUser))
      setUser(newUser)
      return newUser
    },

    deleteUser: (id: string) => {
      const updatedList = registeredUsers.filter((u) => u.id !== id)
      window.localStorage.setItem(REGISTERED_USERS_KEY, JSON.stringify(updatedList))
      setRegisteredUsers(updatedList)
    },

    logout: () => {
      window.localStorage.removeItem(CURRENT_USER_KEY)
      window.localStorage.removeItem('token')
      setUser(null)
    },
  }), [user, registeredUsers])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
