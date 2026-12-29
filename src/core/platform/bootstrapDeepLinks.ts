import { parseDeepLinksFromUrl } from './deepLinkParser';
import {
  notifyStaffLinkPending,
  parseStaffLinkFromUrl,
  storePendingStaffLink,
} from './pendingStaffLink';

export function applyDeepLinkFromString(url: string): void {
  const { staffLink } = parseDeepLinksFromUrl(url);
  if (staffLink) {
    storePendingStaffLink(staffLink);
    notifyStaffLinkPending();
  }
}

export function bootstrapWebDeepLinks(): void {
  const staff = parseStaffLinkFromUrl();
  if (staff) {
    storePendingStaffLink(staff);
    notifyStaffLinkPending();
  }
}
