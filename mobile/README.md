# GoTogether phone app

One app for iPhone and Android, built with Expo (React Native). It uses the same Supabase database as the web version.

- `app/` holds the screens. The file names are the routes.
- `components/` holds the forms and shared controls. `components/ui.tsx` has the buttons, fields and sheets.
- `lib/` holds data loading and the money and date logic. `money`, `dates`, `currency`, `recap` and `payLinks` came from the web version's `lib/`, so a fix in one belongs in both.
- Files ending in `.web.tsx` or `.web.ts` are only for testing in a browser.

To run it, copy `.env.example` to `.env.local`, fill it in, then run `npm install` and `npm start`.

`eas.json` holds the settings for store builds, which Expo makes. The two Supabase values are saved on the Expo account, not in this repository.
