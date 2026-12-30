import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/context/AuthContext';
import type { PackageEnquiryDraft, TravelPackage } from '@/types/packages';

/**
 * Phase 10 in-memory holiday-package draft state.
 *
 * - Never persisted — dies with the app session (same contract as
 *   BookingContext / TransportDraftContext).
 * - Holds the selected package plus a partial enquiry draft so navigating
 *   away and back does not lose input within the session.
 * - Cleared whenever the authenticated account changes or on logout.
 * - No quotes/tokens exist for packages (the backend has no quotation
 *   endpoint) — nothing stale can be invalidated.
 */

export const EMPTY_PACKAGE_ENQUIRY_DRAFT: PackageEnquiryDraft = {
  startDate: '',
  adults: 2,
  children: 0,
  accommodationType: 'Standard',
  budget: '',
  modeOfTravel: 'Road',
  carType: 'Hatchback',
  additionalDetails: '',
};

export type PackageDraftContextValue = {
  /** Package selected for enquiry (detail → enquiry handoff). */
  enquiryPackage: TravelPackage | null;
  setEnquiryPackage: (pkg: TravelPackage | null) => void;
  enquiryDraft: Partial<PackageEnquiryDraft>;
  setEnquiryDraft: (draft: Partial<PackageEnquiryDraft>) => void;
  /** Last submitted enquiry result (for the success screen). */
  lastPackageEnquiry: { inquiryId: string; packageTitle: string } | null;
  setLastPackageEnquiry: (result: PackageDraftContextValue['lastPackageEnquiry']) => void;
  clearPackageState: () => void;
};

const PackageDraftContext = createContext<PackageDraftContextValue | null>(null);

export function PackageDraftProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const [enquiryPackage, setEnquiryPackage] = useState<TravelPackage | null>(null);
  const [enquiryDraft, setEnquiryDraft] = useState<Partial<PackageEnquiryDraft>>({});
  const [lastPackageEnquiry, setLastPackageEnquiry] = useState<PackageDraftContextValue['lastPackageEnquiry']>(null);
  const accountId = useRef<string | null>(null);

  useEffect(() => {
    const id = status === 'authenticated' ? (user?.id ?? null) : null;
    if (accountId.current !== id) {
      setEnquiryPackage(null);
      setEnquiryDraft({});
      setLastPackageEnquiry(null);
    }
    accountId.current = id;
  }, [status, user?.id]);

  const clearPackageState = useCallback(() => {
    setEnquiryPackage(null);
    setEnquiryDraft({});
    setLastPackageEnquiry(null);
  }, []);

  const value = useMemo<PackageDraftContextValue>(
    () => ({
      enquiryPackage,
      setEnquiryPackage,
      enquiryDraft,
      setEnquiryDraft,
      lastPackageEnquiry,
      setLastPackageEnquiry,
      clearPackageState,
    }),
    [enquiryPackage, enquiryDraft, lastPackageEnquiry, clearPackageState]
  );

  return <PackageDraftContext.Provider value={value}>{children}</PackageDraftContext.Provider>;
}

export function usePackageDraft(): PackageDraftContextValue {
  const ctx = useContext(PackageDraftContext);
  if (!ctx) throw new Error('usePackageDraft must be used inside PackageDraftProvider');
  return ctx;
}
