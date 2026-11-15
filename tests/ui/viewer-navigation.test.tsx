import { useState } from "react";
import { it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TourView } from "../../src/features/viewer/TourView";
import { fixture } from "../fixtures/tour";

function ControlledTour() {
  const content = fixture();
  const [selected, setSelected] = useState(content.checkpoints[0].id);
  return (
    <TourView
      content={content}
      selectedCheckpointId={selected}
      onSelect={setSelected}
    />
  );
}

it("opens the final checkpoint directly from the compact selector and moves backwards", async () => {
  const user = userEvent.setup();
  render(<ControlledTour />);
  const selector = screen.getByRole("combobox", {
    name: "Choose a checkpoint",
  });
  expect(selector).toBeEnabled();
  await user.selectOptions(selector, "00000000-0000-4000-8000-000000000003");
  await user.click(screen.getByRole("button", { name: "Unlock anyway" }));
  expect(
    within(screen.getByRole("article")).getByText(
      "Explanation for checkpoint 3",
    ),
  ).toBeVisible();
  expect(
    screen.getByRole("navigation", { name: "Suggested order" }),
  ).toHaveTextContent("3 of 3");
  await user.click(screen.getByRole("button", { name: "Previous checkpoint" }));
  await user.click(screen.getByRole("button", { name: "Unlock anyway" }));
  expect(
    within(screen.getByRole("article")).getByText(
      "Explanation for checkpoint 2",
    ),
  ).toBeVisible();
  expect(selector).toHaveValue("00000000-0000-4000-8000-000000000002");
});

it("keeps the compact selector synchronized with selection from the checkpoint list", async () => {
  const user = userEvent.setup();
  render(<ControlledTour />);
  await user.click(
    screen.getByRole("button", { name: /Checkpoint 3\s*Finish/ }),
  );
  await user.click(screen.getByRole("button", { name: "Unlock anyway" }));
  expect(
    within(screen.getByRole("article")).getByText(
      "Explanation for checkpoint 3",
    ),
  ).toBeVisible();
  expect(
    screen.getByRole("combobox", { name: "Choose a checkpoint" }),
  ).toHaveValue("00000000-0000-4000-8000-000000000003");
});
