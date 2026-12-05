import { useState } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { TourContent } from "../../src/domain/tour";
import { TourView } from "../../src/features/viewer/TourView";
import { fixture } from "../fixtures/tour";

beforeEach(() => sessionStorage.clear());

function source(): TourContent {
  const content: TourContent = fixture();
  content.checkpoints[0].photos = [
    {
      assetId: "location",
      role: "location",
      description: "Clock tower reference",
    },
    {
      assetId: "learning",
      role: "illustration",
      description: "How the clock works",
    },
  ];
  return content;
}
function Visit({
  visitKey,
  matching = false,
}: {
  visitKey?: string;
  matching?: boolean;
}) {
  const [content] = useState(source);
  const [selected, setSelected] = useState(content.checkpoints[0].id);
  return (
    <TourView
      content={content}
      selectedCheckpointId={selected}
      onSelect={setSelected}
      visitKey={visitKey}
      renderPhotos={(_, photos) => (
        <>
          {photos.map((photo) => (
            <p key={photo.assetId}>{photo.description}</p>
          ))}
        </>
      )}
      renderMatching={
        matching
          ? (_, onMatched) => (
              <button onClick={onMatched}>
                Simulate successful comparison
              </button>
            )
          : undefined
      }
    />
  );
}
it("keeps finding guidance and location photos visible while concealing the story, illustration and activity", async () => {
  render(<Visit />);
  expect(screen.getByText("Use the written location guidance.")).toBeVisible();
  expect(screen.getByText("Clock tower reference")).toBeVisible();
  expect(
    screen.queryByText("Explanation for checkpoint 1"),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("How the clock works")).not.toBeInTheDocument();
  expect(screen.queryByText("Observe two features.")).not.toBeInTheDocument();
  expect(screen.getByText(/Photo comparison isn.t available/)).toBeVisible();
  screen.getByRole("button", { name: "Unlock anyway" }).focus();
  await userEvent.keyboard("{Enter}");
  expect(
    screen.getByRole("heading", { name: "Explore this place" }),
  ).toHaveFocus();
  expect(screen.getByText("Checkpoint content unlocked")).toBeVisible();
  expect(screen.getByText("Explanation for checkpoint 1")).toBeVisible();
  expect(screen.getByText("How the clock works")).toBeVisible();
  expect(screen.getByText("Observe two features.")).toBeVisible();
});
it("remembers manual reveals across unrestricted navigation and focuses the newly selected checkpoint", async () => {
  const user = userEvent.setup();
  render(<Visit />);
  await user.click(screen.getByRole("button", { name: "Unlock anyway" }));
  await user.click(screen.getByRole("button", { name: "Next checkpoint" }));
  expect(screen.getByRole("heading", { name: "Checkpoint 2" })).toHaveFocus();
  expect(
    screen.queryByText("Explanation for checkpoint 2"),
  ).not.toBeInTheDocument();
  await user.selectOptions(
    screen.getByRole("combobox"),
    "00000000-0000-4000-8000-000000000003",
  );
  expect(screen.getByRole("heading", { name: "Checkpoint 3" })).toHaveFocus();
  await user.selectOptions(
    screen.getByRole("combobox"),
    "00000000-0000-4000-8000-000000000001",
  );
  expect(screen.getByText("Explanation for checkpoint 1")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Unlock anyway" }),
  ).not.toBeInTheDocument();
});
it("a successful comparison reveals only its checkpoint, with the same content as manual unlock", async () => {
  const user = userEvent.setup();
  render(<Visit matching />);
  await user.click(
    screen.getByRole("button", { name: "Simulate successful comparison" }),
  );
  expect(screen.getByText("Explanation for checkpoint 1")).toBeVisible();
  expect(screen.getByText("How the clock works")).toBeVisible();
  expect(screen.getByText("Observe two features.")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Next checkpoint" }));
  expect(
    screen.queryByText("Explanation for checkpoint 2"),
  ).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Unlock anyway" })).toBeEnabled();
});
it("persists reveals on reload in this tab but separates publications, revisions and private previews", async () => {
  const user = userEvent.setup();
  let view = render(<Visit visitKey="public:tour-a:1" />);
  await user.click(screen.getByRole("button", { name: "Unlock anyway" }));
  view.unmount();
  view = render(<Visit visitKey="public:tour-a:1" />);
  expect(screen.getByText("Explanation for checkpoint 1")).toBeVisible();
  view.rerender(<Visit visitKey="public:tour-a:2" />);
  expect(
    screen.queryByText("Explanation for checkpoint 1"),
  ).not.toBeInTheDocument();
  view.rerender(<Visit visitKey="public:tour-b:1" />);
  expect(
    screen.queryByText("Explanation for checkpoint 1"),
  ).not.toBeInTheDocument();
  view.rerender(<Visit />);
  expect(
    screen.queryByText("Explanation for checkpoint 1"),
  ).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "Unlock anyway" }));
  view.unmount();
  render(<Visit />);
  expect(
    screen.queryByText("Explanation for checkpoint 1"),
  ).not.toBeInTheDocument();
});
it("still unlocks when browser storage is unavailable", async () => {
  const get = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  const set = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("blocked");
  });
  try {
    render(<Visit visitKey="blocked" />);
    await userEvent.click(
      screen.getByRole("button", { name: "Unlock anyway" }),
    );
    expect(screen.getByText("Explanation for checkpoint 1")).toBeVisible();
  } finally {
    get.mockRestore();
    set.mockRestore();
  }
});
it("offers an explicit start and an end-of-route return without claiming completion", async () => {
  const user = userEvent.setup();
  render(<Visit />);
  await user.click(screen.getByRole("button", { name: "Start experience" }));
  expect(screen.getByRole("heading", { name: "Checkpoint 1" })).toHaveFocus();
  await user.selectOptions(
    screen.getByRole("combobox"),
    "00000000-0000-4000-8000-000000000003",
  );
  expect(screen.getByText("End of the suggested route")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Back to overview" }));
  expect(
    screen.getByRole("heading", { name: "Demonstration tour" }),
  ).toHaveFocus();
});
