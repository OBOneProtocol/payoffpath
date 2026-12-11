import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

const FULL_APP_TIMEOUT = 30_000;

describe("Import backup", { timeout: FULL_APP_TIMEOUT }, () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.localStorage.setItem(
      "payoffpath:debts",
      JSON.stringify([{ id: "a", name: "Saved Card", balance: 900, apr: 18, minPayment: 40 }])
    );
  });

  afterEach(() => vi.restoreAllMocks());

  it("downloads the saved data as JSON", async () => {
    const blobs: Blob[] = [];
    URL.createObjectURL = (b: Blob | MediaSource) => (blobs.push(b as Blob), "blob:test");
    URL.revokeObjectURL = () => {};
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    render(<App />);
    await userEvent.setup().click(screen.getByRole("button", { name: /export backup/i }));
    const saved = JSON.parse(await blobs[0].text());
    expect(saved.version).toBe(1);
    expect(saved.debts[0].name).toBe("Saved Card");
  });

  function pick(content: string, name = "backup.json") {
    const input = screen.getByLabelText(/import backup/i);
    return userEvent.setup().upload(input, new File([content], name, { type: "application/json" }));
  }

  it("replaces saved data from a valid file", async () => {
    render(<App />);
    await pick(
      JSON.stringify({
        version: 1,
        debts: [{ id: "n", name: "Imported Loan", balance: 500, apr: 5, minPayment: 25 }],
        subscriptions: [],
        manualExtra: 20,
      })
    );
    await waitFor(() => expect(screen.getByText(/backup loaded/i)).toBeInTheDocument());
    expect(JSON.parse(window.localStorage.getItem("payoffpath:debts") ?? "[]")[0].name).toBe("Imported Loan");
    expect(window.localStorage.getItem("payoffpath:manualExtra")).toBe("20");
  });

  it("shows a plain error and keeps current data for a bad file", async () => {
    render(<App />);
    await pick('{"version":1,"debts":[],"subscriptions":[],"manualExtra":0,"__proto__":{"x":1}}');
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/current data was not changed/i));
    expect(JSON.parse(window.localStorage.getItem("payoffpath:debts") ?? "[]")[0].name).toBe("Saved Card");
  });

  it("rejects an oversized file by size", async () => {
    render(<App />);
    await pick("x".repeat(300 * 1024));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(/too large/i));
    expect(JSON.parse(window.localStorage.getItem("payoffpath:debts") ?? "[]")[0].name).toBe("Saved Card");
  });
});
