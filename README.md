# Mis cuentas

A personal finance app for one person. Banks in Colombia have no public API for individuals, so it reads the alerts they already send (emails and phone notifications), keeps everything in a private Google Sheet, and works out how much money is left. It never asks for bank credentials and has no server of its own.

The interface is in Spanish; the code is in English.

## How it works

```
Bank emails ───────► Gmail ──┐
                             ├─► Apps Script ─► Google Sheet
Bank notifications ► Shortcuts┘        ▲
                                       │ HTTPS + token
                                 Installed web app
```

- **`script/`**: Google Apps Script. Reads the emails, joins the different alerts about the same money, stores them, and answers the app.
- **`app/`**: installable web app (React, TypeScript, Vite). Works offline: changes are shown at once and sent when there is a connection.

The value of the dollar and the euro comes from a `GOOGLEFINANCE` formula in the same sheet, so the script never talks to any other service. It keeps one rate per day, and each purchase is converted with the rate of its day.

Tokens, names, keys and transactions live in the owner's Google account and phone. None of them belong in this repository, and every value in the tests is made up.

## Structure

| Folder | Responsibility | Knows about |
| --- | --- | --- |
| `app/src/domain` | Money rules: balances, cards, exchange rates, budgets, loans, calendar, suggestions. Pure functions. | Nothing else |
| `app/src/data` | Commands, sync engine, storage and script client. | `domain` |
| `app/src/ui` | Reusable components, formats and preferences. | `domain` for dates and money |
| `app/src/features` | One folder per screen. | All of the above |
| `script/src/parsing` | One parser per bank, plus notifications and sender verification. | — |
| `script/src/transactions` | Classifies alerts and joins the ones about the same money. | — |
| `script/src/sheet` | The only place that knows the tabs and columns, which are in Spanish. | — |
| `script/src/services` | Gmail, calendar reminders, sync, migration. | The three above |
| `script/src/api` | One handler per action that the app can ask for. | `sheet`, `transactions` |

`app/src/main.tsx` and `script/src/core/container.js` create the objects and connect them. The other classes receive what they need, so the tests replace Google and the network without mocks of modules.

To extend it:

- **Another bank**: add a parser in `script/src/parsing` and register it in `emailParser.js`.
- **Another action**: add a handler in `script/src/api`, a type in `app/src/data/commands.ts` and its preview in `applyCommand.ts`. The compiler points out what is missing in the app.
- **Another suggestion or calendar event**: add a source to the list in `suggestions.ts` or `calendar.ts`.

## Development

Needs Node 22 or later.

```sh
cd app
npm install
npm run dev            # "Ver con datos de ejemplo" needs no connection
npm run lint           # Biome: format, lint and complexity
npm run typecheck
npm test               # rules, sync engine, and app against the real script in memory
npm run test:script    # parsers, reconciliation, API and migration
npm run build
npm run test:e2e       # built app in Chrome, phone size. CHROME=/path if it is not found
```

When the app changes, Netlify runs the checks on every push to `main` and publishes it only if they pass (`netlify.toml`). Changes that only touch the script are not published, so run the checks before pushing. GitHub Actions also runs the browser test.

## Setup

1. Create a Google Sheet and open **Extensions > Apps Script**.
2. Run `npm run build:script`, and copy `script/dist/Code.gs` and `appsscript.json` to the project.
3. Run `install`, fill in the **Config** tab (`misNombres`, and `correoReenvio` if another mailbox forwards alerts) and run `loadHistory`.
4. Deploy it as a web app that runs as you, with access for anyone. Without the token it answers nothing.
5. Run `showConnection` and copy the address and the token to the app. Do not share them.

To upgrade a version 1 sheet, make a copy of it and run `migrate`.
