import { createContext } from 'react';

export type Tone = 'info' | 'success' | 'error';
export type Notify = (message: string, tone?: Tone) => void;

export const ToastCtx = createContext<Notify | null>(null);
