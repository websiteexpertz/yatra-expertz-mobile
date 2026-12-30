/**
 * Phase 9 — native transportation types.
 *
 * Capability model (verified against the isolated backend + website):
 * - flights / buses : enquiry-only. POST /api/service-bookings persists a
 *   pending enquiry; no inventory, pricing or ticketing exists.
 * - cabs            : booking-preparation. POST /api/cab-bookings creates a
 *   pending, unpaid request — never a confirmed booking or payment.
 * - trains          : information only. Schedule/station data from the
 *   labelled synthetic dataset; live tracking is honestly unavailable.
 */

export type TransportKind = 'flight' | 'bus' | 'cab' | 'train';

export type EnquiryContact = {
  fullName: string;
  email: string;
  mobile: string;
};

export type FlightEnquiryDraft = {
  tripType: 'oneway' | 'round';
  from: string;
  to: string;
  departureDate: string; // YYYY-MM-DD
  returnDate: string; // YYYY-MM-DD, round trips only
  travelClass: 'economy' | 'premium-economy' | 'business' | 'first';
  adults: number;
  children: number;
  infants: number;
  preferredAirline: string;
  mealPreference: string;
  message: string;
};

export type BusEnquiryDraft = {
  tripType: 'oneway' | 'round';
  from: string;
  to: string;
  departureDate: string;
  returnDate: string;
  busType: string;
  passengers: number;
  preferredOperator: string;
  message: string;
};

export type TransportEnquiryResult = {
  bookingId: string;
  deduplicated?: boolean;
};

/** Row from GET /api/traveller/enquiries?category=service (read-only). */
export type TravellerServiceEnquiry = {
  id: string;
  category: 'service';
  serviceType?: string | null;
  reference?: string;
  status?: string;
  summary?: {
    fullName?: string | null;
    from?: string | null;
    to?: string | null;
    departureDate?: string | null;
    travelClass?: string | null;
  } | null;
  createdAt?: string;
};

// --- Cabs ---------------------------------------------------------------

export type CabVehicle = {
  id: string;
  model: string;
  category: string;
  fuelType: string;
  color: string;
  seats: number;
  luggageCapacity: number;
  baseFare: number;
  perKmRate: number;
  taxPercent: number;
  driverAllowance: number;
  roofCarrierAvailable: boolean;
  image?: string;
};

export type CabRouteEstimate = {
  distanceKm: number;
  durationMinutes: number;
  pickupLabel?: string;
  dropoffLabel?: string;
};

export type CabTripDetails = {
  tripType: 'one-way' | 'round-trip' | 'airport-transfer' | 'hourly-rental';
  pickupDate: string; // YYYY-MM-DD
  pickupTime: string; // HH:mm
  returnDate?: string;
  returnTime?: string;
  passengers: number;
  luggage: number;
  stops: string[];
  roofCarrier: boolean;
  specialRequests: string;
};

export type CabBookingRequest = {
  bookingId: string;
  bookingReference: string;
  status: string;
  paymentStatus: string;
  estimatedFare: number;
  vehicleModel?: string;
  vehicleCategory?: string;
  pickupAt?: string;
  /** Guest-scoped token — memory only, never persisted. */
  cabAccessToken?: string;
};

// --- Trains ---------------------------------------------------------------

export type RailwayCapabilities = {
  dataset: {
    datasetEnabled: boolean;
    dataVersion?: string;
    stationSearch: boolean;
    trainSearch: boolean;
    routeSearch: boolean;
    schedule: boolean;
    verifiedClasses: boolean;
    liveTracking: boolean;
    sourceUpdatedAt?: string;
    disclaimer?: string;
  };
};

export type RailwayStation = {
  code: string;
  name: string;
  city?: string;
};

export type RailwayClassFare = {
  cls?: string;
  fare?: number;
  availability?: string;
};

export type RailwayTrainSummary = {
  trainNumber: string;
  trainName?: string;
  fromStation?: string;
  toStation?: string;
  fromCode?: string;
  toCode?: string;
  departureTime?: string;
  arrivalTime?: string;
  duration?: string;
  classes?: RailwayClassFare[];
  dataType?: string;
};

export type RailwaySearchResult = {
  trains: RailwayTrainSummary[];
  date?: string;
};

export type RailwayScheduleStop = {
  stationCode?: string;
  stationName?: string;
  arrival?: string;
  departure?: string;
  dayOffset?: number;
  distance?: number;
};

export type RailwaySchedule = {
  trainNumber?: string;
  trainName?: string;
  runsOnDays?: string;
  fromStation?: string;
  toStation?: string;
  stops: RailwayScheduleStop[];
};
