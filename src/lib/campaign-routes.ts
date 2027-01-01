export const standaloneCampaignRoutes = [
  '/china-march-2027-intake',
  '/china-mbbs-2027-intake',
  '/malaysia-2027-intake',
  '/embed',
] as const;

export function isStandaloneCampaignRoute(pathname: string): boolean {
  return standaloneCampaignRoutes.some(route => pathname === route || pathname.startsWith(`${route}/`));
}
