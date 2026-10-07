import { beforeEach, it, expect, vi } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CheckpointMap } from "../../src/features/maps/CheckpointMap";
import { fixture } from "../fixtures/tour";
const state = vi.hoisted(() => ({
  maps: [] as {
    on: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
    fitBounds: ReturnType<typeof vi.fn>;
  }[],
  markers: [] as {
    element: HTMLElement;
    on: ReturnType<typeof vi.fn>;
    getLngLat: ReturnType<typeof vi.fn>;
  }[],
  fail: false,
  partial: false,
}));
vi.mock("../../src/lib/config", () => ({
  readConfig: () => ({ maptilerKey: "fixture-key" }),
}));
vi.mock("maplibre-gl", () => ({
  Map: vi.fn(function (options) {
    if (state.fail) throw Error("WebGL unavailable");
    const map = {
      on: vi.fn((name, handler) => {
        if (name === "load") queueMicrotask(handler);
      }),
      remove: vi.fn(() => {
        if (state.partial) throw Error("partial renderer cleanup");
      }),
      getCanvas: () => ({ getContext: () => (state.partial ? null : {}) }),
      fitBounds: vi.fn(),
      addControl: vi.fn(),
      resize: vi.fn(),
      getSource: vi.fn(),
      addSource: vi.fn(),
      addLayer: vi.fn(),
      isStyleLoaded: () => true,
      flyTo: vi.fn(),
      container: options.container,
    };
    state.maps.push(map);
    return map;
  }),
  Marker: vi.fn(function ({ element }) {
    const marker = {
      element,
      on: vi.fn(),
      getLngLat: vi.fn(() => ({ lat: 2, lng: 181 })),
      setLngLat: vi.fn().mockReturnThis(),
      addTo: vi.fn(function (map) {
        map.container.append(element);
        return marker;
      }),
      remove: vi.fn(() => element.remove()),
    };
    state.markers.push(marker);
    return marker;
  }),
  NavigationControl: vi.fn(),
  setWorkerUrl: vi.fn(),
}));
beforeEach(() => {
  state.maps = [];
  state.markers = [];
  state.fail = false;
  state.partial = false;
});
it("renders zero coordinates and start/finish labels, selects freely and reuses its map on selection", async () => {
  const checkpoints = fixture().checkpoints;
  checkpoints[0].coordinates = { lat: 0, lng: 0 };
  const select = vi.fn();
  const props = {
    checkpoints,
    selectedCheckpointId: checkpoints[0].id,
    mode: "viewer" as const,
    onSelect: select,
  };
  const view = render(<CheckpointMap {...props} />);
  await screen.findByRole("button", {
    name: "Checkpoint 1: Checkpoint 1, Start",
  });
  await userEvent.click(
    screen.getByRole("button", { name: "Checkpoint 3: Checkpoint 3, Finish" }),
  );
  expect(select).toHaveBeenCalledWith(checkpoints[2].id);
  view.rerender(
    <CheckpointMap {...props} selectedCheckpointId={checkpoints[2].id} />,
  );
  expect(state.maps).toHaveLength(1);
  view.unmount();
  expect(state.maps[0].remove).toHaveBeenCalledTimes(1);
});
it("places only the selected checkpoint and ignores a late drag from a previously selected marker", async () => {
  const checkpoints = fixture().checkpoints,
    onPositionChange = vi.fn();
  const props = {
    checkpoints,
    selectedCheckpointId: checkpoints[0].id,
    mode: "author" as const,
    onSelect: vi.fn(),
    onPositionChange,
  };
  const view = render(<CheckpointMap {...props} />);
  await screen.findByRole("button", {
    name: "Checkpoint 1: Checkpoint 1, Start",
  });
  const click = state.maps[0].on.mock.calls.find(
    ([event]) => event === "click",
  )![1];
  act(() =>
    click({
      lngLat: { lat: 2, lng: 181 },
      originalEvent: { target: document.body },
    }),
  );
  expect(onPositionChange).toHaveBeenCalledWith(checkpoints[0].id, {
    lat: 2,
    lng: -179,
  });
  const oldDrag = state.markers[0].on.mock.calls.find(
    ([event]) => event === "dragend",
  )![1];
  view.rerender(
    <CheckpointMap {...props} selectedCheckpointId={checkpoints[2].id} />,
  );
  act(() => oldDrag());
  expect(onPositionChange).toHaveBeenCalledTimes(1);
});
it("shows a usable fallback when WebGL or the provider fails", async () => {
  state.fail = true;
  const view = render(
    <CheckpointMap
      checkpoints={fixture().checkpoints}
      selectedCheckpointId={null}
      mode="viewer"
      onSelect={vi.fn()}
    />,
  );
  await screen.findByText(/Map unavailable/);
  view.unmount();
  state.fail = false;
  render(
    <CheckpointMap
      checkpoints={fixture().checkpoints}
      selectedCheckpointId={null}
      mode="viewer"
      onSelect={vi.fn()}
    />,
  );
  await screen.findByRole("button", { name: "Fit checkpoints" });
  const fail = state.maps
    .at(-1)!
    .on.mock.calls.find(([event]) => event === "error")![1];
  act(() => fail({ error: Error("HTTP 429") }));
  await screen.findByText(/Map unavailable/);
});
it("requests location only after the explicit action and handles denied permission", async () => {
  const getCurrentPosition = vi.fn((_success, error) => error({ code: 1 })),
    watchPosition = vi.fn();
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition, watchPosition },
  });
  render(
    <CheckpointMap
      checkpoints={fixture().checkpoints}
      selectedCheckpointId={null}
      mode="viewer"
      onSelect={vi.fn()}
    />,
  );
  await screen.findByRole("button", { name: "Fit checkpoints" });
  expect(getCurrentPosition).not.toHaveBeenCalled();
  await userEvent.click(
    screen.getByRole("button", { name: "Show my location" }),
  );
  await waitFor(() =>
    expect(screen.getByText(/Location permission was denied/)).toBeVisible(),
  );
  expect(watchPosition).not.toHaveBeenCalled();
});

it("keeps fallback usable when a failed GPU constructor returns an incomplete map whose cleanup throws", async () => {
  state.partial = true;
  const view = render(
    <CheckpointMap
      checkpoints={fixture().checkpoints}
      selectedCheckpointId={null}
      mode="viewer"
      onSelect={vi.fn()}
    />,
  );
  await screen.findByText(/Map unavailable/);
  expect(() => view.unmount()).not.toThrow();
});
