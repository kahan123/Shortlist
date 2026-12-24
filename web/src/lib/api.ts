'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}
/** Asks the server. A refusal arrives as an error whose message can be shown as it is. */
export async function api<T = any>(path: string, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET', body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api${path}`, { method, headers: body ? { 'content-type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError('No connection. Check your internet and try again.', 0);
  }
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new ApiError((Array.isArray(data?.message) ? data.message[0] : data?.message) || 'That didn’t work. Try again.', r.status);
  return data as T;
}

/** Loads something for a page and keeps it while it is loaded again. */
export function useLoad<T = any>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const turn = useRef(0);
  const reload = useCallback(async () => {
    if (!path) return;
    const me = ++turn.current;
    try {
      const d = await api<T>(path);
      if (me === turn.current) setData(d), setError('');
    } catch (e) {
      if (me === turn.current) setError((e as Error).message);
    }
  }, [path]);
  useEffect(() => {
    void reload();
    return () => void turn.current++;
  }, [reload]);
  return { data, error, reload, setData };
}

/* ------------------------------------------------------------------ words and times */
const TIME: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit' };
export const day = (d: string | Date) => new Date(d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
export const time = (d: string | Date) => new Date(d).toLocaleTimeString('en-IN', TIME).replace(' ', '\u00a0');
export const both = (d: string | Date) => `${day(d)}, ${time(d)}`;
/** “in 3 days”, “in 2 hours”, “4 days ago”. */
export function near(d: string | Date) {
  const ms = new Date(d).getTime() - Date.now();
  const a = Math.abs(ms);
  const [n, unit] = a < 3_600_000 ? [Math.max(1, Math.round(a / 60_000)), 'minute'] : a < 86_400_000 ? [Math.round(a / 3_600_000), 'hour'] : [Math.round(a / 86_400_000), 'day'];
  const words = `${n} ${unit}${n === 1 ? '' : 's'}`;
  return ms > 0 ? `in ${words}` : `${words} ago`;
}
export const lpa = (n: number) => `${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })} LPA`;
/** The value of a date-and-time field, in the time of this computer. */
export const field = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
export const STAGES = ['applied', 'test', 'interview', 'offer', 'hired'] as const;
export const STAGE: Record<string, string> = { applied: 'Applied', test: 'Test', interview: 'Interview', offer: 'Offer', hired: 'Hired', rejected: 'Not selected', withdrawn: 'Withdrawn' };
