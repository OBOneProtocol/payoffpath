import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PlannerErrorBoundary } from "./PlannerErrorBoundary";

function Thrower(): never {
  throw new Error("engine failure");
}

describe("PlannerErrorBoundary", () => {
  beforeEach(() => {
    // React logs caught render errors; keep the test output readable.
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders children when nothing throws", () => {
    render(
      <PlannerErrorBoundary onDeleteAllData={() => {}}>
        <p>planner</p>
      </PlannerErrorBoundary>
    );
    expect(screen.getByText("planner")).toBeInTheDocument();
  });

  it("shows a recovery message and the delete option when a child throws", async () => {
    const user = userEvent.setup();
    const onDelete = vi.fn();
    render(
      <PlannerErrorBoundary onDeleteAllData={onDelete}>
        <Thrower />
      </PlannerErrorBoundary>
    );

    expect(screen.getByRole("heading", { name: /something went wrong/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /try again/i })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /delete all my data/i }));
    await user.click(screen.getByRole("button", { name: /yes, delete everything/i }));
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
