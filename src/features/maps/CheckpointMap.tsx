import { useEffect, useRef, useState } from "react";
import type {
  Map as GLMap,
  Marker as GLMarker,
  GeoJSONSource,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import {
  checkpointLabel,
  type Checkpoint,
  type Coordinates,
} from "../../domain/tour";
import { readConfig } from "../../lib/config";
import { MapFallback } from "./MapFallback";
import { useLocation } from "./useLocation";
type Props = {
  checkpoints: Checkpoint[];
  selectedCheckpointId: string | null;
  mode: "author" | "viewer";
  onSelect: (id: string) => void;
  onPositionChange?: (id: string, position: Coordinates) => void;
};
const longitude = (lng: number) => ((((lng + 180) % 360) + 360) % 360) - 180;
function fit(map: GLMap, checkpoints: Checkpoint[]) {
  const pins = checkpoints.flatMap((c) =>
    c.coordinates ? [c.coordinates] : [],
  );
  if (!pins.length) return;
  map.fitBounds(
    [
      [
        Math.min(...pins.map((p) => p.lng)),
        Math.min(...pins.map((p) => p.lat)),
      ],
      [
        Math.max(...pins.map((p) => p.lng)),
        Math.max(...pins.map((p) => p.lat)),
      ],
    ],
    {
      padding: { top: 100, right: 60, bottom: 70, left: 40 },
      maxZoom: 16,
      duration: 0,
    },
  );
}
function circle(center: Coordinates, accuracy: number) {
  const lat = (center.lat * Math.PI) / 180,
    lng = (center.lng * Math.PI) / 180,
    radius = accuracy / 6371000;
  const points = Array.from({ length: 49 }, (_, index) => {
    const angle = (index * 2 * Math.PI) / 48;
    const phi = Math.asin(
      Math.sin(lat) * Math.cos(radius) +
        Math.cos(lat) * Math.sin(radius) * Math.cos(angle),
    );
    const lambda =
      lng +
      Math.atan2(
        Math.sin(angle) * Math.sin(radius) * Math.cos(lat),
        Math.cos(radius) - Math.sin(lat) * Math.sin(phi),
      );
    return [(lambda * 180) / Math.PI, (phi * 180) / Math.PI];
  });
  return {
    type: "FeatureCollection" as const,
    features: [
      {
        type: "Feature" as const,
        properties: {},
        geometry: { type: "Polygon" as const, coordinates: [points] },
      },
      {
        type: "Feature" as const,
        properties: {},
        geometry: {
          type: "Point" as const,
          coordinates: [center.lng, center.lat],
        },
      },
    ],
  };
}
export function CheckpointMap(props: Props) {
  const container = useRef<HTMLDivElement>(null),
    instance = useRef<GLMap | null>(null),
    library = useRef<typeof import("maplibre-gl") | null>(null),
    latest = useRef(props);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
      "loading",
    ),
    [attempt, setAttempt] = useState(0);
  const location = useLocation(),
    key = readConfig().maptilerKey;
  useEffect(() => {
    latest.current = props;
  });
  useEffect(() => {
    let active = true,
      disposed = false,
      map: GLMap | undefined;
    const dispose = () => {
      if (!disposed) {
        disposed = true;
        try {
          map?.remove();
        } catch {
          /* A failed GPU constructor can leave MapLibre without a painter. */
        } finally {
          if (instance.current === map) instance.current = null;
          container.current?.replaceChildren();
        }
      }
    };
    const fail = () => {
      if (active) {
        dispose();
        setStatus("error");
      }
    };
    setStatus("loading");
    const timer = setTimeout(fail, 20000);
    if (!key) {
      clearTimeout(timer);
      fail();
      return () => {
        active = false;
      };
    }
    import("maplibre-gl")
      .then((api) => {
        if (!active || disposed || !container.current) return;
        library.current = api;
        api.setWorkerUrl(workerUrl);
        try {
          map = new api.Map({
            container: container.current,
            style:
              "https://api.maptiler.com/maps/streets-v4/style.json?key=" +
              encodeURIComponent(key),
            center: [0, 0],
            zoom: 1,
            attributionControl: { compact: false },
          });
          instance.current = map;
          if (!map.getCanvas().getContext("webgl2")) {
            clearTimeout(timer);
            fail();
            return;
          }
          map.addControl(
            new api.NavigationControl({ showCompass: false }),
            "top-right",
          );
          map.on("error", (event) => {
            if (import.meta.env.DEV)
              console.warn(
                "Map diagnostic",
                "provider",
                event.error.message.replace(
                  /https?:\/\/\S+/g,
                  "[provider URL]",
                ),
              );
            fail();
          });
          map.on("webglcontextlost", fail);
          map.on("load", () => {
            if (!active || disposed) return;
            clearTimeout(timer);
            fit(map!, latest.current.checkpoints);
            setStatus("ready");
          });
          map.on("click", (event) => {
            const current = latest.current;
            if (
              current.mode !== "author" ||
              !current.selectedCheckpointId ||
              !current.checkpoints.some(
                (c) => c.id === current.selectedCheckpointId,
              )
            )
              return;
            if (
              event.originalEvent.target instanceof Element &&
              event.originalEvent.target.closest(".checkpoint-map-marker")
            )
              return;
            current.onPositionChange?.(current.selectedCheckpointId, {
              lat: event.lngLat.lat,
              lng: longitude(event.lngLat.lng),
            });
          });
        } catch (error) {
          if (import.meta.env.DEV)
            console.warn(
              "Map initialization diagnostic",
              error instanceof Error ? error.message : "unknown",
            );
          clearTimeout(timer);
          fail();
        }
      })
      .catch((error) => {
        if (import.meta.env.DEV)
          console.warn(
            "Map import diagnostic",
            error instanceof Error ? error.message : "unknown",
          );
        clearTimeout(timer);
        fail();
      });
    return () => {
      active = false;
      clearTimeout(timer);
      dispose();
    };
  }, [key, attempt]);
  useEffect(() => {
    const map = instance.current,
      api = library.current;
    if (status !== "ready" || !map || !api) return;
    const markers: GLMarker[] = [];
    props.checkpoints.forEach((checkpoint, index) => {
      if (!checkpoint.coordinates) return;
      const element = document.createElement("button");
      element.type = "button";
      element.className =
        "checkpoint-map-marker" +
        (checkpoint.id === props.selectedCheckpointId ? " selected" : "");
      element.textContent = String(index + 1);
      const endpoint = checkpointLabel(index, props.checkpoints.length);
      element.setAttribute(
        "aria-label",
        `Checkpoint ${index + 1}: ${checkpoint.title || "Untitled checkpoint"}${endpoint ? ", " + endpoint : ""}`,
      );
      if (checkpoint.id === props.selectedCheckpointId)
        element.setAttribute("aria-current", "step");
      element.addEventListener("click", (event) => {
        event.stopPropagation();
        latest.current.onSelect(checkpoint.id);
      });
      const marker = new api.Marker({
        element,
        draggable:
          props.mode === "author" &&
          checkpoint.id === props.selectedCheckpointId,
      })
        .setLngLat([checkpoint.coordinates.lng, checkpoint.coordinates.lat])
        .addTo(map);
      marker.on("dragend", () => {
        const current = latest.current;
        if (
          current.mode !== "author" ||
          current.selectedCheckpointId !== checkpoint.id ||
          !current.checkpoints.some((c) => c.id === checkpoint.id)
        )
          return;
        const pos = marker.getLngLat();
        current.onPositionChange?.(checkpoint.id, {
          lat: pos.lat,
          lng: longitude(pos.lng),
        });
      });
      markers.push(marker);
    });
    return () => markers.forEach((marker) => marker.remove());
  }, [status, props.checkpoints, props.selectedCheckpointId, props.mode]);
  useEffect(() => {
    const map = instance.current;
    if (status !== "ready" || !map || !location.position) return;
    const { coordinates, accuracy } = location.position,
      data = circle(coordinates, accuracy);
    const source = map.getSource("browser-location") as
      GeoJSONSource | undefined;
    if (source) source.setData(data);
    else {
      map.addSource("browser-location", { type: "geojson", data });
      map.addLayer({
        id: "location-accuracy",
        type: "fill",
        source: "browser-location",
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: { "fill-color": "#2760ba", "fill-opacity": 0.15 },
      });
      map.addLayer({
        id: "location-dot",
        type: "circle",
        source: "browser-location",
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-radius": 7,
          "circle-color": "#2760ba",
          "circle-stroke-color": "white",
          "circle-stroke-width": 2,
        },
      });
    }
    map.flyTo({
      center: [coordinates.lng, coordinates.lat],
      zoom: Math.max(map.getZoom(), 14),
    });
  }, [status, location.position]);
  return (
    <section className="guidance-map" aria-label="Checkpoint guidance map">
      <h2>Guidance map</h2>
      {props.mode === "author" && (
        <p className="field-hint">
          Click the map to place the selected checkpoint. Drag its pin to adjust
          it.
        </p>
      )}
      <div className="map-frame" hidden={status === "error"}>
        <div
          ref={container}
          className="map-canvas"
          aria-label="Interactive checkpoint map"
        />
        <a
          className="maptiler-logo"
          href="https://www.maptiler.com"
          target="_blank"
          rel="noreferrer"
        >
          <img
            src="https://api.maptiler.com/resources/logo.svg"
            alt="MapTiler"
          />
        </a>
      </div>
      {status === "loading" && (
        <p role="status">Loading map… Checkpoint content is ready below.</p>
      )}
      {status === "error" ? (
        <MapFallback onRetry={() => setAttempt((a) => a + 1)} />
      ) : (
        <div className="map-actions">
          <button
            className="secondary"
            disabled={status !== "ready"}
            onClick={() => {
              if (instance.current)
                fit(instance.current, latest.current.checkpoints);
            }}
          >
            Fit checkpoints
          </button>
          <button
            className="secondary"
            disabled={status !== "ready" || location.status === "loading"}
            onClick={location.request}
          >
            {location.status === "loading"
              ? "Finding location…"
              : "Show my location"}
          </button>
        </div>
      )}
      {location.message && (
        <p role="status" className="field-hint">
          {location.message}
        </p>
      )}
      {location.position && (
        <p className="field-hint">
          Approximate accuracy: {Math.round(location.position.accuracy)} metres.
          Your location is not saved.
        </p>
      )}
      <p className="field-hint">
        Pins guide you. Your distance and location permission never restrict a
        checkpoint.
      </p>
    </section>
  );
}
