export type Service = {
  slug: string;
  title: string;
  description: string;
  details: string;
  highlights: string[];
  icon: string;
  image: string;
};

export type Destination = { slug?: string; name: string; subtitle: string; image: string };
export type RoomOccupancyType = "double" | "triple" | "quadruple";
export type RoomOccupancyPrice = {
  occupancy_type: RoomOccupancyType;
  price: number;
  currency: string;
};
export type TravelPackage = {
  id?: string;
  slug?: string;
  title: string;
  category: string;
  description: string;
  duration: string;
  image: string;
  price?: number | null;
  currency?: string;
  durationDays?: number | null;
  durationNights?: number | null;
  featured?: boolean;
  makkahHotelName?: string;
  madinahHotelName?: string;
  roomPrices?: RoomOccupancyPrice[];
  visaCountry?: string;
  visaType?: string;
  visaProcessingDays?: number | null;
  visaRequirements?: string[];
  sectionId?: string | null;
  sectionName?: string | null;
};
