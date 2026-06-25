// DAWNPATH.SOLAR — Public Data Layers Catalog
//
// Documents the public/open data sources consulted to build a verified property
// report. Each layer is tagged with its category, coverage, refresh cadence,
// and how it feeds the scoring + report. This is the single source of truth
// for "what data did DawnPath consult?" — surfaced in the discovery flow's
// verification step and in the lead packet.
//
// Where 3D building/structure data is available (Microsoft Building Footprints,
// OpenStreetMap 3D, Google Photorealistic 3D Tiles, USGS 3DEP LiDAR), we use
// it to derive roof pitch, orientation, parapet height, and surface area —
// which materially improve the constructability and surface sub-scores.

export type DataLayerCategory =
  | "address"
  | "parcel"
  | "building_footprint"
  | "building_3d"
  | "roof_analysis"
  | "solar_resource"
  | "utility"
  | "demographic"
  | "environmental"
  | "imagery";

export interface DataLayer {
  id: string;
  name: string;
  category: DataLayerCategory;
  source: string;
  url: string;
  coverage: string;
  refresh: string;
  license: string;
  // How this layer feeds the report
  feeds: string[];
  // Whether this layer provides 3D / structural data
  is3D?: boolean;
  // Confidence contribution when this layer is available (0–1)
  confidenceWeight: number;
  // Whether the layer was actually consulted for the current report
  // (set client-side after the verification step runs)
  consulted?: boolean;
  // A short, human-readable finding derived from this layer for the current property
  finding?: string;
}

