import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  Award,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  Compass,
  Filter,
  Flame,
  Globe2,
  Home,
  LocateFixed,
  LogOut,
  Map as MapIcon,
  Play,
  RotateCcw,
  Route,
  Satellite,
  Search,
  Sparkles,
  Square,
  Tag,
  TrendingUp,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { api } from "../api/client";
import { speakSweetVoice, stopVoice } from "../utils/offlineVoice";
import { safeImageUrl } from "../utils/security";

const UP_CENTER = [26.95, 80.85];
const UP_DEFAULT_ZOOM = 7;

// 100% Free, Zero-API-Key, Zero-Watermark Map Layers
const MAP_LAYERS = {
  dark: {
    label: "Dark",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 18,
    darkFilter: true,
  },
  satellite: {
    label: "Satellite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    labelsUrl:
      "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri &mdash; Earthstar Geographics",
    maxZoom: 17,
    darkFilter: false,
  },
  streets: {
    label: "Streets",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
    maxZoom: 18,
    darkFilter: false,
  },
};

// Curated Craft Category Quick Filters
const CRAFT_CATEGORIES = [
  { id: "all", label: "All Crafts", keywords: [] },
  { id: "leather", label: "Leather", keywords: ["leather", "shoe", "footwear", "saddlery"] },
  { id: "silk", label: "Silk & Textiles", keywords: ["silk", "saree", "chikan", "zari", "textile", "handloom", "garment", "apparel", "furnishing"] },
  { id: "metal", label: "Brass & Metal", keywords: ["brass", "metal", "lock", "hardware", "ghungroo", "bell", "aluminium", "iron"] },
  { id: "carpet", label: "Carpets", keywords: ["carpet", "durrie", "rug"] },
  { id: "pottery", label: "Pottery & Glass", keywords: ["pottery", "terracotta", "ceramic", "glass", "clay"] },
  { id: "agro", label: "Food & Agro", keywords: ["agro", "food", "jaggery", "rice", "amla", "hing", "ghee", "dairy", "pulse", "spice"] },
];

// Royal UP Heritage Craft Trail stops (ordered west -> east)
const HERITAGE_TRAIL_IDS = ["UP-AGR", "UP-KNP", "UP-LKO", "UP-AYD", "UP-PRY", "UP-VNS"];

// Major UP Export Gateways for animated trade arcs on district click
const EXPORT_GATEWAY_IDS = ["UP-GBN", "UP-LKO", "UP-AGR", "UP-VNS", "UP-MBD"];

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getDistrictExportCrore(d) {
  if (!d) return 0;
  const raw =
    d.fy24_25_export_inr_crore ??
    d.export_inr_crore ??
    d.fy25_export_cr ??
    d.exports_cr ??
    0;
  const val = Number(raw);
  return Number.isFinite(val) && val > 0 ? val : 0;
}

function distanceKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildCurvedArc(fromLatLng, toLatLng, steps = 28) {
  const [lat1, lng1] = fromLatLng;
  const [lat2, lng2] = toLatLng;
  const midLat = (lat1 + lat2) / 2;
  const midLng = (lng1 + lng2) / 2;
  const dx = lng2 - lng1;
  const dy = lat2 - lat1;
  const curveOffset = Math.min(0.65, Math.hypot(dx, dy) * 0.22);
  const ctrlLat = midLat + curveOffset;
  const ctrlLng = midLng;

  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const inv = 1 - t;
    const lat = inv * inv * lat1 + 2 * inv * t * ctrlLat + t * t * lat2;
    const lng = inv * inv * lng1 + 2 * inv * t * ctrlLng + t * t * lng2;
    pts.push([lat, lng]);
  }
  return pts;
}

function createSelectedBeaconIcon(isFocus) {
  const cls = isFocus ? "odop-beacon odop-beacon-focus" : "odop-beacon odop-beacon-hub";
  return L.divIcon({
    className: "odop-pin-wrapper",
    html: `<div class="${cls}"><span class="odop-beacon-ring"></span><span class="odop-beacon-ring odop-beacon-ring-2"></span><span class="odop-beacon-core"></span></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -16],
  });
}

function createSubtleDotIcon(isFocus) {
  const cls = isFocus ? "odop-dot odop-dot-focus" : "odop-dot odop-dot-hub";
  return L.divIcon({
    className: "odop-pin-wrapper",
    html: `<div class="${cls}"></div>`,
    iconSize: [11, 11],
    iconAnchor: [5.5, 5.5],
    popupAnchor: [0, -8],
  });
}

function createTrailStopIcon(stepNum) {
  return L.divIcon({
    className: "odop-pin-wrapper",
    html: `<div class="odop-trail-stop">${stepNum}</div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -14],
  });
}

