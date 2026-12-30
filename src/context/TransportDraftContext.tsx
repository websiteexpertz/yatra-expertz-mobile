import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/context/AuthContext';
import type {
  BusEnquiryDraft,
  CabBookingRequest,
  CabVehicle,
  EnquiryContact,
  FlightEnquiryDraft,
} from '@/types/transport';

/**
 * Phase 9 in-memory transportation draft/session state.
 *
 * - Never persisted (no AsyncStorage/SecureStore) — dies with the app
 *   session, matching the BookingContext contract.
 * - Holds partial flight/bus enquiry drafts so navigating away and back
 *   does not lose input within the session.
 * - Holds the cab booking REQUEST summary plus its guest-scoped
 *   cabAccessToken in memory only. The token authorises reads of that one
 *   pending request; it is cleared on account change or logout.
 * - Cleared private fields whenever the authenticated account changes.
 */

export type TransportDraftContextValue = {
  flightDraft: Partial<FlightEnquiryDraft> | null;
  busDraft: Partial<BusEnquiryDraft> | null;
  setFlightDraft: (draft: Partial<FlightEnquiryDraft> | null) => void;
  setBusDraft: (draft: Partial<BusEnquiryDraft> | null) => void;
  /** Last submitted enquiry result (for success screens). */
  lastEnquiry: { kind: 'flight' | 'bus'; bookingId: string } | null;
  setLastEnquiry: (result: { kind: 'flight' | 'bus'; bookingId: string } | null) => void;
  /** In-session cab booking request + guest token. */
  cabSession: {
    booking: CabBookingRequest;
    vehicle: CabVehicle | null;
    pickupLocation: string;
    dropoffLocation: string;
  } | null;
  setCabSession: (session: TransportDraftContextValue['cabSession']) => void;
  clearTransportState: () => void;
};

const TransportDraftContext = createContext<TransportDraftContextValue | null>(null);

export const EMPTY_ENQUIRY_CONTACT: EnquiryContact = { fullName: '', email: '', mobile: '' };

export function TransportDraftProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const [flightDraft, setFlightDraft] = useState<Partial<FlightEnquiryDraft> | null>(null);
  const [busDraft, setBusDraft] = useState<Partial<BusEnquiryDraft> | null>(null);
  const [lastEnquiry, setLastEnquiry] = useState<TransportDraftContextValue['lastEnquiry']>(null);
  const [cabSession, setCabSession] = useState<TransportDraftContextValue['cabSession']>(null);
  const accountId = useRef<string | null>(null);

  // Clear all private draft/session state when the account changes,
  // on logout, and when a different account signs in.
  useEffect(() => {
    const id = status === 'authenticated' ? (user?.id ?? null) : null;
    if (accountId.current !== id) {
      setFlightDraft(null);
      setBusDraft(null);
      setLastEnquiry(null);
      setCabSession(null);
    }
    accountId.current = id;
  }, [status, user?.id]);

  const clearTransportState = useCallback(() => {
    setFlightDraft(null);
    setBusDraft(null);
    setLastEnquiry(null);
    setCabSession(null);
  }, []);

  const value = useMemo<TransportDraftContextValue>(
    () => ({
      flightDraft,
      busDraft,
      setFlightDraft,
      setBusDraft,
      lastEnquiry,
      setLastEnquiry,
      cabSession,
      setCabSession,
      clearTransportState,
    }),
    [flightDraft, busDraft, lastEnquiry, cabSession, clearTransportState]
  );

  return <TransportDraftContext.Provider value={value}>{children}</TransportDraftContext.Provider>;
}

export function useTransportDraft(): TransportDraftContextValue {
  const ctx = useContext(TransportDraftContext);
  if (!ctx) throw new Error('useTransportDraft must be used inside TransportDraftProvider');
  return ctx;
}
