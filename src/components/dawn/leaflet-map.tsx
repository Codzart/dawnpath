"use client";

/**
 * DAWNPATH.SOLAR — LeafletMap
 *
 * Real Leaflet + OpenStreetMap map canvas (per spec §7). Client-only — must be
 * dynamically imported with `ssr: false` because Leaflet touches `window` at
 * module load. Renders OSM tiles with a dawn-tinted CSS filter, a golden
 * path polyline, a pulsing marker, and surface-candidate rectangles when
 * provided.
 */

import * as React from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export interface LeafletSurfaceRect {
  /** SW corner */
  south: number;
  west: number;
  /** NE corner */
  north: number;
  east: number;
  label: string;
  color: string; // hex
}

export interface LeafletMapProps {
  lat: number;
  lng: number;
  propertyName?: string;
  address?: string;
  zoom?: number;
  surfaces?: LeafletSurfaceRect[];
  className?: string;
}

export default function LeafletMap({
  lat,
  lng,
  propertyName,
  address,
  zoom = 16,
  surfaces = [],
  className,
}: LeafletMapProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const mapRef = React.useRef<L.Map | null>(null);
  const markerRef = React.useRef<L.Marker | null>(null);
  const pathRef = React.useRef<L.Polyline | null>(null);
  const surfaceLayerRef = React.useRef<L.LayerGroup | null>(null);

  // --- Init map once ---
  React.useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom,
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: false,
      preferCanvas: true,
    });
    mapRef.current = map;

    // OSM tile layer with dawn-tinted CSS filter applied at container level.
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
      crossOrigin: true,
    }).addTo(map);

    // Surface rectangles layer
    surfaceLayerRef.current = L.layerGroup().addTo(map);

    // Invalidate size after mount (container may have 0 height at first paint)
    setTimeout(() => map.invalidateSize(), 60);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      pathRef.current = null;
      surfaceLayerRef.current = null;
    };
  }, []);

  // --- Update center / zoom when props change ---
  React.useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setView([lat, lng], zoom, { animate: true });
  }, [lat, lng, zoom]);

  // --- Marker (dawn gold, pulsing) ---
  React.useEffect(() => {
    if (!mapRef.current) return;
    if (markerRef.current) {
      markerRef.current.setLatLng([lat, lng]);
      return;
    }
    const goldIcon = L.divIcon({
      className: "dawn-leaflet-marker",
      html: `
        <div style="position:relative;width:28px;height:28px;">
          <span style="position:absolute;inset:0;border-radius:9999px;border:2px solid rgba(245,182,66,0.5);animation:dawn-pulse 2.4s ease-in-out infinite;"></span>
          <span style="position:absolute;inset:6px;border-radius:9999px;background:rgba(245,182,66,0.25);animation:dawn-pulse 2.4s ease-in-out infinite;"></span>
          <span style="position:absolute;top:9px;left:9px;width:10px;height:10px;border-radius:9999px;background:#f5b642;box-shadow:0 0 12px rgba(245,182,66,0.9);"></span>
        </div>
      `,
      iconSize: [28, 28],
      iconAnchor: [14, 14],
    });
    const popupHtml = `
      <div style="font-family:Inter,sans-serif;color:#041018;min-width:180px;">
        <div style="font-weight:600;font-size:13px;color:#041018;">${propertyName || "Property"}</div>
        ${address ? `<div style="font-size:11px;color:#5a6b7a;margin-top:2px;">${address}</div>` : ""}
        <div style="font-family:JetBrains Mono,monospace;font-size:10px;color:#16c8f3;margin-top:4px;">${lat.toFixed(5)}, ${lng.toFixed(5)}</div>
      </div>
    `;
    markerRef.current = L.marker([lat, lng], { icon: goldIcon }).bindPopup(popupHtml).addTo(mapRef.current);
  }, [lat, lng, propertyName, address]);

  // --- Golden dawn path (decorative diagonal through the site) ---
  React.useEffect(() => {
    if (!mapRef.current) return;
    if (pathRef.current) {
      pathRef.current.remove();
      pathRef.current = null;
    }
    // Build a gentle arc through the property area
    const offset = 0.004;
    const pts: [number, number][] = [
      [lat - offset, lng - offset],
      [lat - offset * 0.3, lng - offset * 0.3],
      [lat, lng],
      [lat + offset * 0.3, lng + offset * 0.3],
      [lat + offset, lng + offset],
    ];
    pathRef.current = L.polyline(pts, {
      color: "#f5b642",
      weight: 3,
      opacity: 0.85,
      dashArray: "8 6",
      className: "dawn-leaflet-path",
    }).addTo(mapRef.current);
  }, [lat, lng]);

  // --- Surface rectangles ---
  React.useEffect(() => {
    if (!mapRef.current || !surfaceLayerRef.current) return;
    surfaceLayerRef.current.clearLayers();
    if (!surfaces.length) return;

    for (const s of surfaces) {
      const rect = L.rectangle(
        [
          [s.south, s.west],
          [s.north, s.east],
        ],
        {
          color: s.color,
          weight: 2,
          fillColor: s.color,
          fillOpacity: 0.18,
          dashArray: "4 4",
        }
      ).bindTooltip(
        `<div style="font-family:Inter,sans-serif;color:#041018;font-size:11px;font-weight:600;">${s.label}</div>`,
        { direction: "top", sticky: true }
      );
      rect.addTo(surfaceLayerRef.current);
    }
  }, [surfaces]);

  return (
    <div
      ref={containerRef}
      className={["dawn-leaflet-container", className].filter(Boolean).join(" ")}
      role="figure"
      aria-label={`Map for ${propertyName || "property"} at ${lat.toFixed(5)}, ${lng.toFixed(5)}`}
      style={{ width: "100%", height: "100%", minHeight: 280 }}
    />
  );
}