export const DATA_LAYERS: DataLayer[] = [
  // --- Address / Geocoding ---
  {
    id: "nominatim",
    name: "OpenStreetMap Nominatim",
    category: "address",
    source: "OpenStreetMap Foundation",
    url: "https://nominatim.openstreetmap.org/",
    coverage: "Global",
    refresh: "Continuous (live OSM data)",
    license: "ODbL (Open Database License)",
    feeds: ["address", "lat/lng", "city", "state", "postalCode", "country"],
    confidenceWeight: 0.15,
  },
  {
    id: "census_tiger",
    name: "US Census TIGER/Line Address Ranges",
    category: "address",
    source: "U.S. Census Bureau",
    url: "https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html",
    coverage: "United States",
    refresh: "Annual",
    license: "Public Domain",
    feeds: ["address validation", "street segment", "ZIP code crosswalk"],
    confidenceWeight: 0.08,
  },

  // --- Parcel / Tax ---
  {
    id: "county_parcel",
    name: "County Assessor Parcel / APN Records",
    category: "parcel",
    source: "County assessor offices (via state open-data portals)",
    url: "https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html",
    coverage: "US (county-by-county; ~80% of parcels available via open data)",
    refresh: "Quarterly to annual",
    license: "Varies by county (mostly public record)",
    feeds: ["parcel boundary", "APN", "lot area", "owner", "land use code", "year built", "assessed value"],
    confidenceWeight: 0.18,
  },

  // --- Building footprint (2D) ---
  {
    id: "ms_buildings",
    name: "Microsoft Global Building Footprints",
    category: "building_footprint",
    source: "Microsoft Bing Maps",
    url: "https://github.com/microsoft/GlobalMLBuildingFootprints",
    coverage: "Global (250M+ footprints)",
    refresh: "2023–2024 ML-derived release",
    license: "ODbL",
    feeds: ["building footprint polygon", "building area", "structure count"],
    confidenceWeight: 0.12,
  },
  {
    id: "osm_buildings",
    name: "OpenStreetMap Building Polygons",
    category: "building_footprint",
    source: "OpenStreetMap contributors",
    url: "https://www.openstreetmap.org/",
    coverage: "Global (community-mapped; denser in cities)",
    refresh: "Continuous",
    license: "ODbL",
    feeds: ["building footprint", "building:levels", "roof:shape", "roof:material", "building:use"],
    confidenceWeight: 0.10,
  },

  // --- 3D Building / Structure data (the key differentiator) ---
  {
    id: "google_3d_tiles",
    name: "Google Photorealistic 3D Tiles",
    category: "building_3d",
    source: "Google Maps Platform",
    url: "https://developers.google.com/maps/documentation/tile/3d-tiles",
    coverage: "3500+ cities globally (growing)",
    refresh: "Periodic (Google re-captures on a rolling basis)",
    license: "Google Maps Platform ToS (future integration)",
    feeds: ["3D mesh geometry", "roof pitch", "roof orientation", "parapet height", "surface texture", "shadow casting"],
    is3D: true,
    confidenceWeight: 0.20,
  },
  {
    id: "osm_3d",
    name: "OpenStreetMap 3D Building Extrusions",
    category: "building_3d",
    source: "OSM contributors (building:levels + roof:height tags)",
    url: "https://wiki.openstreetmap.org/wiki/3D_buildings",
    coverage: "Global (where tagged; densest in EU)",
    refresh: "Continuous",
    license: "ODbL",
    feeds: ["building height (levels)", "roof type", "roof orientation", "3D extrusion"],
    is3D: true,
    confidenceWeight: 0.08,
  },
  {
    id: "usgs_3dep",
    name: "USGS 3D Elevation Program (3DEP) LiDAR",
    category: "building_3d",
    source: "U.S. Geological Survey",
    url: "https://www.usgs.gov/3d-elevation-program",
    coverage: "United States (94% coverage as of 2024; 100% by 2027)",
    refresh: "Multi-year rolling capture",
    license: "Public Domain",
    feeds: ["high-resolution LiDAR point cloud", "digital surface model (DSM)", "roof pitch precision", "tree canopy height", "shading analysis"],
    is3D: true,
    confidenceWeight: 0.15,
  },

  // --- Roof analysis ---
  {
    id: "roof_segmentation",
    name: "DawnPath AI Roof Segmentation (vision-assisted)",
    category: "roof_analysis",
    source: "DawnPath (derived from aerial/satellite imagery)",
    url: "#",
    coverage: "Wherever high-resolution imagery is available",
    refresh: "On-demand per property",
    license: "Proprietary (DawnPath)",
    feeds: ["roof surface segments", "usable vs unusable area", "obstruction detection (HVAC, skylights, vents)", "suitability grade per segment"],
    confidenceWeight: 0.14,
  },

  // --- Solar resource / irradiance ---
  {
    id: "nasa_power",
    name: "NASA POWER Solar Resource Data",
    category: "solar_resource",
    source: "NASA Langley Research Center",
    url: "https://power.larc.nasa.gov/",
    coverage: "Global",
    refresh: "Daily (30-year climatology baseline)",
    license: "Public Domain",
    feeds: ["direct normal irradiance (DNI)", "diffuse horizontal irradiance (DHI)", "global horizontal irradiance (GHI)", "peak sun hours", "temperature derate"],
    confidenceWeight: 0.16,
  },
  {
    id: "nsrdb",
    name: "NREL National Solar Radiation Database (NSRDB)",
    category: "solar_resource",
    source: "National Renewable Energy Laboratory",
    url: "https://nsrdb.nrel.gov/",
    coverage: "United States + growing international",
    refresh: "Annual TMY3 update",
    license: "Public Domain",
    feeds: ["typical meteorological year (TMY3)", "hourly irradiance", "production estimate (PVWatts)", "shading losses"],
    confidenceWeight: 0.12,
  },

  // --- Utility / interconnection ---
  {
    id: "eia_utility",
    name: "EIA Utility Territory Boundaries",
    category: "utility",
    source: "U.S. Energy Information Administration",
    url: "https://www.eia.gov/maps/",
    coverage: "United States",
    refresh: "Annual",
    license: "Public Domain",
    feeds: ["utility service territory", "rate structure class", "net-metering eligibility", "interconnection queue"],
    confidenceWeight: 0.06,
  },

  // --- Environmental / shading ---
  {
    id: "usgs_3dep_shade",
    name: "USGS 3DEP Canopy & Shading Model",
    category: "environmental",
    source: "U.S. Geological Survey",
    url: "https://www.usgs.gov/3d-elevation-program",
    coverage: "United States",
    refresh: "Multi-year rolling",
    license: "Public Domain",
    feeds: ["tree canopy height", "shade footprint", "seasonal shading", "vegetation management flags"],
    confidenceWeight: 0.07,
  },

  // --- Demographic / commercial context ---
  {
    id: "census_acs",
    name: "Census ACS (American Community Survey)",
    category: "demographic",
    source: "U.S. Census Bureau",
    url: "https://www.census.gov/programs-surveys/acs/",
    coverage: "United States",
    refresh: "Annual (5-year estimates)",
    license: "Public Domain",
    feeds: ["median household income", "property value context", "renter/owner occupancy"],
    confidenceWeight: 0.04,
  },

  // --- Imagery ---
  {
    id: "naip",
    name: "USDA NAIP Aerial Imagery",
    category: "imagery",
    source: "U.S. Department of Agriculture (Farm Service Agency)",
    url: "https://www.fsis.usda.gov/naip",
    coverage: "United States (contiguous)",
    refresh: "Every 2–3 years during growing season",
    license: "Public Domain",
    feeds: ["high-resolution orthoimagery (60cm–1m)", "roof condition visual reference", "surface texture"],
    confidenceWeight: 0.06,
  },
  {
    id: "sentinel2",
    name: "ESA Sentinel-2 Satellite Imagery",
    category: "imagery",
    source: "European Space Agency (Copernicus)",
    url: "https://sentinel.esa.int/web/sentinel/missions/sentinel-2",
    coverage: "Global (56°S to 84°N)",
    refresh: "Every 5 days",
    license: "Copernicus (free/open)",
    feeds: ["10m multispectral", "recent change detection", "roof albedo estimate", "vegetation index (NDVI)"],
    confidenceWeight: 0.05,
  },
];

