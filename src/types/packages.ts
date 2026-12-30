/**
 * Phase 10 — holiday package contracts.
 * Mirrors the verified `packages` collection shape served by
 * GET /api/packages and GET /api/packages/[id] on the existing backend.
 * Every field is optional-tolerant: the admin schema is free-form, so
 * screens render only what is actually present.
 */

export type PackageItineraryDay = {
  day?: number;
  title?: string;
  destination?: string;
  description?: string;
};

export type PackageCustomField = {
  id?: string;
  section?: 'overview' | 'itinerary' | 'inclusions' | 'essentials' | 'policies' | string;
  fieldName?: string;
  fieldType?: 'text' | 'textarea' | 'list' | string;
  value?: string | string[];
};

export type TravelPackage = {
  id: string;
  title: string;
  description?: string;
  fullDescription?: string;
  /** Free-form duration label as stored by admin (e.g. "7N/8D", "Custom"). */
  duration?: string;
  startingPoint?: string;
  category?: string;
  badge?: string;
  image?: string;
  gallery?: string[];
  /**
   * Package price in the package currency. The website presents this as a
   * per-person starting figure — it is an INDICATIVE price confirmed by the
   * travel team, never a payable amount.
   */
  price?: number;
  currency?: string;
  featured?: boolean;
  inclusions?: string[];
  exclusions?: string[];
  itinerary?: PackageItineraryDay[];
  importantNotes?: string[];
  termsConditions?: string[];
  thingsToCarry?: string[] | { category?: string; items?: string[] }[];
  refundTiers?: { timeframe?: string; refundInfo?: string }[];
  refundPolicyNotes?: string;
  customFields?: PackageCustomField[];
};

/** Fields collected by the package enquiry form (POST /api/package-inquiries). */
export type PackageEnquiryDraft = {
  startDate: string;
  adults: number;
  children: number;
  accommodationType: string;
  budget: string;
  modeOfTravel: string;
  carType: string;
  additionalDetails: string;
};

export type PackageEnquiryResult = {
  inquiryId: string;
  deduplicated?: boolean;
};
