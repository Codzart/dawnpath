import { NextRequest, NextResponse } from "next/server";
import {
  detectInputType,
  buildGeocodeQuery,
  generateMockPreview,
  type AddressInputType,
  type DetectedInput,
  type PropertyPreview,
} from "@/lib/addressFinder";

interface NominatimAddress {
  house_number?: string;
  road?: string;
  neighbourhood?: string;
  suburb?: string;
  city?: string;
  town?: string;
  village?: string;
  hamlet?: string;
  municipality?: string;
  county?: string;
  state?: string;
  state_district?: string;
  postcode?: string;
  country?: string;
  country_code?: string;
}

// US state name → 2-letter abbreviation (Nominatim returns full names).
const US_STATE_NAME_TO_ABBR: Record<string, string> = {
  alabama: "AL", alaska: "AK", arizona: "AZ", arkansas: "AR", california: "CA",
  colorado: "CO", connecticut: "CT", delaware: "DE", "district of columbia": "DC",
  florida: "FL", georgia: "GA", hawaii: "HI", idaho: "ID", illinois: "IL",
  indiana: "IN", iowa: "IA", kansas: "KS", kentucky: "KY", louisiana: "LA",
  maine: "ME", maryland: "MD", massachusetts: "MA", michigan: "MI", minnesota: "MN",
  mississippi: "MS", missouri: "MO", montana: "MT", nebraska: "NE", nevada: "NV",
  "new hampshire": "NH", "new jersey": "NJ", "new mexico": "NM", "new york": "NY",
  "north carolina": "NC", "north dakota": "ND", ohio: "OH", oklahoma: "OK",
  oregon: "OR", pennsylvania: "PA", "rhode island": "RI", "south carolina": "SC",
  "south dakota": "SD", tennessee: "TN", texas: "TX", utah: "UT", vermont: "VT",
  virginia: "VA", washington: "WA", "west virginia": "WV", wisconsin: "WI",
  wyoming: "WY", "puerto rico": "PR",
};

function normalizeState(stateName: string | undefined, countryCode: string): string | undefined {
  if (!stateName) return undefined;
  // Already a 2-letter code
  if (/^[A-Z]{2}$/.test(stateName)) return stateName;
  // US state name → abbreviation
  if (countryCode === "US" && US_STATE_NAME_TO_ABBR[stateName.toLowerCase()]) {
    return US_STATE_NAME_TO_ABBR[stateName.toLowerCase()];
  }
  return stateName;
}

interface NominatimResult {
  display_name?: string;
  lat?: string;
  lon?: string;
  type?: string;
  importance?: number;
  address?: NominatimAddress;
}

interface GeocodeResponse {
  results: Array<{
    display_name: string;
    lat: string;
    lon: string;
    type: string;
    importance: number;
  }>;
  preview: PropertyPreview;
  source: "nominatim" | "mock";
}

// --- POST /api/geocode ---
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const query: string =
      typeof body.query === "string"
        ? body.query
        : typeof body.rawQuery === "string"
        ? body.rawQuery
        : "";
    const passedType: AddressInputType | undefined =
      typeof body.detectedType === "string" ? body.detectedType : undefined;

    const scenario: string =
      typeof body.scenario === "string" ? body.scenario : "commercial";

    if (!query.trim()) {
      return NextResponse.json(
        { error: "missing_query" },
        { status: 400 }
      );
    }

    // Detect (or honor the caller-provided detectedType).
    const detected: DetectedInput = passedType
      ? {
          type: passedType,
          normalized: query.trim(),
          confidence: 0.85,
          hint: `Caller-supplied type: ${passedType}`,
        }
      : detectInputType(query);

    const q = buildGeocodeQuery(detected);

    // Build Nominatim URL — request addressdetails=1 so we get a structured
    // `address` object with city/state/postcode, not just a flat display_name.
    const params = new URLSearchParams();
    params.set("format", "jsonv2");
    params.set("limit", "5");
    params.set("addressdetails", "1");
    let url: string;
    if (q.lat !== undefined && q.lng !== undefined) {
      // Reverse geocode.
      url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${q.lat}&lon=${q.lng}`;
    } else {
      const qs = q.q || q.postalcode || q.street || detected.normalized;
      params.set("q", qs);
      url = `https://nominatim.openstreetmap.org/search?${params.toString()}`;
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    let nominatimResults: NominatimResult[] = [];
    let source: "nominatim" | "mock" = "nominatim";
    let previewSourceFlag: "nominatim" | "mock" = "nominatim";

    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "DAWNPATH.SOLAR/1.0 (contact@dawnpath.solar)",
          "Accept-Language": "en",
        },
        signal: controller.signal,
        cache: "no-store",
      });
      clearTimeout(timeout);
      if (!res.ok) {
        source = "mock";
        previewSourceFlag = "mock";
      } else {
        const data = await res.json();
        if (Array.isArray(data)) {
          nominatimResults = data as NominatimResult[];
          if (nominatimResults.length === 0) {
            source = "mock";
            previewSourceFlag = "mock";
          }
        } else if (data && typeof data === "object" && "display_name" in data) {
          // Reverse-geocode single result.
          nominatimResults = [data as NominatimResult];
        } else {
          source = "mock";
          previewSourceFlag = "mock";
        }
      }
    } catch {
      clearTimeout(timeout);
      source = "mock";
      previewSourceFlag = "mock";
    }

    // Build a preview. Prefer Nominatim top result + structured address fields;
    // fall back to mock (which now parses the input for city/state/postal).
    let preview: PropertyPreview;
    if (source === "nominatim" && nominatimResults.length > 0) {
      const top = nominatimResults[0];
      const mockBase = generateMockPreview(detected, scenario);
      const addr = top.address || {};
      const lat = top.lat ? parseFloat(top.lat) : mockBase.lat;
      const lng = top.lon ? parseFloat(top.lon) : mockBase.lng;

      // Compose a clean street line from house_number + road if available.
      const streetLine = [addr.house_number, addr.road].filter(Boolean).join(" ") || undefined;
      // City — prefer city, then town, village, hamlet, municipality.
      const city = addr.city || addr.town || addr.village || addr.hamlet || addr.municipality || mockBase.city;
      const country = addr.country_code ? addr.country_code.toUpperCase() : mockBase.country;
      const state = normalizeState(addr.state || addr.state_district, country) || mockBase.state;
      const postalCode = addr.postcode || mockBase.postalCode;

      // Compose a display address from structured parts for consistency.
      const displayAddress = top.display_name || [
        streetLine,
        city,
        state,
        postalCode,
        addr.country,
      ].filter(Boolean).join(", ");

      preview = {
        ...mockBase,
        // Prefer the parsed street from Nominatim if available; otherwise
        // fall back to the mock (which echoes the user's input).
        address: displayAddress,
        city,
        state,
        postalCode,
        country,
        lat,
        lng,
        // Property name — keep mock-derived (scenario + city) since Nominatim
        // doesn't return a friendly building name.
        propertyName: mockBase.propertyName,
        source: "nominatim",
      };
    } else {
      preview = generateMockPreview(detected, scenario);
      previewSourceFlag = "mock";
    }

    const results: GeocodeResponse["results"] = (
      source === "nominatim" ? nominatimResults : []
    ).map((r) => ({
      display_name: r.display_name || "",
      lat: r.lat || "",
      lon: r.lon || "",
      type: r.type || "",
      importance: typeof r.importance === "number" ? r.importance : 0,
    }));

    return NextResponse.json({
      results,
      preview,
      source: previewSourceFlag,
      detectedType: detected.type,
    } as GeocodeResponse & { detectedType: AddressInputType });
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown_error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
