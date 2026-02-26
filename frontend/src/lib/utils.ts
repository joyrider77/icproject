import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * Converts a duration bigint from the backend to whole days
 * The backend stores duration as whole days for all task types
 */
export function convertDurationToDays(duration: bigint): number {
  // The backend stores duration as whole days, so we just convert to number
  const durationNumber = Number(duration);
  
  // Ensure it's at least 1 day and return as whole number
  return Math.max(1, Math.round(durationNumber));
}

/**
 * Formats a duration in days with proper German pluralization
 */
export function formatDuration(days: number): string {
  return `${days} Tag${days !== 1 ? 'e' : ''}`;
}

/**
 * Formats a timestamp from the backend to a German date string
 * Backend timestamps are in nanoseconds since Unix epoch
 */
export function formatDate(timestamp: bigint): string {
  const date = new Date(Number(timestamp) / 1000000);
  return date.toLocaleDateString('de-DE', { 
    day: '2-digit', 
    month: '2-digit',
    year: 'numeric'
  });
}

/**
 * Formats a date for HTML date input
 * Backend timestamps are in nanoseconds since Unix epoch
 */
export function formatDateForInput(timestamp: bigint): string {
  const date = new Date(Number(timestamp) / 1000000);
  return date.toISOString().split('T')[0];
}

/**
 * Converts a date string from HTML input to backend timestamp
 * Returns timestamp in nanoseconds since Unix epoch
 */
export function parseInputDate(dateString: string): bigint {
  const date = new Date(dateString);
  return BigInt(date.getTime() * 1000000);
}

/**
 * Calculates duration in days between two dates (inclusive)
 * This matches the backend calculation: end - start + 1
 */
export function calculateDurationDays(startDate: string, endDate: string): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const diffTime = end.getTime() - start.getTime();
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24)) + 1; // +1 for inclusive calculation
  return Math.max(1, diffDays);
}

/**
 * Calculates end date from start date and duration (inclusive)
 * This matches the backend calculation
 */
export function calculateEndDate(startDate: string, durationDays: number): string {
  const start = new Date(startDate);
  const end = new Date(start);
  end.setDate(start.getDate() + durationDays - 1); // -1 because duration includes start day
  return end.toISOString().split('T')[0];
}
