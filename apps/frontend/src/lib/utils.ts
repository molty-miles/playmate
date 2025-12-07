import { clsx } from "clsx";
import type { ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const getTimeSince = (timestamp: string | Date | null | undefined) => {
  if (!timestamp) return "Just now";
  
  try {
    const date = new Date(timestamp);
    if (isNaN(date.getTime())) {
      return "Just now";
    }

    const now = Date.now();
    const then = date.getTime();
    const diff = now - then;

    // If less than 1 minute
    if (diff < 60000) return "Just now";

    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) return `${minutes} min ago`;

    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;

    const days = Math.floor(hours / 24);
    if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;

    // For older dates, show the actual date
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch (error) {
    return "Just now";
  }
};
