# GoTogether phone app

One app for iPhone and Android, built with Expo (React Native). It uses the same Supabase database as the web version.

- `app/` holds the screens. The file names are the routes.
- `components/` holds the forms and shared controls. `components/ui.tsx` has the buttons, fields and sheets.
- `lib/` holds data loading and the money and date logic. `money`, `dates`, `currency`, `recap` and `payLinks` came from the web version's `lib/`, so a fix in one belongs in both.
- Files ending in `.web.tsx` or `.web.ts` are only for testing in a browser.

To run it, copy `.env.example` to `.env.local`, fill it in, then run `npm install` and `npm start`.

## iPhone builds

`.github/workflows/iphone.yml` builds the app on a GitHub Mac whenever `build-notes.txt` changes, so change that file to make a new build.
It checks the secrets below, opens the app on a simulated iPhone and saves a picture, then signs the app and sends it to TestFlight.

GitHub secrets (Settings > Secrets and variables > Actions):

| Secret | What it is |
| --- | --- |
| `APPLE_TEAM_ID` | The 10-character Team ID from developer.apple.com > Membership details |
| `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` | The App Store Connect API key: its ID, the Issuer ID above the keys list, and the whole text of the `.p8` file |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | The project URL and its public anon key. Never the service_role key |

## Flight lookup

`supabase/functions/flight-lookup/index.ts` is a Supabase Edge Function that finds a flight by its number and departure date with [AeroDataBox](https://aerodatabox.com), through RapidAPI.
It needs one Supabase secret, `AERODATABOX_RAPIDAPI_KEY`. Until the function and its secret are in place, the flight form works by hand as usual.
Lookups aren't stored, as AeroDataBox's terms limit that. Only what someone saves in their own trip is kept.