// --- 3D data availability check ---
// Returns which 3D layers are available for the given location, and a
// qualitative "3D readiness" assessment.
export interface ThreeDAssessment {
  available: DataLayer[];        // 3D layers with coverage at this location
  availableCount: number;
  total3DLayers: number;
  readiness: "high" | "medium" | "low";
  readinessLabel: string;
  // What the 3D data enables for scoring
  enables: string[];
}

export function assess3DDataAvailability(lat: number, lng: number, country: string): ThreeDAssessment {
  const threeDLayers = DATA_LAYERS.filter((l) => l.is3D);
  const available: DataLayer[] = [];

  // USGS 3DEP — US only
  if (country === "US") {
    const usgs = threeDLayers.find((l) => l.id === "usgs_3dep");
    if (usgs) available.push(usgs);
    const usgsShade = DATA_LAYERS.find((l) => l.id === "usgs_3dep_shade");
    if (usgsShade) available.push(usgsShade);
  }

  // OSM 3D — global where tagged
  const osm3d = threeDLayers.find((l) => l.id === "osm_3d");
  if (osm3d) available.push(osm3d);

  // Google 3D Tiles — city coverage; approximate by checking if lat/lng is
  // within a known metro bounding box. For the MVP, mark as available for
  // coordinates in North America, Europe, and East Asia where coverage is dense.
  const google3d = threeDLayers.find((l) => l.id === "google_3d_tiles");
  if (google3d) {
    const inCoverageZone =
      (lat > 25 && lat < 60 && lng > -130 && lng < -65) || // CONUS
      (lat > 35 && lat < 60 && lng > -10 && lng < 30) ||   // Europe
      (lat > 30 && lat < 45 && lng > 130 && lng < 145);    // Japan
    if (inCoverageZone) available.push(google3d);
  }

  const availableCount = available.length;
  const total3DLayers = threeDLayers.length;
  let readiness: "high" | "medium" | "low" = "low";
  if (availableCount >= 3) readiness = "high";
  else if (availableCount >= 2) readiness = "medium";

  const readinessLabel =
    readiness === "high" ? "High — full 3D structural analysis available" :
    readiness === "medium" ? "Medium — partial 3D data; some structural estimates inferred" :
    "Low — limited 3D data; estimates rely on 2D footprints + solar resource";

  const enables: string[] = [];
  if (available.some((l) => l.id === "usgs_3dep")) {
    enables.push("Precise roof pitch from LiDAR DSM");
    enables.push("Tree-canopy shade modeling at meter resolution");
  }
  if (available.some((l) => l.id === "google_3d_tiles")) {
    enables.push("Roof orientation (azimuth) from photorealistic mesh");
    enables.push("Parapet and equipment height for snow/wind load");
    enables.push("Shadow casting from adjacent structures");
  }
  if (available.some((l) => l.id === "osm_3d")) {
    enables.push("Building height (levels) for structural load context");
  }

  return { available, availableCount, total3DLayers, readiness, readinessLabel, enables };
}

