import { permanentRedirect } from 'next/navigation';

/**
 * Legacy /partnership route consolidated into /b2b so EduExpress maintains one
 * authoritative B2B Partner Desk without leaking outdated wholesale pricing on B2C pages.
 */
export default function LegacyPartnershipRedirectPage() {
  permanentRedirect('/b2b');
}
