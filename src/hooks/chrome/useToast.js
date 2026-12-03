import { useContext } from 'react'
import { ToastContext } from '@context/toasts/ToastContext'

/**
 * @returns {(message: string, type?: 'success' | 'error', duration?: number) => void}
 *   the `addToast` function. Must be called within a <ToastProvider>.
 */
export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used within ToastProvider')
  return context
}
