import type { Plan } from '@/types/app';

export function parseExpectedPlan(values: string[]): Plan | null | 'invalid' {
  if (!values.length) return null;
  const [plan] = values;
  return values.length === 1 && (plan === 'VIP' || plan === 'Free') ? plan : 'invalid';
}

// The client-supplied plan never authorizes or shapes the download response;
// the verified database plan is the only authority. Kept for legacy callers.
export function resolveDownloadPlan(_expected: Plan | null, verified: unknown) {
  if (verified !== 'VIP' && verified !== 'Free') return 'unavailable';
  return verified;
}
