import { deliveryFee, distanceKm } from "./geo";
import type { Item, LatLng } from "./types";

export const deliverySearchEnabled =
  process.env.NEXT_PUBLIC_DELIVERY_SEARCH_DEMO === "1";

export type AddressFields = {
  street: string;
  unit: string;
  city: string;
  postalCode: string;
};

export type Destination = AddressFields & {
  id: string;
  label: string;
  country: "IN";
  source: "lookup" | "manual";
  coordinates: LatLng;
};

export type DeliveryQuote = {
  itemId: string;
  destination: Destination;
  fee: number;
};

type Coverage = "available" | "outside" | "unknown";
type Fixture = Omit<Destination, "source" | "unit" | "label" | "country"> & {
  coverage: Coverage;
};

const FIXTURES: Fixture[] = [
  {
    id: "koramangala-80",
    street: "80 Feet Road, Koramangala",
    city: "Bengaluru",
    postalCode: "560034",
    coordinates: { lat: 12.9347, lng: 77.6258 },
    coverage: "available",
  },
  {
    id: "hal-80",
    street: "80 Feet Road, HAL 3rd Stage",
    city: "Bengaluru",
    postalCode: "560075",
    coordinates: { lat: 12.9728, lng: 77.6487 },
    coverage: "available",
  },
  {
    id: "hebbal-service-road",
    street: "Service Road, near the Hebbal Flyover and the Bengaluru–Bellary Road junction",
    city: "Bengaluru",
    postalCode: "560024",
    coordinates: { lat: 13.0488, lng: 77.5902 },
    coverage: "unknown",
  },
  {
    id: "mysuru-temple",
    street: "Temple Road, Vani Vilas Mohalla",
    city: "Mysuru",
    postalCode: "570002",
    coordinates: { lat: 12.3218, lng: 76.6279 },
    coverage: "outside",
  },
];

export const DEMO_ADDRESS_QUERY = "80 Feet Road";

const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");

function destinationFor(fixture: Fixture, source: Destination["source"], unit = ""): Destination {
  const { id, street, city, postalCode, coordinates } = fixture;
  return {
    id: unit ? `${id}:${normalize(unit)}` : id,
    street,
    city,
    postalCode,
    unit,
    coordinates,
    country: "IN",
    source,
    label: [street, unit, `${city} ${postalCode}`].filter(Boolean).join(", "),
  };
}

export type AddressFailure = "offline" | "timeout" | "throttled" | "unavailable";

export class AddressRequestError extends Error {
  constructor(readonly reason: AddressFailure) {
    super(reason);
  }
}

async function respond(signal: AbortSignal, milliseconds = 320) {
  signal.throwIfAborted();
  await new Promise<void>((resolve, reject) => {
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, milliseconds);
    signal.addEventListener("abort", abort, { once: true });
  });
  signal.throwIfAborted();
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new AddressRequestError("offline");
  }
}

const LOOKUP_FAILURES = new Map<string, AddressFailure>([
  ["demo timeout", "timeout"],
  ["demo busy", "throttled"],
  ["demo retry", "unavailable"],
]);

export async function lookupAddresses(query: string, signal: AbortSignal, retry = false) {
  const text = normalize(query);
  const failure = LOOKUP_FAILURES.get(text);
  await respond(signal, text === "koramangala" ? 900 : 320);
  if (failure && !retry) throw new AddressRequestError(failure);

  const search = failure ? normalize(DEMO_ADDRESS_QUERY) : text;
  const words = search.split(/[\s,]+/).filter(Boolean);
  return FIXTURES.filter((fixture) => {
    const label = normalize(`${fixture.street} ${fixture.city} ${fixture.postalCode}`);
    return words.every((word) => label.includes(word));
  }).map((fixture) => destinationFor(fixture, "lookup"));
}

export async function resolveManualAddress(fields: AddressFields, signal: AbortSignal) {
  await respond(signal);
  const fixture = FIXTURES.find(
    ({ street, city, postalCode }) =>
      normalize(fields.street) === normalize(street) &&
      normalize(fields.city) === normalize(city) &&
      fields.postalCode.trim() === postalCode,
  );
  return fixture ? destinationFor(fixture, "manual", fields.unit.trim()) : null;
}

export function quoteForDestination(item: Item, destination: Destination): DeliveryQuote | null {
  const fixture = FIXTURES.find(({ id }) => id === destination.id.split(":")[0]);
  if (
    !item.deliveryAvailable ||
    fixture?.coverage !== "available" ||
    fixture.coordinates.lat !== destination.coordinates.lat ||
    fixture.coordinates.lng !== destination.coordinates.lng
  ) return null;

  return {
    itemId: item.id,
    destination,
    fee: deliveryFee(item.size, distanceKm(item.location, destination.coordinates)),
  };
}

export async function checkDestination(
  destination: Destination,
  item: Item | undefined,
  signal: AbortSignal,
): Promise<{ decision: Coverage; quote: DeliveryQuote | null }> {
  await respond(signal);
  const fixture = FIXTURES.find(({ id }) => id === destination.id.split(":")[0]);
  const quote = item ? quoteForDestination(item, destination) : null;
  const decision = item && !item.deliveryAvailable
    ? "outside"
    : fixture?.coverage ?? "unknown";
  return { decision, quote };
}
