// DAWNPATH.SOLAR — Intelligent property address finder
// Customized for the broadest range and scope of selection.
//
// Auto-detects input type from free-text and routes to the appropriate geocoding
// / place-resolution strategy. Accepted input types:
//   1. street_address   — "1234 Innovation Way, Austin TX 78758"
//   2. business         — "Acme Logistics"  (resolved via Nominatim search + structured query)
//   3. website          — "acme.com" / "https://acme.com"  (derive business name from domain)
//   4. phone            — "+1 512-555-0199"  (E.164 normalize; flag for partner follow-up)
//   5. parcel           — "APN 123-456-789" or "Parcel 12345678"
//   6. coords           — "30.2672, -97.7431" or "lat:30.2672 lng:-97.7431"
//   7. pluscode         — "8H49QJ4J+5X" or "8H49QJ4J+5X,Austin"
//   8. what3words       — "filled.count.soap"
//   9. zip              — "78758" / "78758-1234" / "SW1A 2AA"
//  10. free_text        — anything else

export type AddressInputType =
  | "street_address"
  | "business"
  | "website"
  | "phone"
  | "parcel"
  | "coords"
  | "pluscode"
  | "what3words"
  | "zip"
  | "free_text";

export interface DetectedInput {
  type: AddressInputType;
  normalized: string;
  confidence: number; // 0–1 detection confidence
  hint: string;       // human-readable explanation
}

// --- Detector functions ---
function tryCoords(s: string): boolean {
  // "30.2672, -97.7431" or "lat:30.2672 lng:-97.7431" or "30.2672 -97.7431"
  const m = s.match(/(-?\d{1,3}\.\d{3,8})\s*[, ]\s*(-?\d{1,3}\.\d{3,8})/);
  if (!m) return false;
  const lat = parseFloat(m[1]);
  const lng = parseFloat(m[2]);
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

function tryPlusCode(s: string): boolean {
  // Open Location Code: e.g. "8H49QJ4J+5X" or "8H49QJ4J+5X,Austin"
  return /^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}(?:,|$|@)/i.test(s.trim());
}

function tryWhat3Words(s: string): boolean {
  // "filled.count.soap" — 3 lowercase words separated by dots
  return /^[a-z]+\.[a-z]+\.[a-z]+$/i.test(s.trim());
}

function tryPhone(s: string): boolean {
  const cleaned = s.replace(/[\s.-]/g, "");
  return /^\+?\d{7,15}$/.test(cleaned) || /^\+\d{1,3}\s?\(?\d{3}\)?\s?\d{3}[\s-]?\d{4}$/.test(s.trim());
}

function tryWebsite(s: string): boolean {
  return /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/[^\s]*)?$/i.test(s.trim()) && !s.includes(" ");
}