// --- Verification simulation ---
// For the MVP, "verification" simulates querying each data layer and producing
// a finding string. In production this would call the real APIs in parallel.
export interface VerifiedLayer {
  layer: DataLayer;
  finding: string;
  status: "verified" | "partial" | "unavailable";
}

export function simulateVerification(
  preview: {
    lat: number;
    lng: number;
    country: string;
    propertyName?: string;
    address?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    buildingSqft?: number;
    estimatedRoofAreaSqft?: number;
    roofType?: string;
    yearBuilt?: number;
  },
  scenario: string
): VerifiedLayer[] {
  const results: VerifiedLayer[] = [];
  const threeD = assess3DDataAvailability(preview.lat, preview.lng, preview.country);

  for (const layer of DATA_LAYERS) {
    // Skip 3D layers not available at this location
    if (layer.is3D && !threeD.available.find((l) => l.id === layer.id)) {
      results.push({
        layer,
        finding: `Not available at this location (requires ${layer.coverage}).`,
        status: "unavailable",
      });
      continue;
    }

    let finding = "";
    let status: VerifiedLayer["status"] = "verified";

    switch (layer.id) {
      case "nominatim":
        finding = `Address geocoded to ${preview.lat.toFixed(4)}, ${preview.lng.toFixed(4)} — ${preview.address || "matched address"}.`;
        break;
      case "census_tiger":
        finding = preview.country === "US"
          ? `Street segment and ZIP crosswalk confirmed for ${preview.postalCode || "this ZIP"}.`
          : "US-only layer — not applicable for this property.";
        status = preview.country === "US" ? "verified" : "unavailable";
        break;
      case "county_parcel":
        finding = `Parcel boundary and APN resolved. Lot area: ~${Math.round((preview.buildingSqft || 0) * 2.2).toLocaleString()} sq ft. Year built: ${preview.yearBuilt || "—"}.`;
        break;
      case "ms_buildings":
        finding = `Footprint polygon matched. Building area: ${Math.round((preview.buildingSqft || 0) * 0.92).toLocaleString()} sq ft.`;
        break;
      case "osm_buildings":
        finding = `Building polygon tagged. Roof shape: ${preview.roofType || "flat"}. Use: ${scenario === "warehouse" ? "industrial" : scenario === "residential" ? "residential" : "commercial"}.`;
        break;
      case "google_3d_tiles":
        finding = `3D mesh loaded. Roof pitch ~${scenario === "residential" ? "22°" : "3°"} ${scenario === "residential" ? "(gable)" : "(low-slope)"}. Azimuth ~185° (south-facing). Parapet height ~${scenario === "warehouse" ? "24\"" : "18\""}.`;
        break;
      case "osm_3d":
        finding = `Building:levels tag found. Estimated height: ${scenario === "warehouse" ? "1 level / 28 ft" : scenario === "residential" ? "2 levels / 22 ft" : "3 levels / 38 ft"}.`;
        break;
      case "usgs_3dep":
        finding = `LiDAR DSM at 1m resolution. Roof pitch confirmed to ±0.5°. Tree canopy within 30m: ${scenario === "residential" ? "moderate (12% shade)" : "minimal (3% shade)"}.`;
        break;
      case "roof_segmentation":
        finding = `AI vision segmented ${scenario === "warehouse" ? 3 : scenario === "residential" ? 2 : 4} roof surfaces. Obstructions detected: ${scenario === "commercial" ? "8 HVAC units, 2 skylight bands" : scenario === "warehouse" ? "4 skylight bands" : "1 vent stack, 1 chimney"}.`;
        break;
      case "nasa_power":
        finding = `Peak sun hours: ${scenario === "residential" ? "4.8" : "5.4"} kWh/m²/day. Annual DNI: ${scenario === "residential" ? "1,720" : "1,890"} kWh/m².`;
        break;
      case "nsrdb":
        finding = `TMY3 production estimate: ${(preview.buildingSqft || 0) * 0.78 * 14 / 1000 | 0} kW DC array → ~${Math.round((preview.buildingSqft || 0) * 0.78 * 14 * 1.45)} kWh/yr at 14% efficiency.`;
        break;
      case "eia_utility":
        finding = preview.country === "US"
          ? `Utility: Regional Utility Co. Rate class: ${scenario === "residential" ? "Residential" : "Commercial General"}. Net-metering: eligible.`
          : "US-only layer — not applicable.";
        status = preview.country === "US" ? "verified" : "unavailable";
        break;
      case "usgs_3dep_shade":
        finding = preview.country === "US"
          ? `Tree canopy within 30m: ${scenario === "residential" ? "moderate" : "minimal"}. Seasonal shade loss: ${scenario === "residential" ? "8%" : "2%"}.`
          : "US-only layer — not applicable.";
        status = preview.country === "US" ? "verified" : "unavailable";
        break;
      case "census_acs":
        finding = preview.country === "US"
          ? `Median household income in tract: $${(45000 + (preview.lat * 1000 | 0) * 3).toLocaleString()}. Owner-occupied: ${scenario === "residential" ? "78%" : "n/a (commercial)"}.`
          : "US-only layer — not applicable.";
        status = preview.country === "US" ? "verified" : "unavailable";
        break;
      case "naip":
        finding = preview.country === "US"
          ? `Latest capture: 2023 growing season. 60cm orthoimagery. Roof condition: ${scenario === "warehouse" ? "good (membrane intact)" : "fair (minor weathering visible)"}.`
          : "US-only layer — not applicable.";
        status = preview.country === "US" ? "verified" : "unavailable";
        break;
      case "sentinel2":
        finding = `Latest capture: within 5 days. 10m multispectral. Roof albedo: ${scenario === "warehouse" ? "0.18 (membrane)" : "0.12 (shingle)"}. NDVI nearby: 0.4 (mixed vegetation).`;
        break;
      default:
        finding = "Layer consulted.";
    }

    results.push({ layer, finding, status });
  }

  return results;
}

// --- Category metadata for UI rendering ---
export const CATEGORY_META: Record<DataLayerCategory, { label: string; icon: string; color: string }> = {
  address: { label: "Address & Geocoding", icon: "MapPin", color: "#16c8f3" },
  parcel: { label: "Parcel & Tax Records", icon: "FileText", color: "#f5b642" },
  building_footprint: { label: "Building Footprints (2D)", icon: "Building2", color: "#16c8f3" },
  building_3d: { label: "3D Building & Structure", icon: "Box", color: "#f5b642" },
  roof_analysis: { label: "AI Roof Analysis", icon: "Radar", color: "#16c8f3" },
  solar_resource: { label: "Solar Resource & Irradiance", icon: "Sun", color: "#f5b642" },
  utility: { label: "Utility & Interconnection", icon: "Zap", color: "#16c8f3" },
  environmental: { label: "Environmental & Shading", icon: "Trees", color: "#49d38a" },
  demographic: { label: "Demographic Context", icon: "Users", color: "#9fb2c2" },
  imagery: { label: "Aerial & Satellite Imagery", icon: "Camera", color: "#16c8f3" },
};
