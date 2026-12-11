import { createContext } from 'react'

export type ToastTone = 'success' | 'error'
export type ToastItem = { id: number; tone: ToastTone; message: string }
export type ToastContextValue = { show: (message: string, tone?: ToastTone) => void }

export const ToastContext = createContext<ToastContextValue | null>(null)