function buildPopupHtml(dist, distanceLabel = "") {
  const nameEn = escapeHtml(dist.name_en);
  const nameHi = escapeHtml(dist.name_hi || "");
  const craftEn = escapeHtml(dist.odop_product_en || "ODOP Craft");
  const giFirst = dist.gi_tags?.length ? escapeHtml(dist.gi_tags[0]) : "";
  const badgeColor = dist.low_export_focus
    ? "background:rgba(245,158,11,0.2);color:#fcd34d;border:1px solid rgba(251,191,36,0.45);"
    : "background:rgba(16,185,129,0.2);color:#6ee7b7;border:1px solid rgba(52,211,153,0.45);";
  const badgeLabel = dist.low_export_focus ? "Focus District" : "Export Hub";

  return `
    <div style="min-width:205px;font-family:Inter,system-ui,sans-serif;color:#f8fafc;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
        <span style="font-size:14px;font-weight:700;color:#ffffff;">${nameEn}</span>
        <span style="font-size:10px;font-weight:600;padding:2px 7px;border-radius:999px;${badgeColor}">${badgeLabel}</span>
      </div>
      ${nameHi ? `<div style="font-size:11px;color:#fde68a;margin-bottom:6px;">${nameHi}</div>` : ""}
      <div style="font-size:12px;font-weight:600;color:#34d399;margin-bottom:4px;">${craftEn}</div>
      ${giFirst ? `<div style="font-size:11px;color:#7dd3fc;">GI Tag: ${giFirst}</div>` : ""}
      ${distanceLabel ? `<div style="font-size:11px;color:#fcd34d;margin-top:5px;font-weight:600;">📍 ${escapeHtml(distanceLabel)}</div>` : ""}
    </div>
  `;
}

function MobilePalaceAccent() {
  const sources = ["/images/district-palace.png", "/images/district-palace.jpg"];
  const [idx, setIdx] = useState(0);
  const src = idx < sources.length ? safeImageUrl(sources[idx]) : null;
  if (!src) return null;

  return (
    <img
      src={src}
      alt=""
      onError={() => setIdx((prev) => prev + 1)}
      className="lg:hidden absolute top-0 right-0 w-[62%] h-[150px] object-cover object-top odop-palace-mask opacity-85 pointer-events-none select-none"
    />
  );
}

