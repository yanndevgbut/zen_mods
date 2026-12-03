import type { Plan } from '@/types/app';

export function parseExpectedPlan(values: string[]): Plan | null | 'invalid' {
  if (!values.length) return null;
  const [plan] = values;
  return values.length === 1 && (plan === 'VIP' || plan === 'Free') ? plan : 'invalid';
}

export function resolveDownloadPlan(expected: Plan | null, verified: unknown) {
  if (verified !== 'VIP' && verified !== 'Free') return 'unavailable';
  if (expected && expected !== verified) return 'changed';
  return verified;
}