function tryParcel(s: string): boolean {
  return /\b(apn|parcel|folio|lot)\s?[:#]?\s?[\w-]{4,}/i.test(s);
}

function tryZip(s: string): boolean {
  const t = s.trim();
  return /^\d{5}(-\d{4})?$/.test(t) ||
    /^[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}$/i.test(t) ||
    /^\d{5}$/.test(t) || // DE/FR
    /^\d{3}-\d{4}$/.test(t); // JP
}

function tryStreetAddress(s: string): boolean {
  // Starts with a house number, OR contains street/avenue/road/etc.
  return /^\d+\s+\S+/.test(s.trim()) ||
    /\b(street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln|way|court|ct|place|pl|trail|trl|parkway|pkwy|circle|cir)\b/i.test(s) ||
    /\b(strasse|straße|gasse|weg|platz|allee|ring)\b/i.test(s) ||
    /\b(rue|avenue|boulevard|route|chemin|place|allée)\b/i.test(s) ||
    /\b(chōme|chome|chō|banchi|bancho|番地|丁目)\b/i.test(s);
}

// --- Main detector ---
export function detectInputType(raw: string): DetectedInput {
  const s = raw.trim();
  if (!s) return { type: "free_text", normalized: "", confidence: 0, hint: "Empty input." };

  // Coords has highest specificity — check first.
  if (tryCoords(s)) {
    return {
      type: "coords",
      normalized: s,
      confidence: 0.97,
      hint: "Lat/lng coordinates detected — will resolve to nearest addressable parcel.",
    };
  }
  if (tryPlusCode(s)) {
    return {
      type: "pluscode",
      normalized: s,
      confidence: 0.95,
      hint: "Open Location Code (Plus Code) detected — works without a street address.",
    };
  }
  if (tryWhat3Words(s)) {
    return {
      type: "what3words",
      normalized: s.toLowerCase(),
      confidence: 0.93,
      hint: "what3words detected — resolves to a 3m × 3m square anywhere on Earth.",
    };
  }
  if (tryPhone(s)) {
    const cleaned = s.replace(/[\s.-]/g, "");
    const normalized = cleaned.startsWith("+") ? cleaned : cleaned.startsWith("00") ? "+" + cleaned.slice(2) : cleaned;
    return {
      type: "phone",
      normalized,
      confidence: 0.9,
      hint: "Phone number detected — partner will confirm property by phone lookup.",
    };
  }
  if (tryWebsite(s)) {
    const normalized = s.replace(/^https?:\/\//i, "").replace(/\/.*$/, "").toLowerCase();
    return {
      type: "website",
      normalized,
      confidence: 0.92,
      hint: `Website detected — will derive business name from "${normalized}" and locate registered premises.`,
    };
  }
  if (tryParcel(s)) {
    const m = s.match(/(?:apn|parcel|folio|lot)\s?[:#]?\s?([\w-]{4,})/i);
    return {
      type: "parcel",
      normalized: (m?.[1] || s).toUpperCase(),
      confidence: 0.88,
      hint: "Parcel / APN / folio number detected — resolves via county parcel registry.",
    };
  }
  if (tryStreetAddress(s)) {
    return {
      type: "street_address",
      normalized: s,
      confidence: 0.86,
      hint: "Street address detected — will geocode and show parcel/property preview.",
    };
  }
  if (tryZip(s)) {
    return {
      type: "zip",
      normalized: s.toUpperCase(),
      confidence: 0.7,
      hint: "Postal/ZIP code detected — will center the map on the postal area; property precision follows.",
    };
  }
  // Business name fallback — short single token cluster, no digits at start.
  if (/^[\w&.'’-]+(?:\s[\w&.'’-]+){0,4}$/.test(s) && !/^\d/.test(s)) {
    return {
      type: "business",
      normalized: s,
      confidence: 0.55,
      hint: `Likely a business name ("${s}") — will search places and registered addresses.`,
    };
  }
  return {
    type: "free_text",
    normalized: s,
    confidence: 0.4,
    hint: "Free-text query — will run a broad place + address search.",
  };
}

// --- Nominatim query builder (server-side proxy uses this) ---
export function buildGeocodeQuery(detected: DetectedInput): {
  q?: string;
  street?: string;
  postalcode?: string;
  structured?: boolean;
  lat?: number;
  lng?: number;
} {
  switch (detected.type) {
    case "coords": {
      const m = detected.normalized.match(/(-?\d{1,3}\.\d{3,8})\s*[, ]\s*(-?\d{1,3}\.\d{3,8})/);
      if (m) return { lat: parseFloat(m[1]), lng: parseFloat(m[2]), structured: true };
      return { q: detected.normalized };
    }
    case "pluscode":
    case "what3words":
      return { q: detected.normalized };
    case "zip":
      return { postalcode: detected.normalized, structured: true };
    case "street_address":
      return { q: detected.normalized };
    case "business":
    case "website":
    case "free_text":
    default:
      return { q: detected.normalized };
  }
}

// --- Address parser ---
// Extracts city / state / postalCode / country / street from a free-text address
// string. Handles US, UK, DE, FR, JP-style addresses and the comma-separated
// `display_name` format that Nominatim returns.
export interface ParsedAddress {
  street?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

export function parseAddress(raw: string): ParsedAddress {
  if (!raw) return {};
  const text = raw.trim();

  // ---- Postal code (region-aware) ----
  let postalCode: string | undefined;
  // US ZIP / ZIP+4
  let m = text.match(/\b(\d{5}-\d{4})\b/);
  if (m) postalCode = m[1];
  if (!postalCode) {
    m = text.match(/\b(\d{5})\b/);
    if (m) postalCode = m[1];
  }
  // UK postcode
  if (!postalCode) {
    m = text.match(/\b([A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2})\b/i);
    if (m) postalCode = m[1].toUpperCase();
  }
  // DE / FR 5-digit
  if (!postalCode) {
    m = text.match(/\b(D-?(\d{5}))\b/i);
    if (m) postalCode = m[2];
  }
  if (!postalCode) {
    m = text.match(/\b(F-?(\d{5}))\b/i);
    if (m) postalCode = m[2];
  }
  // JP 〒NNN-NNNN or NNN-NNNN
  if (!postalCode) {
    m = text.match(/〒?\s*(\d{3}-\d{4})\b/);
    if (m) postalCode = m[1];
  }

  // ---- US state (2-letter, uppercase, from a known list) ----
  const US_STATES = new Set([
    "AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA",
    "KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ",
    "NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT",
    "VA","WA","WV","WI","WY","DC","PR",
  ]);
  let state: string | undefined;
  m = text.match(/\b([A-Z]{2})\b/g);
  if (m) {
    for (const candidate of m) {
      if (US_STATES.has(candidate)) {
        state = candidate;
        break;
      }
    }
  }
  // German state (Bundesland) — leave undefined; Nominatim provides it.

  // ---- Country ----
  let country: string | undefined;
  if (/\b(USA?|United States)\b/i.test(text)) country = "US";
  else if (/\b(UK|United Kingdom|England|Scotland|Wales)\b/i.test(text)) country = "GB";
  else if (/\b(Germany|Deutschland|Deutsch)\b/i.test(text)) country = "DE";
  else if (/\b(France|France)\b/i.test(text)) country = "FR";
  else if (/\b(Japan|日本|Nippon)\b/i.test(text)) country = "JP";

  // ---- Split into comma parts (Nominatim display_name style) ----
  const parts = text.split(",").map((p) => p.trim()).filter(Boolean);

  let street: string | undefined;
  let city: string | undefined;

  if (parts.length >= 2) {
    // Nominatim US order: "123 Main St, Austin, Travis County, Texas, 78701, United States"
    // or user-typed: "1234 Innovation Way, Austin, TX 78758"
    street = parts[0];

    // Walk parts from the end backwards to find city (first part that isn't
    // a postal code, state, country, or county).
    const countyRe = /\b(county|parish|borough)\b/i;
    for (let i = parts.length - 1; i >= 1; i--) {
      const p = parts[i];
      if (!p) continue;
      // Skip country
      if (/^(USA?|United States|United Kingdom|England|Scotland|Wales|Germany|Deutschland|France|Japan|日本)$/i.test(p)) continue;
      // Skip postal-only
      if (/^(\d{5}(-\d{4})?|[A-Z]{1,2}\d[A-Z\d]?\s?\d[A-Z]{2}|\d{3}-\d{4})$/i.test(p)) continue;
      // Skip "TX 78758" state+zip combos
      if (US_STATES.has(p.split(/\s+/)[0].toUpperCase()) && /\d{5}/.test(p)) {
        if (!state) state = p.split(/\s+/)[0].toUpperCase();
        continue;
      }
      // Skip bare US state
      if (US_STATES.has(p.toUpperCase())) {
        if (!state) state = p.toUpperCase();
        continue;
      }
      // Skip county
      if (countyRe.test(p)) continue;
      // First non-skipped part from the end = city
      city = p;
      break;
    }
    // Fallback: part[1] is often the city
    if (!city && parts[1]) {
      const p1 = parts[1];
      if (!US_STATES.has(p1.toUpperCase()) && !/^\d/.test(p1)) {
        city = p1;
      }
    }
  } else {
    // Single token — try to extract a city-like word
    if (!street && !postalCode) street = text;
  }

  return { street, city, state, postalCode, country };
}

// --- Mock property preview generator ---
// Used when geocoding is unavailable; produces a believable preview so the
// discovery flow never blocks. Real deployments call Nominatim via /api/geocode.
export interface PropertyPreview {
  propertyName: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  lat: number;
  lng: number;
  propertyType: string;
  roofType: string;
  yearBuilt: number;
  buildingSqft: number;
  lotSqft: number;
  estimatedRoofAreaSqft: number;
  estimatedUsableAreaSqft: number;
  estimatedSolarKwdc: number;
  estimatedAnnualKwh: number;
  estimatedAnnualValue: number;
  estimatedCarbonOffsetTons: number;
  utilityProvider: string;
  confidence: number;
  source: "nominatim" | "mock";
}

export function generateMockPreview(detected: DetectedInput, scenario: string): PropertyPreview {
  // Deterministic-ish mock based on input hash.
  const seed = detected.normalized.length + detected.normalized.charCodeAt(0);
  const rand = (n: number) => Math.floor((Math.sin(seed + n) + 1) * 5000);

  // --- Parse the actual input so city/state/postalCode match what the user typed ---
  const parsed = parseAddress(detected.normalized);

  // Use parsed values when available; only fall back to pools when parsing failed.
  const fallbackCity =
    scenario === "warehouse" ? "Austin" :
    scenario === "commercial" ? "Austin" :
    scenario === "residential" ? "Round Rock" :
    "Austin";
  // Country-aware fallback state — don't default to "TX" for non-US addresses.
  const fallbackState =
    parsed.country === "GB" ? "England" :
    parsed.country === "DE" ? "" :
    parsed.country === "FR" ? "" :
    parsed.country === "JP" ? "" :
    "TX";

  const city = parsed.city || fallbackCity;
  const state = parsed.state || fallbackState;
  const postalCode = parsed.postalCode || `${70000 + (seed % 9995)}`;
  const country = parsed.country || "US";

  const buildingSqft =
    scenario === "warehouse" ? 75_000 + rand(1) * 20 :
    scenario === "commercial" ? 32_000 + rand(2) * 10 :
    scenario === "residential" ? 1_800 + rand(3) :
    24_000 + rand(4) * 6;

  const roofArea = Math.floor(buildingSqft * 0.92);
  const usableArea = Math.floor(roofArea * 0.78);
  const kwdc = +(usableArea / 100).toFixed(1);
  const annualKwh = Math.floor(kwdc * 1450);
  const annualValue = Math.floor(annualKwh * 0.12);
  const carbonTons = Math.floor(annualKwh / 1450);

  // Property name — derive from parsed city or business name if present.
  const propertyName =
    detected.type === "business" ? detected.normalized :
    scenario === "warehouse" ? `${city} Logistics` :
    scenario === "commercial" ? `${city} Commerce Center` :
    scenario === "residential" ? "Private Residence" :
    `${city} Commons Apartments`;

  // Address — prefer the user's input for street_address; otherwise synthesize.
  // For non-US addresses where state may be empty, omit it from the line.
  const statePart = state ? `${state} ` : "";
  const address =
    detected.type === "street_address" ? detected.normalized :
    detected.type === "coords" ? `Resolved from coordinates (${detected.normalized})` :
    parsed.street ? `${parsed.street}, ${city}, ${statePart}${postalCode}` :
    `${1000 + (seed % 9000)} ${city} Blvd, ${city}, ${statePart}${postalCode}`;

  return {
    propertyName,
    address,
    city,
    state,
    postalCode,
    country,
    lat: 30.2672 + (seed % 100) / 1000,
    lng: -97.7431 - (seed % 100) / 1000,
    propertyType:
      scenario === "warehouse" ? "Industrial / Warehouse" :
      scenario === "commercial" ? "Commercial / Mixed-Use" :
      scenario === "residential" ? "Single-Family Detached" :
      "Multi-Family Residential",
    roofType:
      scenario === "warehouse" ? "TPO Low-Slope Membrane" :
      scenario === "commercial" ? "Modified Bitumen" :
      scenario === "residential" ? "Asphalt Shingle" :
      "Built-Up Gravel",
    yearBuilt: 1985 + (seed % 30),
    buildingSqft,
    lotSqft: Math.floor(buildingSqft * (scenario === "warehouse" ? 2.4 : scenario === "residential" ? 1.1 : 1.6)),
    estimatedRoofAreaSqft: roofArea,
    estimatedUsableAreaSqft: usableArea,
    estimatedSolarKwdc: kwdc,
    estimatedAnnualKwh: annualKwh,
    estimatedAnnualValue: annualValue,
    estimatedCarbonOffsetTons: carbonTons,
    utilityProvider: "Regional Utility Co.",
    confidence: 88 + (seed % 10),
    source: "mock",
  };
}

// --- Surface candidate generator (mock; real impl uses roof/parcel analysis) ---
export interface SurfaceCandidate {
  id: string;
  label: string;
  type: "roof" | "secondary_roof" | "parking" | "glass_facade" | "land";
  areaSqft: number;
  suitability: "Excellent" | "Good" | "Fair" | "Poor" | "Obstructed";
  suitabilityScore: number; // 0–100
  estimatedKwh: number;
  selected: boolean;
}

export function generateSurfaceCandidates(scenario: string, usableArea: number): SurfaceCandidate[] {
  const candidates: SurfaceCandidate[] = [];
  const base = usableArea;

  if (scenario === "warehouse" || scenario === "commercial") {
    candidates.push({
      id: "s1",
      label: "Main Roof — Section A",
      type: "roof",
      areaSqft: Math.floor(base * 0.55),
      suitability: "Excellent",
      suitabilityScore: 92,
      estimatedKwh: Math.floor(base * 0.55 * 14),
      selected: true,
    });
    if (scenario === "warehouse") {
      candidates.push({
        id: "s2",
        label: "Main Roof — Section B (skylight band)",
        type: "roof",
        areaSqft: Math.floor(base * 0.25),
        suitability: "Good",
        suitabilityScore: 78,
        estimatedKwh: Math.floor(base * 0.25 * 13),
        selected: true,
      });
    }
    candidates.push({
      id: "s3",
      label: "Parking Canopy — South Lot",
      type: "parking",
      areaSqft: Math.floor(base * 0.3),
      suitability: scenario === "warehouse" ? "Excellent" : "Good",
      suitabilityScore: scenario === "warehouse" ? 88 : 74,
      estimatedKwh: Math.floor(base * 0.3 * 14),
      selected: scenario === "warehouse",
    });
    if (scenario === "commercial") {
      candidates.push({
        id: "s4",
        label: "Glass Façade — South Elevation",
        type: "glass_facade",
        areaSqft: Math.floor(base * 0.18),
        suitability: "Fair",
        suitabilityScore: 58,
        estimatedKwh: Math.floor(base * 0.18 * 9),
        selected: false,
      });
    }
  } else if (scenario === "residential") {
    candidates.push({
      id: "s1",
      label: "Main Roof — South-Facing",
      type: "roof",
      areaSqft: Math.floor(base * 0.6),
      suitability: "Good",
      suitabilityScore: 80,
      estimatedKwh: Math.floor(base * 0.6 * 13),
      selected: true,
    });
    candidates.push({
      id: "s2",
      label: "Garage Roof",
      type: "secondary_roof",
      areaSqft: Math.floor(base * 0.18),
      suitability: "Fair",
      suitabilityScore: 62,
      estimatedKwh: Math.floor(base * 0.18 * 11),
      selected: false,
    });
    candidates.push({
      id: "s3",
      label: "Backyard Ground Mount",
      type: "land",
      areaSqft: Math.floor(base * 0.4),
      suitability: "Fair",
      suitabilityScore: 55,
      estimatedKwh: Math.floor(base * 0.4 * 12),
      selected: false,
    });
  } else {
    // multi_unit
    candidates.push({
      id: "s1",
      label: "Building A — Common Roof",
      type: "roof",
      areaSqft: Math.floor(base * 0.5),
      suitability: "Good",
      suitabilityScore: 76,
      estimatedKwh: Math.floor(base * 0.5 * 13),
      selected: true,
    });
    candidates.push({
      id: "s2",
      label: "Building B — Common Roof",
      type: "roof",
      areaSqft: Math.floor(base * 0.3),
      suitability: "Good",
      suitabilityScore: 72,
      estimatedKwh: Math.floor(base * 0.3 * 13),
      selected: true,
    });
    candidates.push({
      id: "s3",
      label: "Carport — Visitor Parking",
      type: "parking",
      areaSqft: Math.floor(base * 0.2),
      suitability: "Fair",
      suitabilityScore: 60,
      estimatedKwh: Math.floor(base * 0.2 * 12),
      selected: false,
    });
  }

  return candidates;
}
