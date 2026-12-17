# PayoffPath

A debt payoff planner that runs entirely in the browser: no accounts, no server, no bank connections.

![PayoffPath showing the sample debts and the avalanche and snowball strategy picker](docs/screenshot.png)

PayoffPath does the planning part of paying down debt and nothing else. It models payoff strategies, audits subscriptions and drafts negotiation scripts. It never asks for credentials, never moves money and never contacts anyone.

## What it does

- **Avalanche vs. snowball.** Compare paying the highest APR first against the smallest balance first: month-by-month balances, estimated payoff dates and total interest for each.
- **Subscription audit.** List recurring charges you might cancel and see how much extra each month could go to principal.
- **Plan assistant.** Rule-based explanations of the next target, the avalanche and snowball tradeoff, payment-risk signals and the effect of redirected subscription money. It runs in the browser and calls no AI service.
- **Negotiation scripts.** Plain-text drafts for asking a card issuer for a lower APR. You make the call yourself.
- **Balance transfer check.** Whether a transfer fee is covered by the interest saved, before you apply.
- **Plain disclaimer.** The footer says what the app is and isn't: not financial, legal or tax advice, everything runs in the browser, and no warranty.
- **Export and import.** Save your debts, subscriptions and extra payment to a JSON file and load it back later. The file never leaves your device.
- **Delete my data.** One control clears everything the app saved, after a confirmation.
- **Sample data.** The planner opens on invented sample debts and subscriptions. "Load sample data" brings them back at any time; it is shown, never saved, and leaves your own numbers alone.

## Status

Working web app. The payoff engine, the UI and the checks above are built, and CI runs lint, typecheck, tests, build and `npm audit` on every push and pull request to `main`. A hosted demo is built from `main` by `.github/workflows/pages.yml`: https://oboneprotocol.github.io/payoffpath/ (available once GitHub Pages is enabled for the repo).

## How projections work

Each month applies APR / 12 to each balance and uses the minimum and extra payments you enter. Avalanche orders by starting APR and snowball by starting balance, and the order stays fixed for the whole projection. APRs and minimums are assumed constant, so issuer billing cycles, fees and rate changes can give different results.

Projections stop at 1,200 months (100 years). If debt remains at that point, the summary says payoff wasn't reached.

## Data handling

Everything you enter stays in this browser's `localStorage`. Nothing is sent to a server, and there is no analytics or third-party script. Two checks hold that in place: `src/NoNetwork.test.tsx` drives a full session (sample data, every tool, saving your own numbers, deleting them) with `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` and `EventSource` stubbed and fails if any of them is called, and `npm run check:dist` fails if the build output contains a remote URL, a tracker, `sendBeacon`, `XMLHttpRequest`, `WebSocket` or `EventSource`, or if the page's Content-Security-Policy doesn't set `connect-src 'none'` (which blocks `fetch` in the browser). On a shared browser profile, use the delete control or clear the site's data when you're done. [SECURITY.md](./SECURITY.md) has the full policy and how to report a vulnerability.

This is not financial, legal or tax advice. Projections are estimates from the numbers you enter, and a negotiation script is a template; the outcome depends on your issuer.

## Run it

Node 22 or newer (CI uses 22; `.nvmrc` is included for nvm users).

```bash
npm install
npm run dev        # dev server
npm run test       # unit and component tests (Vitest + Testing Library)
npm run typecheck
npm run lint       # oxlint
npm run build      # production build into dist/
npm run check:dist # scan dist/ for remote URLs, trackers and network APIs
```

The test files that render the whole app (`App`, `InputCaps`, `DeleteData`) set a 30-second per-test timeout, so they also pass on a slow or busy machine.

## Layout

```text
src/
  engine/      Payoff math: amortization, avalanche and snowball ordering, monthly
               allocation, balance-transfer breakeven, plan assistant rules. No UI imports.
  components/  Debt form, strategy picker, payoff chart, subscription audit, plan
               assistant, negotiation scripts, balance-transfer calculator,
               disclaimer, delete-data control, error boundary
  data/        Demo debts only
  hooks/       localStorage-backed state
  utils/       Formatting, input limits
```

React, TypeScript and Vite, with Recharts loaded lazily for the chart.

## Accessibility

The target is WCAG 2.1 AA: keyboard navigation with visible focus, labelled form fields and landmarks, `aria-live` updates for recalculated results, and a text summary alongside the chart. An automated axe check (`vitest-axe`) runs in the test suite on the main screens; it can't judge color contrast or screen-reader behavior, so those haven't been verified automatically.

## Roadmap

A local-only helper that reads statement files (PDF or CSV) on your machine to fill in balances and APRs, with every suggestion held as a draft until you approve it in the app. It isn't started in this repo yet, and it would keep the same rules: no credentials, no network calls, no actions on your behalf.

## License

MIT. See [LICENSE](LICENSE).

Built by Jesse Obymako. More of my work: [oboneprotocol.github.io](https://oboneprotocol.github.io/).
