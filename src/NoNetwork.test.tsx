import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

// The README and the in-app disclaimer say nothing you enter leaves the
// browser. This test backs that up: every browser API that can send data
// over the network is replaced with a spy, then the whole app is driven the
// way a visitor would use it, and none of the spies may be called.

const FULL_APP_TIMEOUT = 30_000;

type NetworkSpies = Record<string, Mock<(...args: unknown[]) => unknown>>;

function stubNetwork(): NetworkSpies {
  const spies: NetworkSpies = {
    fetch: vi.fn(() => Promise.reject(new Error("network blocked in test"))),
    xhrOpen: vi.fn(),
    xhrSend: vi.fn(),
    sendBeacon: vi.fn(() => false),
    WebSocket: vi.fn(),
    EventSource: vi.fn(),
  };

  vi.stubGlobal("fetch", spies.fetch);

  class BlockedXMLHttpRequest {
    open(...args: unknown[]) {
      spies.xhrOpen(...args);
    }
    send(...args: unknown[]) {
      spies.xhrSend(...args);
    }
    setRequestHeader() {}
    abort() {}
    addEventListener() {}
    removeEventListener() {}
  }
  vi.stubGlobal("XMLHttpRequest", BlockedXMLHttpRequest);

  vi.stubGlobal(
    "WebSocket",
    class {
      constructor(...args: unknown[]) {
        spies.WebSocket(...args);
      }
    }
  );
  vi.stubGlobal(
    "EventSource",
    class {
      constructor(...args: unknown[]) {
        spies.EventSource(...args);
      }
    }
  );

  Object.defineProperty(window.navigator, "sendBeacon", {
    configurable: true,
    writable: true,
    value: spies.sendBeacon,
  });

  return spies;
}

describe("no network access", { timeout: FULL_APP_TIMEOUT }, () => {
  let spies: NetworkSpies;

  beforeEach(() => {
    window.localStorage.clear();
    spies = stubNetwork();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(window.navigator, "sendBeacon");
  });

  it("makes no network calls through a full session, sample data to delete", async () => {
    const user = userEvent.setup();
    render(<App />);

    // Sample data, the plan assistant and the lazily loaded chart.
    expect(screen.getByText(/viewing sample data/i)).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: /balance over time/i }, { timeout: 10_000 })).toBeInTheDocument();

    // Strategy, extra payment and savings.
    await user.click(screen.getByRole("radio", { name: /snowball/i }));
    fireEvent.change(screen.getByLabelText(/extra payment per month/i), { target: { value: "75" } });
    fireEvent.change(screen.getByLabelText(/requested monthly savings allocation/i), {
      target: { value: "10" },
    });

    // Subscription audit on the sample data.
    await user.click(screen.getByRole("checkbox", { name: /old gym membership/i }));

    // Negotiation script, including the copy button.
    fireEvent.change(screen.getByLabelText(/which debt/i), { target: { value: "demo-card-c" } });
    expect(
      (screen.getByLabelText(/generated negotiation script/i) as HTMLTextAreaElement).value
    ).toContain("Main Credit Card");
    await user.click(screen.getByRole("button", { name: /copy script/i }));

    // Balance transfer calculator.
    fireEvent.change(screen.getByLabelText(/amount to transfer/i), { target: { value: "2500" } });
    fireEvent.change(screen.getByLabelText(/transfer fee/i), { target: { value: "3" } });

    // Own numbers: start fresh, add a debt and a subscription, which saves them.
    await user.click(screen.getByRole("button", { name: /start with my own numbers/i }));
    await user.type(screen.getByLabelText(/debt name/i), "Test Card");
    await user.type(screen.getByLabelText("Balance ($)"), "1500");
    await user.type(screen.getByLabelText("APR (%)"), "18");
    await user.type(screen.getByLabelText(/minimum payment/i), "50");
    await user.click(screen.getByRole("button", { name: /^add debt$/i }));
    await user.type(screen.getByLabelText(/subscription name/i), "Test Service");
    await user.type(screen.getByLabelText(/monthly cost/i), "9");
    await user.click(screen.getByRole("button", { name: /^add$/i }));
    const debtList = screen.getByRole("list", { name: /your added debts/i });
    expect(within(debtList).getByText("Test Card")).toBeInTheDocument();
    expect(window.localStorage.getItem("payoffpath:debts")).toContain("Test Card");

    // Sample data over saved numbers, then back.
    await user.click(screen.getByRole("button", { name: /load sample data/i }));
    await user.click(screen.getByRole("button", { name: /back to my numbers/i }));

    // Delete everything.
    await user.click(screen.getByRole("button", { name: /delete all my data/i }));
    await user.click(screen.getByRole("button", { name: /yes, delete everything/i }));
    expect(screen.getByText(/all payoffpath data was deleted/i)).toBeInTheDocument();

    for (const [name, spy] of Object.entries(spies)) {
      expect(spy, `${name} was called`).not.toHaveBeenCalled();
    }
  });
});
