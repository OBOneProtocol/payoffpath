# Security Policy

## Data handling

PayoffPath is a client-side-only application. There is no backend server,
no database, and no analytics or telemetry of any kind.

- Debts, subscriptions, and planner settings you enter are saved
  automatically to this browser's `localStorage`, on your own device only.
  The "Delete all my data" button at the bottom of the page removes every
  PayoffPath key from that storage.
- The hosted demo shares the `github.io` origin (and so `localStorage`) with
  other sites under the same account. Every PayoffPath key is prefixed
  `payoffpath:`, and "Delete all my data" only touches keys with that prefix.
- Nothing you type is transmitted to any server, third party, or the
  project maintainers. Clearing your browser storage permanently deletes
  your data — there is no copy anywhere else.
- The app does not request, accept, or store banking credentials, email
  credentials, OAuth tokens, or any live financial account access. It
  cannot connect to your bank or email, by design.
- The negotiation script generator, balance-transfer calculator, and
  subscription audit are all offline "what-if" and drafting tools. None of
  them contact any real institution, initiate any real transaction, or act
  on your behalf in any way.
- The private plan assistant is a deterministic local rules engine, not a
  connection to an external AI provider. It does not transmit prompts or
  financial entries and requires no provider key.

## Supported versions

This is a young, actively developed project. Security fixes are applied
to the `main` branch; there are no long-term-support branches at this
time.

## Reporting a vulnerability

If you find a security issue (for example, a way for entered data to leak
outside the browser, an XSS vector, or a dependency vulnerability):

1. Please open a private report via GitHub's "Report a vulnerability"
   feature on this repository's Security tab, rather than a public issue,
   if the issue could be actively exploited.
2. Include the steps to reproduce, the affected version/commit, and the
   potential impact.
3. We aim to acknowledge reports within a reasonable timeframe and will
   credit reporters in the fix's release notes unless you prefer to stay
   anonymous.

Non-sensitive bugs (UI issues, incorrect calculations, accessibility
gaps) are welcome as regular public issues.

## Scope boundary for contributors

Any proposed change that would introduce live financial credential
handling, server-side storage of user financial data, or autonomous
contact with a third party (banks, card issuers, email providers, etc.)
is out of scope for this project and will not be merged without a
separate, explicit security and compliance review.
