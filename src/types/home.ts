/** Home screen data contracts — mirror the verified public backend shapes. */

export type HomeBanner = {
  id: string;
  image: number | string;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
};

export type HomeDestination = {
  id: string;
  name: string;
  state?: string;
  image: number | string;
};

export type StayKind = 'hotel' | 'homestay';

export type HomeStay = {
  id: string;
  kind: StayKind;
  name: string;
  location: string;
  image: number | string;
  /** True for local development fixtures — never real inventory. */
  isFixture?: boolean;
};

export type HomePackage = {
  id: string;
  title: string;
  destination?: string;
  duration?: string;
  image: number | string;
  /** Price is only rendered when a verified value exists. */
  price?: number;
  isFixture?: boolean;
};

export type HomeOffer = {
  id: string;
  title: string;
  description?: string;
  image?: number | string;
  badge?: string;
  isFixture?: boolean;
};

export type HomeData = {
  banners: HomeBanner[];
  destinations: HomeDestination[];
  stays: HomeStay[];
  packages: HomePackage[];
  offers: HomeOffer[];
};
