import { it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TourView } from "../../src/features/viewer/TourView";
import { fixture } from "../fixtures/tour";
it("opens checkpoint three directly and allows navigation backwards", async () => {
  const content = fixture();
  const onSelect = vi.fn();
  render(
    <TourView
      content={content}
      selectedCheckpointId={content.checkpoints[2].id}
      onSelect={onSelect}
    />,
  );
  expect(
    screen.queryByText("Explanation for checkpoint 3"),
  ).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Unlock anyway" }));
  expect(screen.getByText("Explanation for checkpoint 3")).toBeVisible();
  await userEvent.click(
    screen.getByRole("button", { name: "Previous checkpoint" }),
  );
  expect(onSelect).toHaveBeenCalledWith(content.checkpoints[1].id);
});
it("marks a single checkpoint as both start and finish", () => {
  const content = fixture();
  content.checkpoints = content.checkpoints.slice(0, 1);
  render(
    <TourView
      content={content}
      selectedCheckpointId={content.checkpoints[0].id}
      onSelect={() => {}}
    />,
  );
  expect(screen.getByRole("button", { name: /Start · Finish/ })).toBeVisible();
});
it("renders authored content as text rather than HTML", async () => {
  const content = fixture();
  content.checkpoints[0].explanation = "<img src=x onerror=alert(1)>";
  render(
    <TourView
      content={content}
      selectedCheckpointId={content.checkpoints[0].id}
      onSelect={() => {}}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: "Unlock anyway" }));
  expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeVisible();
  expect(document.querySelector("img")).toBeNull();
});
