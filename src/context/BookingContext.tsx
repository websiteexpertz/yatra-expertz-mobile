import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/context/AuthContext';
import type { BookingDraft, GuestDetails, RoomSelection } from '@/types/booking';
import type { PropertySummary, StaySearchParams } from '@/types/accommodation';

/**
 * Central in-memory booking draft for the Phase 8 pre-payment flow.
 *
 * - Never persisted (AsyncStorage/SecureStore) — dies with the app session.
 * - Bumping `revision` on every selection change invalidates any stored
 *   quote: consumers must revalidate before showing a total.
 * - Private fields (guestDetails, reviewToken, quote) are cleared whenever
 *   the authenticated account changes or the user logs out.
 */

export type BookingDraftContextValue = {
  draft: BookingDraft | null;
  startDraft: (property: PropertySummary, search: StaySearchParams) => void;
  updateSearch: (search: Partial<StaySearchParams>) => void;
  setRoomSelections: (selections: RoomSelection[]) => void;
  setGuestDetails: (details: GuestDetails | null) => void;
  setQuote: (reviewToken: string | null, quote: BookingDraft['quote']) => void;
  /** Clear quote + token only (selection stays) — used when quote expires/changes. */
  invalidateQuote: () => void;
  clearDraft: () => void;
};

const BookingDraftContext = createContext<BookingDraftContextValue | null>(null);

const EMPTY_GUESTS: GuestDetails = { name: '', email: '', phone: '', specialRequests: '' };

function draftFromProperty(property: PropertySummary, search: StaySearchParams): BookingDraft {
  return {
    property: {
      id: property.id,
      kind: property.kind,
      bookingType: property.bookingType,
      name: property.name,
      location: property.location,
      city: property.city,
      state: property.state,
      image: property.image,
      images: property.images,
      price: property.price,
      maxGuests: property.maxGuests,
      rooms: property.rooms,
    },
    search,
    roomSelections: [],
    guestDetails: null,
    reviewToken: null,
    quote: null,
    revision: 0,
  };
}

export function BookingDraftProvider({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  const accountId = useRef<string | null>(null);

  // Clear private booking state when the account changes or session ends.
  useEffect(() => {
    const id = status === 'authenticated' ? (user?.id ?? null) : null;
    if (accountId.current !== null && accountId.current !== id) {
      setDraft((d) =>
        d
          ? { ...d, guestDetails: null, reviewToken: null, quote: null, revision: d.revision + 1 }
          : d
      );
    }
    accountId.current = id;
  }, [status, user?.id]);

  const startDraft = useCallback((property: PropertySummary, search: StaySearchParams) => {
    setDraft(draftFromProperty(property, search));
  }, []);

  const updateSearch = useCallback((search: Partial<StaySearchParams>) => {
    setDraft((d) =>
      d
        ? {
            ...d,
            search: { ...d.search, ...search },
            roomSelections: [],
            reviewToken: null,
            quote: null,
            revision: d.revision + 1,
          }
        : d
    );
  }, []);

  const setRoomSelections = useCallback((roomSelections: RoomSelection[]) => {
    setDraft((d) =>
      d
        ? { ...d, roomSelections, reviewToken: null, quote: null, revision: d.revision + 1 }
        : d
    );
  }, []);

  const setGuestDetails = useCallback((guestDetails: GuestDetails | null) => {
    setDraft((d) => (d ? { ...d, guestDetails, revision: d.revision + 1 } : d));
  }, []);

  const setQuote = useCallback((reviewToken: string | null, quote: BookingDraft['quote']) => {
    setDraft((d) => (d ? { ...d, reviewToken, quote, revision: d.revision + 1 } : d));
  }, []);

  const invalidateQuote = useCallback(() => {
    setDraft((d) =>
      d ? { ...d, reviewToken: null, quote: null, revision: d.revision + 1 } : d
    );
  }, []);

  const clearDraft = useCallback(() => setDraft(null), []);

  const value = useMemo<BookingDraftContextValue>(
    () => ({
      draft,
      startDraft,
      updateSearch,
      setRoomSelections,
      setGuestDetails,
      setQuote,
      invalidateQuote,
      clearDraft,
    }),
    [draft, startDraft, updateSearch, setRoomSelections, setGuestDetails, setQuote, invalidateQuote, clearDraft]
  );

  return <BookingDraftContext.Provider value={value}>{children}</BookingDraftContext.Provider>;
}

export function useBookingDraft(): BookingDraftContextValue {
  const ctx = useContext(BookingDraftContext);
  if (!ctx) throw new Error('useBookingDraft must be used inside BookingDraftProvider');
  return ctx;
}

export { EMPTY_GUESTS };
