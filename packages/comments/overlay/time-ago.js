// ============================================================================
// Time Ago
// ============================================================================
//
// Says how long ago a comment was made or resolved, in a few words.

/**
 * Describes how long ago a moment was.
 *
 * @param iso - The moment, as an ISO date string
 * @returns Words such as "just now", "4 min ago" or "yesterday"
 */
export function timeAgo(iso) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (!Number.isFinite(minutes)) return '';
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}
