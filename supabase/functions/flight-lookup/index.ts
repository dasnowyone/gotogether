// Looks up a flight by its number and departure date with AeroDataBox, for signed-in users only.
// Runs as a Supabase Edge Function so the AeroDataBox key stays on the server. Nothing looked up is stored here.
// Secret it needs: AERODATABOX_RAPIDAPI_KEY

// ── AERODATABOX (through RapidAPI) ──
const HOST = 'aerodatabox.p.rapidapi.com'
const MAX_DAYS = 365      // the furthest ahead any plan reaches
const FAR_DAYS = 175      // cheaper plans stop at about 180 days, so a failed lookup past this is most likely too early

type Movement = {
  airport?: { name?: string; shortName?: string | null; municipalityName?: string | null; iata?: string | null }
  scheduledTime?: { local?: string }
}
type AeroFlight = { departure?: Movement; arrival?: Movement; status?: string; isCargo?: boolean; airline?: { name?: string } }

// ── ANSWERS ──
// problem: 'none' (no such flight that day), 'far' (too far ahead), 'busy' (limit reached), 'down' or 'off' (no key yet)
const answer = (body: unknown, status = 200) => Response.json(body, { status })
const problem = (name: string) => answer({ problem: name })

// ── HELPERS ──
// The public key alone isn't enough: Supabase has to recognize the person behind the sign-in.
async function signedIn(req: Request) {
  const authorization = req.headers.get('authorization'), apikey = req.headers.get('apikey')
  if (!authorization || !apikey) return false
  const res = await fetch(`${Deno.env.get('SUPABASE_URL')}/auth/v1/user`, { headers: { authorization, apikey }, signal: AbortSignal.timeout(8000) })
  await res.body?.cancel()
  return res.ok
}

// "2027-06-12 18:05-06:00" or "2027-06-12T18:05" becomes the day and time at that airport.
function localTime(movement?: Movement) {
  const [, date = '', time = ''] = movement?.scheduledTime?.local?.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/) ?? []
  return { date, time }
}

// "Denver (DEN)"
function place(movement?: Movement) {
  const airport = movement?.airport
  const name = airport?.municipalityName || airport?.shortName || airport?.name || ''
  return airport?.iata ? `${name} (${airport.iata})`.trim() : name
}

// Only what the form fills in.
const summary = (flight: AeroFlight) => ({
  airline: flight.airline?.name ?? '', from: place(flight.departure), to: place(flight.arrival),
  departs: localTime(flight.departure), arrives: localTime(flight.arrival), canceled: flight.status === 'Canceled',
})

// ── LOOKUP ──
Deno.serve(async req => {
  try {
    if (req.method !== 'POST') return answer({ error: 'Use POST' }, 405)
    if (!await signedIn(req)) return answer({ error: 'Sign in first' }, 401)

    const input = await req.json().catch(() => null)
    const number = String(input?.number ?? '').toUpperCase().replace(/[\s-]/g, ''), date = String(input?.date ?? '')
    const days = Math.round((Date.parse(date) - Date.now()) / 86400000)
    if (!/^[A-Z0-9]{2,3}\d{1,4}[A-Z]?$/.test(number) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(days)) return answer({ error: 'Send a flight number and a date' }, 400)
    if (days > MAX_DAYS) return problem('far')

    const key = Deno.env.get('AERODATABOX_RAPIDAPI_KEY')
    if (!key) return problem('off')
    const res = await fetch(`https://${HOST}/flights/number/${number}/${date}?dateLocalRole=Departure`, {
      headers: { 'X-RapidAPI-Key': key, 'X-RapidAPI-Host': HOST, accept: 'application/json' }, signal: AbortSignal.timeout(8000),
    })
    if (res.status !== 200) {
      await res.body?.cancel()
      if (res.status === 204 || res.status === 400 || res.status === 404) return problem(days > FAR_DAYS ? 'far' : 'none')
      console.error('AeroDataBox answered', res.status)
      return problem(res.status === 429 ? 'busy' : 'down')
    }

    // The same leg can be listed twice, so each one is kept once.
    const found = (await res.json() as AeroFlight[]).filter(f => !f.isCargo).map(summary)
    const flights = found.filter((f, i) => i === found.findIndex(o => o.from === f.from && o.to === f.to && o.departs.time === f.departs.time))
    return flights.length ? answer({ flights }) : problem(days > FAR_DAYS ? 'far' : 'none')
  } catch (error) {
    console.error('Flight lookup error:', error instanceof Error ? error.name : 'unknown')
    return problem('down')
  }
})
