import { useEffect, useRef, useState } from "react";
import type { Coordinates } from "../../domain/tour";
export function useLocation() {
  const [status, setStatus] = useState("idle"),
    [position, setPosition] = useState<{
      coordinates: Coordinates;
      accuracy: number;
    } | null>(null),
    [message, setMessage] = useState<string | null>(null);
  const active = useRef(true),
    attempt = useRef(0);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      attempt.current++;
    };
  }, []);
  function request() {
    if (!navigator.geolocation) {
      setStatus("error");
      setMessage(
        "Your browser cannot provide a location. Use the photos, map pins and descriptions.",
      );
      return;
    }
    const current = ++attempt.current;
    setStatus("loading");
    setMessage(null);
    navigator.geolocation.getCurrentPosition(
      (result) => {
        if (!active.current || current !== attempt.current) return;
        const { latitude: lat, longitude: lng, accuracy } = result.coords;
        if (
          !Number.isFinite(lat) ||
          !Number.isFinite(lng) ||
          !Number.isFinite(accuracy) ||
          lat < -90 ||
          lat > 90 ||
          lng < -180 ||
          lng > 180 ||
          accuracy < 0
        ) {
          setStatus("error");
          setMessage(
            "Your location could not be read accurately. All checkpoints remain available.",
          );
          return;
        }
        setPosition({ coordinates: { lat, lng }, accuracy });
        setStatus("ready");
      },
      (error) => {
        if (!active.current || current !== attempt.current) return;
        setStatus("error");
        setMessage(
          error.code === 1
            ? "Location permission was denied. All checkpoints remain available."
            : "Your location could not be found. All checkpoints remain available.",
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 0 },
    );
  }
  return { status, position, message, request };
}
