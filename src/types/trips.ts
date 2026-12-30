/**
 * Phase 11 — unified My Trips record model.
 *
 * Every record keeps its SOURCE identity (source + sourceId) so records
 * from different collections can never collide, and keeps the raw backend
 * status strings alongside normalized display categories. Booking,
 * request and enquiry are distinct classifications — an enquiry is never
 * presented as a confirmed trip.
 */

export type TripSource =
  | 'booking'        // bookings collection (hotel/homestay/luxury/package booking)
  | 'cabBooking'     // cabBookings collection (request or confirmed booking)
  | 'enquiry';       // property_inquiries | package_inquiries | serviceBookings

export type TripRecordKind = 'booking' | 'request' | 'enquiry';

export type EnquiryCategory = 'property' | 'package' | 'service';

export type TripService =
  | 'hotel'
  | 'homestay'
  | 'luxury'
  | 'package'
  | 'cab'
  | 'flight'
  | 'bus'
  | 'property-enquiry'
  | 'service';

/** Normalized display status — 'unknown' is honest, never defaults to confirmed. */
export type TripDisplayStatus =
  | 'pending'
  | 'enquiry-submitted'
  | 'awaiting-response'
  | 'payment-pending'
  | 'confirmed'
  | 'completed'
  | 'cancelled'
  | 'failed'
  | 'refund-pending'
  | 'refunded'
  | 'unknown';

export type TripRecord = {
  /** Composite key: `${source}:${sourceId}` — collision-proof. */
  key: string;
  source: TripSource;
  sourceId: string;
  kind: TripRecordKind;
  service: TripService;
  enquiryCategory?: EnquiryCategory;
  title: string;
  subtitle?: string;
  reference?: string;
  destination?: string;
  journeySummary?: string;
  /** ISO date used for sorting/display (departure, check-in or createdAt). */
  journeyDate?: string;
  dateRange?: { start?: string; end?: string };
  createdAt?: string;
  updatedAt?: string;
  /** Raw backend statuses preserved verbatim for accurate interpretation. */
  rawBookingStatus?: string;
  rawPaymentStatus?: string;
  rawEnquiryStatus?: string;
  displayStatus: TripDisplayStatus;
  amount?: number;
  currency?: string;
  image?: string;
  /** Source-specific payload for detail screens (normalized, sanitized). */
  details?: Record<string, unknown>;
};

// --- Accommodation booking (from GET /api/user/bookings) --------------------

export type AccommodationTrip = TripRecord & {
  kind: 'booking' | 'request';
  source: 'booking';
  propertyId?: string;
  propertyType?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  rooms?: number;
  roomType?: string;
};

// --- Cab booking/request (from GET /api/user/cab-bookings) ------------------

export type CabTrip = TripRecord & {
  kind: 'booking' | 'request';
  source: 'cabBooking';
  pickupLocation?: string;
  dropoffLocation?: string;
  pickupAt?: string;
  vehicleCategory?: string;
  passengers?: number;
  tripType?: string;
};

// --- Enquiry (from GET /api/traveller/enquiries?category=all) ---------------

export type EnquiryTrip = TripRecord & {
  kind: 'enquiry';
  source: 'enquiry';
  enquiryCategory: EnquiryCategory;
};

// --- Booking detail (GET /api/bookings?id=) ---------------------------------

export type BookingDocumentMeta = {
  documentId: string;
  documentNumber?: string;
  documentType?: string;
  filename?: string;
  fileSize?: number | null;
  generationStatus?: string;
  generatedAt?: string | null;
  issuedAt?: string | null;
};

export type BookingDetail = {
  id: string;
  bookingReference?: string;
  propertyName?: string;
  propertyType?: string;
  propertyId?: string;
  city?: string;
  checkIn?: string;
  checkOut?: string;
  nights?: number;
  guests?: number;
  rooms?: number;
  roomType?: string;
  roomName?: string;
  basePrice?: number;
  taxes?: number;
  platformFee?: number;
  totalAmount?: number;
  totalPrice?: number;
  currency?: string;
  bookingStatus?: string;
  paymentStatus?: string;
  refundStatus?: string;
  paymentMethod?: string;
  createdAt?: string;
  guestName?: string;
  guestEmail?: string;
  guestPhone?: string;
  specialRequests?: string;
  cancellationReason?: string;
  // Package-booking extras (propertyType === 'package').
  packageId?: string;
  packageTitle?: string;
  accommodationType?: string;
  budget?: string;
  modeOfTravel?: string;
  carType?: string;
  additionalDetails?: string;
  propertyImage?: string;
  documents?: BookingDocumentMeta[];
};

// --- Cab detail (GET /api/user/cab-bookings/[id]) ----------------------------

export type CabBookingDetail = {
  id: string;
  bookingReference?: string;
  status?: string;
  paymentStatus?: string;
  tripType?: string;
  vehicleModel?: string;
  vehicleCategory?: string;
  vehicleFuelType?: string;
  vehicleColor?: string;
  pickupLocation?: string;
  dropoffLocation?: string;
  stops?: string[];
  pickupAt?: string;
  returnAt?: string | null;
  rentalPackage?: string;
  passengers?: number;
  luggage?: number;
  distanceKm?: number;
  fareBase?: number;
  farePerKm?: number;
  driverAllowance?: number;
  roofCarrierFare?: number;
  governmentTax?: number;
  governmentTaxPercent?: number;
  estimatedFare?: number;
  fareCurrency?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  pickupAddress?: string;
  dropAddress?: string;
  specialRequests?: string;
  createdAt?: string;
};

// --- Enquiry detail (GET /api/traveller/enquiries/[category]/[id]) -----------

export type EnquiryDetail = {
  id: string;
  category: EnquiryCategory;
  status?: string;
  createdAt?: string;
  updatedAt?: string | null;
  /** Sanitized customer-visible fields only (server-side allowlist). */
  details: Record<string, unknown>;
};

// --- Transactions (GET /api/traveller/payments) ------------------------------

export type TripTransaction = {
  key: string;
  bookingId?: string | null;
  orderId?: string | null;
  transactionId?: string;
  bookingReference?: string | null;
  propertyName?: string;
  type?: string;
  amount?: number;
  paidAmount?: number;
  currency?: string;
  paymentMethod?: string;
  status?: string;
  paymentStatus?: string;
  refundStatus?: string | null;
  gateway?: string;
  date?: string;
  createdAt?: string;
  checkIn?: string | null;
  checkOut?: string | null;
};
