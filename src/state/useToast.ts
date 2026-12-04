import { useContext } from 'react';
import { ToastCtx, type Notify } from './toastContext';

export function useToast(): Notify {
  const value = useContext(ToastCtx);
  if (!value) throw new Error('useToast must be used inside ToastProvider');
  return value;
}
