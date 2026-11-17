import { createContext } from 'react'
import type { LoginCredentials, LoginResponse } from '../types'

export interface AuthContextValue {
  session: LoginResponse | null
  notice: string
  isRestoring: boolean
  restoreError: string
  retryRestore: () => void
  signIn: (credentials: LoginCredentials) => Promise<void>
  signOut: (notice?: string) => Promise<void>
  refreshUser: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
