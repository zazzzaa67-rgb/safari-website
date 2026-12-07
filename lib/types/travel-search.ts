export type FlightTripType = "one-way" | "round-trip";
export type FlightPriceStatus = "verified" | "unverified";

export type FlightSegment = {
  departureAirport: string;
  departureTime: string;
  arrivalAirport: string;
  arrivalTime: string;
  flightNumber?: string;
};

export type FlightLeg = {
  carrier: string;
  durationMinutes: number;
  segments: FlightSegment[];
};

export type FlightOption = {
  id: string;
  amount: number;
  currency: string;
  priceStatus: FlightPriceStatus;
  outbound: FlightLeg;
  inbound?: FlightLeg;
  cabinClass: string;
};

export type HotelOption = {
  id: string;
  name: string;
  platform: string;
  url?: string;
  propertyType?: string;
  city?: string;
  country?: string;
  starRating?: number;
  guestRating?: number;
  ratingScale?: number;
  nightlyPrice?: number;
  totalPrice?: number;
  currency?: string;
  nights?: number;
};
