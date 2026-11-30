import { Customer, SubscriptionFrequency } from '../types';

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const SUBSCRIPTION_FREQUENCY_OPTIONS: {
  value: SubscriptionFrequency;
  label: string;
  shortDesc: string;
}[] = [
  { value: 'Daily', label: 'Daily', shortDesc: 'Every day' },
  { value: 'Alternate', label: 'Alternate Days', shortDesc: 'Every 2nd day' },
  { value: 'Odd', label: 'Odd Dates', shortDesc: '1, 3, 5, 7...' },
  { value: 'Even', label: 'Even Dates', shortDesc: '2, 4, 6, 8...' },
  { value: 'Custom', label: 'Custom Days', shortDesc: 'Pick weekdays' },
];

export function isSubscriptionActiveOnDate(customer: Customer, dateISO: string): boolean {
  if (!customer.active || customer.isOnVacation || !customer.productId) return false;
  const freq: SubscriptionFrequency = customer.subscriptionFrequency || 'Daily';

  if (freq === 'Daily') return true;

  if (freq === 'Alternate') {
    const anchorStr = customer.subscriptionStartDate || dateISO;
    const anchorMs = new Date(`${anchorStr}T00:00:00`).getTime();
    const targetMs = new Date(`${dateISO}T00:00:00`).getTime();
    const diffDays = Math.round((targetMs - anchorMs) / 86400000);
    return Math.abs(diffDays) % 2 === 0;
  }

  if (freq === 'Odd') {
    const dayOfMonth = Number(dateISO.slice(8, 10));
    return dayOfMonth % 2 === 1;
  }

  if (freq === 'Even') {
    const dayOfMonth = Number(dateISO.slice(8, 10));
    return dayOfMonth % 2 === 0;
  }

  if (freq === 'Custom') {
    const days = customer.subscriptionDays || [];
    if (days.length === 0) return false;
    const weekday = new Date(`${dateISO}T00:00:00`).getDay();
    return days.includes(weekday);
  }

  return true;
}

export function formatSubscriptionFrequency(customer: Customer): string {
  const freq: SubscriptionFrequency = customer.subscriptionFrequency || 'Daily';
  if (freq === 'Daily') return 'Daily';
  if (freq === 'Alternate') return 'Alternate Days';
  if (freq === 'Odd') return 'Odd Dates';
  if (freq === 'Even') return 'Even Dates';
  const days = (customer.subscriptionDays || [])
    .slice()
    .sort((a, b) => a - b)
    .map((d) => WEEKDAY_LABELS[d])
    .filter(Boolean);
  return days.length > 0 ? `Custom (${days.join(', ')})` : 'Custom';
}