export default function UPHeritage3DMap({
  districtsData,
  user,
  onNavigate,
  onOpenAuth,
  onLogout,
  onSelectDistrictForMarket,
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const baseLayerRef = useRef(null);
  const labelLayerRef = useRef(null);
  const markersLayerRef = useRef(null);
  const overlaysLayerRef = useRef(null);
  const districtsRef = useRef([]);

  const [frameIdx, setFrameIdx] = useState(0);
  const [mapStyle, setMapStyle] = useState("dark");
  const [activeCategory, setActiveCategory] = useState("all");
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showTrail, setShowTrail] = useState(false);
  const [lowExportOnly, setLowExportOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [nearMeNote, setNearMeNote] = useState("");
  const [locating, setLocating] = useState(false);
  const [liveStats, setLiveStats] = useState(null);
  const [speaking, setSpeaking] = useState(false);

  const frameSources = ["/images/map-frame-bg.jpg", "/images/map-frame-bg.png"];
  const frameUrl = frameIdx < frameSources.length ? safeImageUrl(frameSources[frameIdx]) : null;

  const districts = districtsData?.districts || [];

  useEffect(() => {
    districtsRef.current = districts;
  }, [districts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const catCfg = CRAFT_CATEGORIES.find((c) => c.id === activeCategory);
    return districts.filter((d) => {
      if (lowExportOnly && !d.low_export_focus) return false;
      if (catCfg && catCfg.keywords.length > 0) {
        const hay = `${d.craft_category || ""} ${d.odop_product_en || ""} ${(d.gi_tags || []).join(" ")}`.toLowerCase();
        if (!catCfg.keywords.some((kw) => hay.includes(kw))) return false;
      }
      if (!q) return true;
      return (
        (d.name_en || "").toLowerCase().includes(q) ||
        (d.name_hi || "").toLowerCase().includes(q) ||
        (d.odop_product_en || "").toLowerCase().includes(q) ||
        (d.district_id || "").toLowerCase().includes(q) ||
        (d.craft_category || "").toLowerCase().includes(q)
      );
    });
  }, [districts, search, lowExportOnly, activeCategory]);

  // Fetch live backend stats whenever selected district changes
  useEffect(() => {
    let active = true;
    if (!selected?.district_id) {
      setLiveStats(null);
      return undefined;
    }
    api
      .getDistrictDetail(selected.district_id)
      .then((res) => {
        if (active) setLiveStats(res?.live_stats || null);
      })
      .catch(() => {
        if (active) setLiveStats(null);
      });
    return () => {
      active = false;
    };
  }, [selected?.district_id]);

  // 1. Initialize Leaflet Map once + Direct Click-Anywhere-on-UP-City handler + Responsive resize
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapInstanceRef.current) return undefined;

    const map = L.map(el, {
      center: UP_CENTER,
      zoom: UP_DEFAULT_ZOOM,
      minZoom: 5,
      maxZoom: 16,
      zoomControl: false,
      bounceAtZoomLimits: false,
      scrollWheelZoom: false,
      tapTolerance: 12,
    });

    L.control.zoom({ position: "bottomright" }).addTo(map);
    overlaysLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    let lastMoveTs = 0;
    map.on("dragend zoomend", () => {
      lastMoveTs = Date.now();
    });

    map.on("click", (e) => {
      if (Date.now() - lastMoveTs < 250) return;
      const list = districtsRef.current;
      if (!list || list.length === 0) return;
      let nearest = null;
      let bestKm = 45;
      for (const d of list) {
        const lat = Number(d.lat);
        const lng = Number(d.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
        const km = distanceKm(e.latlng.lat, e.latlng.lng, lat, lng);
        if (km < bestKm) {
          bestKm = km;
          nearest = d;
        }
      }
      if (nearest) {
        setNearMeNote("");
        setSelected(nearest);
        map.panTo([Number(nearest.lat), Number(nearest.lng)], { animate: true, duration: 0.45 });
      }
    });

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      map.remove();
      mapInstanceRef.current = null;
      baseLayerRef.current = null;
      labelLayerRef.current = null;
      markersLayerRef.current = null;
      overlaysLayerRef.current = null;
    };
  }, []);

  // 2. Switch Tile Layer (Dark Cyber / Esri Satellite / Streets)
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }
    if (labelLayerRef.current) {
      map.removeLayer(labelLayerRef.current);
      labelLayerRef.current = null;
    }

    const cfg = MAP_LAYERS[mapStyle] || MAP_LAYERS.dark;
    baseLayerRef.current = L.tileLayer(cfg.url, {
      attribution: cfg.attribution,
      maxZoom: cfg.maxZoom,
      className: cfg.darkFilter ? "odop-dark-tiles" : "",
    }).addTo(map);

    if (cfg.labelsUrl) {
      labelLayerRef.current = L.tileLayer(cfg.labelsUrl, {
        maxZoom: cfg.maxZoom,
        opacity: 0.92,
      }).addTo(map);
    }
  }, [mapStyle]);

  // 3. Render Clean Interactive Layers: Heatmap / Heritage Trail / Category Pins / Selected Beacon + Trade Arcs
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    const overlaysLayer = overlaysLayerRef.current;
    if (!map || !markersLayer || !overlaysLayer) return;

    markersLayer.clearLayers();
    overlaysLayer.clearLayers();

    if (showHeatmap) {
      districts.forEach((d) => {
        const lat = Number(d.lat);
        const lng = Number(d.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
        const exp = getDistrictExportCrore(d);
        const isFocus = Boolean(d.low_export_focus);
        const radius = isFocus ? 16000 : Math.min(44000, Math.max(15000, Math.sqrt(exp + 120) * 320));
        L.circle([lat, lng], {
          radius,
          color: isFocus ? "#f59e0b" : "#10b981",
          weight: 1,
          opacity: 0.45,
          fillColor: isFocus ? "#f59e0b" : exp >= 3000 ? "#22d3ee" : "#10b981",
          fillOpacity: isFocus ? 0.28 : exp >= 3000 ? 0.34 : 0.22,
          interactive: false,
        }).addTo(overlaysLayer);
      });
    }

    if (showTrail) {
      const trailStops = HERITAGE_TRAIL_IDS.map((id) => districts.find((d) => d.district_id === id)).filter(Boolean);
      if (trailStops.length >= 2) {
        const routeCoords = trailStops.map((d) => [Number(d.lat), Number(d.lng)]);
        L.polyline(routeCoords, {
          color: "#fbbf24",
          weight: 3.5,
          opacity: 0.9,
          dashArray: "10 8",
          className: "odop-animated-arc",
        }).addTo(overlaysLayer);

        trailStops.forEach((d, idx) => {
          const stopMarker = L.marker([Number(d.lat), Number(d.lng)], {
            icon: createTrailStopIcon(idx + 1),
            zIndexOffset: 650,
          });
          stopMarker.bindTooltip(
            `<span style="font-weight:700;color:#fde047;">Stop ${idx + 1}: ${escapeHtml(d.name_en)}</span> <span style="color:#6ee7b7;">• ${escapeHtml(d.odop_product_en || "")}</span>`,
            { direction: "top", offset: [0, -10], className: "odop-dark-tooltip" }
          );
          stopMarker.on("click", (ev) => {
            L.DomEvent.stopPropagation(ev);
            setNearMeNote("");
            setSelected(d);
            map.flyTo([Number(d.lat), Number(d.lng)], 9, { duration: 0.75 });
          });
          stopMarker.addTo(markersLayer);
        });
      }
    }

    if (activeCategory !== "all" || lowExportOnly) {
      filtered.forEach((dist) => {
        if (selected?.district_id === dist.district_id) return;
        const lat = Number(dist.lat);
        const lng = Number(dist.lng);
        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        const m = L.marker([lat, lng], {
          icon: createSubtleDotIcon(Boolean(dist.low_export_focus)),
          zIndexOffset: 300,
        });
        m.bindTooltip(
          `<span style="font-weight:700;color:#fff;">${escapeHtml(dist.name_en)}</span> <span style="color:#6ee7b7;">• ${escapeHtml(dist.odop_product_en || "")}</span>`,
          { direction: "top", offset: [0, -6], className: "odop-dark-tooltip" }
        );
        m.on("click", (ev) => {
          L.DomEvent.stopPropagation(ev);
          setNearMeNote("");
          setSelected(dist);
          map.flyTo([lat, lng], Math.max(map.getZoom(), 9), { duration: 0.75 });
        });
        m.addTo(markersLayer);
      });
    }

    if (selected) {
      const lat = Number(selected.lat);
      const lng = Number(selected.lng);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        const gateways = EXPORT_GATEWAY_IDS.filter((id) => id !== selected.district_id)
          .map((id) => districts.find((d) => d.district_id === id))
          .filter(Boolean)
          .slice(0, 4);

        gateways.forEach((gw) => {
          const arcPts = buildCurvedArc([lat, lng], [Number(gw.lat), Number(gw.lng)]);
          L.polyline(arcPts, {
            color: selected.low_export_focus ? "#fbbf24" : "#22d3ee",
            weight: 2.2,
            opacity: 0.8,
            dashArray: "7 7",
            className: "odop-animated-arc",
            interactive: false,
          }).addTo(overlaysLayer);

          L.circleMarker([Number(gw.lat), Number(gw.lng)], {
            radius: 4,
            color: "#38bdf8",
            fillColor: "#e0f2fe",
            fillOpacity: 0.9,
            weight: 1.5,
            interactive: false,
          }).addTo(overlaysLayer);
        });

        const selMarker = L.marker([lat, lng], {
          icon: createSelectedBeaconIcon(Boolean(selected.low_export_focus)),
          zIndexOffset: 1000,
        });
        selMarker.bindPopup(buildPopupHtml(selected, nearMeNote), {
          className: "odop-dark-popup",
          closeButton: true,
        });
        selMarker.addTo(markersLayer);
        selMarker.openPopup();
      }
    }
  }, [districts, filtered, selected, activeCategory, lowExportOnly, showHeatmap, showTrail, nearMeNote]);

  const handleNearMe = useCallback(() => {
    if (!("geolocation" in navigator) || districts.length === 0) {
      setNearMeNote("GPS unavailable — tap any UP city directly!");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        let nearest = null;
        let minKm = Infinity;
        for (const d of districts) {
          const lat = Number(d.lat);
          const lng = Number(d.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
          const km = distanceKm(latitude, longitude, lat, lng);
          if (km < minKm) {
            minKm = km;
            nearest = d;
          }
        }
        setLocating(false);
        if (nearest) {
          const distText = minKm < 5 ? "You are in this ODOP hub!" : `${minKm.toFixed(1)} km from your location`;
          setNearMeNote(distText);
          setSelected(nearest);
          if (mapInstanceRef.current) {
            mapInstanceRef.current.flyTo([Number(nearest.lat), Number(nearest.lng)], 10, { duration: 0.9 });
          }
        }
      },
      () => {
        setLocating(false);
        const kanpur = districts.find((d) => d.district_id === "UP-KNP") || districts[0];
        if (kanpur) {
          setNearMeNote("Default Hub (enable GPS for live distance)");
          setSelected(kanpur);
          if (mapInstanceRef.current) {
            mapInstanceRef.current.flyTo([Number(kanpur.lat), Number(kanpur.lng)], 9, { duration: 0.75 });
          }
        }
      },
      { enableHighAccuracy: false, timeout: 6000 }
    );
  }, [districts]);

  const handleToggleTrail = () => {
    setShowTrail((prev) => {
      const next = !prev;
      if (next && mapInstanceRef.current) {
        const stops = HERITAGE_TRAIL_IDS.map((id) => districts.find((d) => d.district_id === id)).filter(Boolean);
        if (stops.length >= 2) {
          const bounds = L.latLngBounds(stops.map((d) => [Number(d.lat), Number(d.lng)]));
          mapInstanceRef.current.fitBounds(bounds, { padding: [45, 45], duration: 0.75 });
        }
      }
      return next;
    });
  };

  const handleResetView = useCallback(() => {
    setSelected(null);
    setNearMeNote("");
    setActiveCategory("all");
    setLowExportOnly(false);
    setShowTrail(false);
    setShowHeatmap(false);
    setSearch("");
    if (mapInstanceRef.current) {
      mapInstanceRef.current.closePopup();
      mapInstanceRef.current.flyTo(UP_CENTER, UP_DEFAULT_ZOOM, { duration: 0.75 });
    }
  }, []);

  const handleSelectDistrictFromSearch = (dist) => {
    setNearMeNote("");
    setSelected(dist);
    setSearch("");
    if (mapInstanceRef.current && Number.isFinite(Number(dist.lat)) && Number.isFinite(Number(dist.lng))) {
      mapInstanceRef.current.flyTo([Number(dist.lat), Number(dist.lng)], 10, { duration: 0.75 });
    }
  };

  const narrateDistrict = () => {
    if (!selected) return;
    if (speaking) {
      stopVoice();
      setSpeaking(false);
      return;
    }
    const text = `नमस्ते! यह उत्तर प्रदेश का ${selected.name_hi || selected.name_en} जिला है। यहाँ का प्रसिद्ध ओडीओपी उत्पाद ${selected.odop_product_hi || selected.odop_product_en} है।`;
    setSpeaking(true);
    const ok = speakSweetVoice(text, { bcp47: "hi-IN", pitch: 1.08, rate: 0.94 }, () => setSpeaking(false));
    if (!ok) setSpeaking(false);
  };

  const selectedExportCrore = getDistrictExportCrore(selected);

  return (
    <div className="relative odop-desktop-fit w-full odop-hero-bg text-white overflow-x-hidden">
      <style>{`
        .odop-dark-tiles {
          filter: invert(100%) hue-rotate(190deg) brightness(90%) contrast(94%) saturate(125%);
        }
        .odop-pin-wrapper { background: transparent; border: none; }
        .odop-beacon {
          position: relative;
          width: 24px;
          height: 24px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .odop-beacon-core {
          width: 14px;
          height: 14px;
          border-radius: 9999px;
          display: block;
          position: relative;
          z-index: 2;
        }
        .odop-beacon-hub .odop-beacon-core {
          background: radial-gradient(circle at 35% 35%, #ffffff, #22d3ee 55%, #0284c7);
          border: 2px solid #cffafe;
          box-shadow: 0 0 18px rgba(34, 211, 238, 1);
        }
        .odop-beacon-focus .odop-beacon-core {
          background: radial-gradient(circle at 35% 35%, #ffffff, #fbbf24 55%, #d97706);
          border: 2px solid #fef9c3;
          box-shadow: 0 0 18px rgba(251, 191, 36, 1);
        }
        .odop-beacon-ring {
          position: absolute;
          inset: -6px;
          border-radius: 9999px;
          border: 2px solid rgba(34, 211, 238, 0.9);
          animation: odopBeaconPulse 1.7s cubic-bezier(0, 0, 0.2, 1) infinite;
          pointer-events: none;
        }
        .odop-beacon-focus .odop-beacon-ring { border-color: rgba(251, 191, 36, 0.95); }
        .odop-beacon-ring-2 { animation-delay: 0.75s; }
        @keyframes odopBeaconPulse {
          0% { transform: scale(0.6); opacity: 0.95; }
          100% { transform: scale(2.4); opacity: 0; }
        }
        .odop-dot {
          width: 11px;
          height: 11px;
          border-radius: 9999px;
          transition: transform 0.15s ease;
        }
        .odop-dot:hover { transform: scale(1.45); }
        .odop-dot-hub {
          background: #10b981;
          border: 1.5px solid #d1fae5;
          box-shadow: 0 0 8px rgba(16, 185, 129, 0.9);
        }
        .odop-dot-focus {
          background: #f59e0b;
          border: 1.5px solid #fef3c7;
          box-shadow: 0 0 8px rgba(245, 158, 11, 0.95);
        }
        .odop-trail-stop {
          width: 22px;
          height: 22px;
          border-radius: 9999px;
          background: linear-gradient(135deg, #fbbf24, #f97316);
          color: #070b14;
          font-size: 11px;
          font-weight: 800;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 2px solid #fef9c3;
          box-shadow: 0 0 14px rgba(251, 191, 36, 0.9);
        }
        .odop-animated-arc {
          animation: odopDashFlow 1.6s linear infinite;
        }
        @keyframes odopDashFlow {
          to { stroke-dashoffset: -28; }
        }
        .odop-dark-popup .leaflet-popup-content-wrapper {
          background: rgba(7, 14, 32, 0.95);
          color: #f8fafc;
          border: 1px solid rgba(34, 211, 238, 0.55);
          border-radius: 14px;
          box-shadow: 0 12px 35px rgba(0, 0, 0, 0.7), 0 0 16px rgba(34, 211, 238, 0.25);
        }
        .odop-dark-popup .leaflet-popup-tip { background: rgba(7, 14, 32, 0.95); }
        .odop-dark-popup .leaflet-popup-close-button { color: #94a3b8 !important; }
        .odop-dark-tooltip {
          background: rgba(7, 14, 32, 0.92) !important;
          border: 1px solid rgba(34, 211, 238, 0.45) !important;
          border-radius: 9999px !important;
          padding: 4px 10px !important;
          font-size: 12px !important;
        }
        .odop-dark-tooltip::before { border-top-color: rgba(7, 14, 32, 0.92) !important; }
        .leaflet-control-zoom a {
          background: rgba(10, 18, 38, 0.92) !important;
          color: #e2e8f0 !important;
          border-color: rgba(56, 189, 248, 0.45) !important;
        }
      `}</style>

      {/* Desktop Full-Screen Exact Frame Image (map-frame-bg.jpg) */}
      {frameUrl && (
        <img
          src={frameUrl}
          alt=""
          onError={() => setFrameIdx((p) => p + 1)}
          className="hidden lg:block absolute inset-0 w-full h-full object-fill pointer-events-none select-none z-0"
        />
      )}

      {/* Desktop Clickable Hitbox over Baked Top-Left ODOP Bharat Logo -> Returns Home */}
      <button
        type="button"
        onClick={() => onNavigate?.("home")}
        title="Back to ODOP Bharat Home"
        className="hidden lg:block absolute top-0 left-0 w-[24.5%] h-[10.5%] z-30 cursor-pointer focus:outline-none"
        aria-label="Back to Home"
      />

      {/* Mobile / Tablet Compact Header (shown only below lg) */}
      <div className="lg:hidden sticky top-0 z-40 bg-[#020818]/95 backdrop-blur-md border-b border-cyan-400/30 px-3.5 py-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigate?.("home")}
          className="flex items-center gap-2 text-left"
        >
          <span className="text-lg font-extrabold odop-wordmark-serif">
            <span className="text-white">ODOP</span> <span className="text-amber-400">Bharat</span>
          </span>
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onNavigate?.("home")}
            className="px-3 py-1.5 rounded-full odop-nav-pill text-xs font-semibold flex items-center gap-1"
          >
            <Home className="w-3.5 h-3.5" /> Home
          </button>
          {user && (
            <button
              type="button"
              onClick={onLogout}
              className="px-2.5 py-1.5 rounded-full odop-nav-pill text-xs font-semibold"
              aria-label="Logout"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Top Bar Overlay: Craft Category Pills (aligned inside the top header strip on desktop) */}
      <div className="relative z-20 px-3 pt-3 pb-1 lg:p-0 lg:absolute lg:top-[2.2%] lg:left-[26%] lg:right-[19%] lg:h-[7.2%] flex items-center gap-1.5 overflow-x-auto">
        {CRAFT_CATEGORIES.map((cat) => {
          const active = activeCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                active ? "odop-cyan-pill-active" : "odop-nav-pill"
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Desktop Top-Right Quick Home / Portal / Logout Pill */}
      <div className="hidden lg:flex absolute top-[2.5%] right-[1.5%] z-30 items-center gap-1.5">
        <button
          type="button"
          onClick={() => onNavigate?.("home")}
          className="px-3 py-1.5 rounded-full odop-nav-pill text-xs font-semibold flex items-center gap-1"
        >
          <Home className="w-3.5 h-3.5 text-sky-300" /> Home
        </button>
        {user ? (
          <button
            type="button"
            onClick={onLogout}
            className="px-3 py-1.5 rounded-full odop-nav-pill hover:!border-rose-400/70 text-xs font-semibold flex items-center gap-1"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 text-xs font-bold shadow-[0_0_12px_rgba(251,191,36,0.55)]"
          >
            Login
          </button>
        )}
      </div>

      {/* Map Toolbar Strip (sits cleanly in the dark gap just above the glowing map box on desktop) */}
      <div className="relative z-20 px-3 py-2 lg:p-0 lg:absolute lg:top-[11.6%] lg:left-[2.2%] lg:right-[2.2%] lg:h-[5.4%] flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="px-3 py-1 rounded-full bg-[#061536]/92 border border-sky-400/45 flex items-center gap-1.5 text-xs font-bold text-white shadow-[0_0_10px_rgba(56,189,248,0.28)]">
            <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
            {activeCategory !== "all" || lowExportOnly ? `${filtered.length} / 75 Districts` : "75 Districts"}
          </div>

          <button
            type="button"
            onClick={() => setMapStyle("dark")}
            className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${
              mapStyle === "dark" ? "odop-cyan-pill-active" : "odop-nav-pill"
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" /> Dark
          </button>
          <button
            type="button"
            onClick={() => setMapStyle("satellite")}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${
              mapStyle === "satellite"
                ? "bg-emerald-500/35 text-emerald-100 border border-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.65)]"
                : "odop-nav-pill"
            }`}
          >
            <Satellite className="w-3.5 h-3.5 text-sky-300" /> Satellite
          </button>
          <button
            type="button"
            onClick={() => setMapStyle("streets")}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${
              mapStyle === "streets"
                ? "bg-amber-500/35 text-amber-100 border border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.6)]"
                : "odop-nav-pill"
            }`}
          >
            <MapIcon className="w-3.5 h-3.5 text-sky-300" /> Streets
          </button>
          <button
            type="button"
            onClick={handleNearMe}
            disabled={locating}
            className="px-2.5 py-1 rounded-full odop-nav-pill hover:!border-emerald-300 text-xs font-semibold flex items-center gap-1"
          >
            <LocateFixed className={`w-3.5 h-3.5 text-emerald-400 ${locating ? "animate-spin" : ""}`} />
            {locating ? "Locating..." : "Near Me"}
          </button>
          <button
            type="button"
            onClick={handleToggleTrail}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${
              showTrail
                ? "bg-amber-500/35 border border-amber-300 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.6)]"
                : "odop-nav-pill"
            }`}
          >
            <Route className="w-3.5 h-3.5 text-amber-400" /> Craft Trail
          </button>
          <button
            type="button"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${
              showHeatmap
                ? "bg-orange-500/35 border border-orange-300 text-orange-100 shadow-[0_0_12px_rgba(249,115,22,0.6)]"
                : "odop-nav-pill"
            }`}
          >
            <Flame className="w-3.5 h-3.5 text-orange-400" /> Heatmap
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="px-2.5 py-1 rounded-full odop-nav-pill text-xs font-semibold flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5 text-sky-300" /> Reset
          </button>
        </div>

        {/* Search + 12 Focus on Right */}
        <div className="flex items-center gap-1.5 relative">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-sky-300/85 absolute left-2.5 top-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search district..."
              className="pl-8 pr-3 py-1 text-xs rounded-full bg-[#061332]/92 border border-sky-400/40 text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-cyan-300 w-36 sm:w-44"
            />
            {search.trim().length > 0 && (
              <div className="absolute right-0 mt-1.5 w-60 max-h-60 overflow-y-auto rounded-2xl bg-[#05102b]/96 border border-cyan-400/50 shadow-2xl z-[600] divide-y divide-slate-800/80 backdrop-blur-md">
                {filtered.slice(0, 8).map((d) => (
                  <button
                    key={d.district_id}
                    type="button"
                    onClick={() => handleSelectDistrictFromSearch(d)}
                    className="w-full text-left px-3.5 py-2 hover:bg-sky-500/15 transition flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-bold text-white">{d.name_en}</div>
                      <div className="text-[11px] text-cyan-300 truncate">{d.odop_product_en}</div>
                    </div>
                    <span className="text-[10px] font-mono text-amber-300">{d.district_id}</span>
                  </button>
                ))}
                {filtered.length === 0 && (
                  <div className="px-3 py-2 text-xs text-slate-400">No matching UP district found.</div>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setLowExportOnly((v) => !v)}
            className={`px-2.5 py-1 rounded-full text-xs font-semibold flex items-center gap-1 ${
              lowExportOnly
                ? "bg-amber-500/30 border border-amber-300 text-amber-100"
                : "odop-nav-pill"
            }`}
          >
            <Filter className="w-3.5 h-3.5 text-amber-300" /> 12 Focus
          </button>
        </div>
      </div>

      {/* LEFT BOX: Exact Fit inside the Left Glowing Frame on Desktop, Stacked Card on Mobile */}
      <div className="relative z-10 mx-3 mb-4 lg:m-0 lg:absolute lg:top-[18.4%] lg:left-[2.1%] lg:w-[66.6%] lg:h-[61.6%] rounded-xl overflow-hidden odop-map-frame lg:border-0 lg:shadow-none lg:bg-transparent">
        <div ref={mapContainerRef} className="w-full h-[380px] sm:h-[440px] lg:h-full z-0" />

        {/* Bottom-Left Dynamic Status Pill */}
        <div className="pointer-events-none absolute bottom-3 left-3 z-[400] px-3.5 py-1.5 rounded-full bg-[#040e26]/92 backdrop-blur-md border border-cyan-400/45 flex items-center gap-2 text-[11px] sm:text-xs font-medium text-slate-100 shadow-lg max-w-[72%] truncate">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee] shrink-0" />
          <span className="truncate">
            {selected
              ? `${selected.name_en} • ${selected.odop_product_en}${nearMeNote ? ` (${nearMeNote})` : ""}`
              : showTrail
                ? "UP Heritage Craft Trail: Agra → Kanpur → Lucknow → Ayodhya → Prayagraj → Varanasi"
                : activeCategory !== "all"
                  ? `Showing ${filtered.length} ${CRAFT_CATEGORIES.find((c) => c.id === activeCategory)?.label} hubs`
                  : "Tap any UP city on the map to highlight"}
          </span>
        </div>
      </div>

      {/* RIGHT BOX: Exact Fit inside the Right Glowing Frame on Desktop (transparent so baked palace shows!) */}
      <div className="relative z-10 mx-3 mb-6 lg:m-0 lg:absolute lg:top-[18.4%] lg:left-[70.8%] lg:w-[27.1%] lg:h-[61.6%] rounded-2xl overflow-hidden odop-detail-card lg:bg-none lg:bg-transparent lg:border-0 lg:shadow-none lg:backdrop-blur-none p-4 lg:p-4 flex flex-col justify-between gap-2.5 lg:overflow-y-auto">
        <MobilePalaceAccent />

        {selected ? (
          <>
            <div className="relative z-10 space-y-2.5">
              {/* Top ID + District Name + Export Hub Pill */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-300 drop-shadow">
                    {selected.district_id}
                  </span>
                  <h3 className="text-2xl font-extrabold text-white leading-tight drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
                    {selected.name_en}
                  </h3>
                  <p className="text-sm font-medium text-sky-100/95 mt-0.5 drop-shadow">{selected.name_hi}</p>
                </div>

                {selected.low_export_focus ? (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#382306]/85 text-amber-200 border border-amber-400/75 shadow-[0_0_12px_rgba(251,191,36,0.45)] flex items-center gap-1 shrink-0 backdrop-blur-md">
                    <Award className="w-3.5 h-3.5 text-amber-300" /> Focus District
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#052e2b]/85 text-emerald-200 border border-emerald-400/75 shadow-[0_0_12px_rgba(52,211,153,0.45)] flex items-center gap-1 shrink-0 backdrop-blur-md">
                    <Award className="w-3.5 h-3.5 text-amber-300" /> Export Hub
                  </span>
                )}
              </div>

              {nearMeNote && (
                <div className="px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs font-semibold text-emerald-200">
                  📍 {nearMeNote}
                </div>
              )}

              {/* Official ODOP Heritage Craft Block */}
              <div className="pt-2 border-t border-sky-300/20 space-y-0.5">
                <div className="text-xs font-medium text-sky-200/90 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  Official ODOP Heritage Craft
                </div>
                <div className="text-base sm:text-lg font-extrabold text-cyan-300 leading-snug drop-shadow">
                  {selected.odop_product_en}
                </div>
                <div className="text-xs text-slate-200/95">{selected.odop_product_hi}</div>
              </div>

              {/* FY24-25 Exports & Category Glass Cards */}
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-[#04112e]/82 border border-sky-400/35">
                  <div className="text-[11px] text-sky-200/80 flex items-center gap-1">
                    <TrendingUp className="w-3.5 h-3.5 text-sky-400" /> FY24-25 Exports
                  </div>
                  <div className="text-base font-extrabold text-white mt-0.5">
                    {selectedExportCrore > 0
                      ? `₹${selectedExportCrore.toLocaleString("en-IN")} Cr`
                      : selected.low_export_focus
                        ? "< ₹10 Cr"
                        : "Verified Hub"}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#04112e]/82 border border-sky-400/35">
                  <div className="text-[11px] text-sky-200/80 flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5 text-sky-400" /> Category
                  </div>
                  <div className="text-sm font-extrabold text-amber-300 mt-0.5 truncate">
                    {selected.craft_category}
                  </div>
                </div>
              </div>

              {/* Official GI Heritage Tags */}
              {selected.gi_tags?.length > 0 && (
                <div>
                  <div className="text-xs text-sky-200/85 mb-1 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" /> Official GI Heritage Tags
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {selected.gi_tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-cyan-500/15 text-cyan-200 border border-cyan-400/40"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Products & Artisans Row */}
              <div className="flex items-center justify-between gap-2 pt-0.5 px-1 text-xs font-semibold text-slate-200">
                <span className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
                  Live Products: <strong className="text-white">{liveStats ? liveStats.active_products_count : 0}</strong>
                </span>
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-amber-400" />
                  Artisans: <strong className="text-white">{liveStats ? liveStats.registered_artisans_count : 0}</strong>
                </span>
              </div>
            </div>

            {/* Glowing Golden Voice CTA + Glowing Blue Marketplace CTA */}
            <div className="relative z-10 space-y-2 pt-1 shrink-0">
              <button
                type="button"
                onClick={narrateDistrict}
                className="w-full py-2 px-3.5 rounded-xl odop-voice-btn text-amber-100 text-xs sm:text-sm font-bold flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2 text-left">
                  {speaking ? (
                    <VolumeX className="w-4 h-4 text-amber-300 shrink-0" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-amber-300 shrink-0" />
                  )}
                  <span className="leading-tight">
                    {speaking ? "Stop Offline Voice" : "Hear District Story"}
                    <span className="block text-[10px] font-medium text-amber-200/85">(100% Offline Voice)</span>
                  </span>
                </span>
                {speaking ? (
                  <Square className="w-4 h-4 fill-amber-300 text-amber-300 shrink-0" />
                ) : (
                  <Play className="w-4 h-4 fill-amber-300 text-amber-300 shrink-0" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onSelectDistrictForMarket(selected.district_id)}
                className="w-full py-2 px-3.5 rounded-xl odop-market-btn text-white text-xs sm:text-sm font-bold flex items-center justify-between gap-2"
              >
                <span className="flex items-center gap-2 truncate">
                  <Globe2 className="w-4 h-4 text-sky-300 shrink-0" />
                  <span className="truncate">Explore {selected.name_en} Marketplace</span>
                </span>
                <ChevronRight className="w-4 h-4 text-sky-200 shrink-0" />
              </button>
            </div>
          </>
        ) : (
          <div className="relative z-10 h-full flex flex-col items-center justify-center text-center py-8 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/20 border border-sky-300/45 shadow-[0_0_18px_rgba(56,189,248,0.4)] flex items-center justify-center">
              <Compass className="w-6 h-6 text-cyan-300" />
            </div>
            <div className="text-base font-extrabold text-white drop-shadow">Explore Any UP District</div>
            <p className="text-xs text-sky-100/85 max-w-[230px] leading-relaxed">
              Click any city on the map, tap <strong className="text-emerald-300">Near Me</strong>, try the{" "}
              <strong className="text-amber-300">Craft Trail</strong>, or filter by craft category above!
            </p>
          </div>
        )}
      </div>

      {/* Mobile-only Footer (Desktop already has the baked bottom bar in map-frame-bg.jpg) */}
      <div className="lg:hidden border-t border-sky-300/20 bg-[#020818] px-4 py-3 text-center">
        <span className="text-sm text-white odop-script-tagline">Vocal for Local • Made in Uttar Pradesh</span>
      </div>
    </div>
  );
}
