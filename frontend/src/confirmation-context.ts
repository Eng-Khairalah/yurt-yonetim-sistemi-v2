import { createContext } from 'react'

export type ConfirmationRequest = {
  title: string
  description: string
  affectedRecord: string
  currentState?: string
  proposedState?: string
  consequences: string
  confirmLabel?: string
  tone?: 'danger' | 'primary'
}

export type ConfirmationContextValue = { confirm: (request: ConfirmationRequest) => Promise<boolean> }
export const ConfirmationContext = createContext<ConfirmationContextValue | null>(null)
