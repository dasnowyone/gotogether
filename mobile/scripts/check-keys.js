// Checks the six GitHub secrets before the long iPhone build starts. Says what is wrong, never what a value is.
const crypto = require('crypto')
const clean = name => (process.env[name] || '').replace(/\s/g, '')
const problems = []
const problem = text => { problems.push(text); console.log(`::error::${text}`) }

const APP = require('../app.json').expo.ios.bundleIdentifier
// Keeps only the key itself: iPhones can turn the dashes around BEGIN and END into long ones.
const keyText = () => clean('ASC_KEY_P8').replace(/(BEGIN|END)PRIVATEKEY/g, '').replace(/[^A-Za-z0-9+/=]/g, '')
const NAMES = ['APPLE_TEAM_ID', 'ASC_KEY_ID', 'ASC_ISSUER_ID', 'ASC_KEY_P8', 'SUPABASE_URL', 'SUPABASE_ANON_KEY']

// ── APPLE ──
function makeToken(key) {
  const part = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const body = `${part({ alg: 'ES256', kid: clean('ASC_KEY_ID'), typ: 'JWT' })}.${part({ iss: clean('ASC_ISSUER_ID'), iat: now, exp: now + 300, aud: 'appstoreconnect-v1' })}`
  return `${body}.${crypto.sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
}

async function checkApple() {
  if (!/^[A-Z0-9]{10}$/.test(clean('APPLE_TEAM_ID'))) problem('APPLE_TEAM_ID should be 10 capital letters and numbers.')
  if (!/^[A-Z0-9]{10}$/.test(clean('ASC_KEY_ID'))) problem('ASC_KEY_ID should be 10 capital letters and numbers.')
  if (!/^[0-9a-f-]{36}$/i.test(clean('ASC_ISSUER_ID'))) problem('ASC_ISSUER_ID should be 36 characters, like 12345678-1234-1234-1234-123456789012.')
  let key
  try {
    const body = keyText()
    key = crypto.createPrivateKey({ key: Buffer.from(body, 'base64'), format: 'der', type: 'pkcs8' })
  } catch {
    const text = process.env.ASC_KEY_P8, size = keyText().length
    describeKey(Buffer.from(keyText(), 'base64'))
    const guess = size === 10 ? 'It looks like a Key ID' : size === 36 ? 'It looks like an Issuer ID' : /AuthKey/i.test(text) ? 'It looks like a file name'
      : !/BEGIN/.test(text) ? 'The BEGIN line is missing' : !/END/.test(text) ? 'The END line is missing' : 'The text between the BEGIN and END lines is damaged or cut short'
    problem(`ASC_KEY_P8 is not a key. ${guess} (${size} characters of key, should be about 200). Paste the whole text of the AuthKey .p8 file.`)
  }
  if (key && key.asymmetricKeyType !== 'ec') problem('ASC_KEY_P8 is a different kind of key. It should be an App Store Connect API key.')
  if (problems.length) return

  const ask = async path => {
    const response = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, { headers: { Authorization: `Bearer ${makeToken(key)}` } })
    return { status: response.status, data: (await response.json().catch(() => ({}))).data ?? [] }
  }
  const apps = await ask(`apps?filter[bundleId]=${APP}`)
  if (apps.status === 401) return problem('Apple refused the key. ASC_KEY_P8, ASC_KEY_ID and ASC_ISSUER_ID must belong together: the Key ID is the 10 characters in the file name AuthKey_XXXXXXXXXX.p8. It must be a Team Key from App Store Connect that has not been revoked.')
  if (apps.status !== 200) return problem(`Apple answered with ${apps.status} when asked about the app.`)
  if (!apps.data.length) problem(`The key works, but it can't see an App Store Connect record for ${APP}.`)
  const ids = await ask(`bundleIds?filter[identifier]=${APP}`)
  const found = ids.data.find(id => id.attributes.identifier === APP)
  if (found?.attributes.seedId && found.attributes.seedId !== clean('APPLE_TEAM_ID')) console.log('::warning::APPLE_TEAM_ID is different from the team on the app ID.')
  const admin = await ask('users?limit=1')
  if (admin.status === 403) console.log('::warning::The key does not have Admin access, which Apple may need for signing.')
  if (!problems.length) console.log('Apple accepts the key and the app record is there.')
}

// Compares an unreadable key with the parts every Apple key has in common, to show where the copy went wrong.
function describeKey(der) {
  const start = Buffer.from('308193020100301306072a8648ce3d020106082a8648ce3d030107047930770201010420', 'hex')
  const middle = Buffer.from('a00a06082a8648ce3d030107a144034200', 'hex')
  const wrong = (part, at) => [...part].flatMap((byte, i) => der[at + i] === byte ? [] : [at + i])
  let half = 'unknown'
  try {
    const ecdh = crypto.createECDH('prime256v1')
    ecdh.setPrivateKey(der.subarray(36, 68))
    half = `${wrong(ecdh.getPublicKey(), 85).length} of 65 bytes differ`
  } catch {}
  const list = found => found.length > 5 ? `${found.length} places` : found.join(', ') || 'none'
  console.log(`Key check: ${der.length} bytes (150 expected). Wrong in the fixed start: ${list(wrong(start, 0))}. Wrong in the fixed middle: ${list(wrong(middle, 68))}. Two halves compared: ${half}.`)
}

// ── SUPABASE ──
async function checkSupabase() {
  const pasted = clean('SUPABASE_URL'), key = clean('SUPABASE_ANON_KEY')
  const url = pasted.match(/^https:\/\/[a-z0-9]+\.supabase\.co(?=\/|$)/)?.[0]
  if (!url) {
    const guess = /supabase\.com/.test(pasted) ? 'It looks like the address of the Supabase website page' : /^(eyJ|sb_)/.test(pasted) ? 'It looks like a key'
      : /^postgres/.test(pasted) ? 'It looks like a database connection string' : /^[a-z]{20}$/.test(pasted) ? 'It looks like the project ID alone'
      : /\.supabase\.co/.test(pasted) ? 'The https:// at the start is missing or something is in front of it' : 'It is something else'
    return problem(`SUPABASE_URL should look like https://something.supabase.co. ${guess}.`)
  }
  // The app is public, so only the public key may go in it.
  let role = key.startsWith('sb_publishable_') ? 'anon' : ''
  try { role ||= JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role } catch {}
  if (role !== 'anon') return problem('SUPABASE_ANON_KEY is not the public anon key. Never use the service_role key here.')
  const { status } = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
  if (status !== 200) return problem(`Supabase answered with ${status}. Check that SUPABASE_URL and SUPABASE_ANON_KEY are from the same project.`)
  console.log('Supabase accepts the address and public key.')
}

async function main() {
  const missing = NAMES.filter(name => !clean(name))
  if (missing.length) problem(`Missing secrets: ${missing.join(', ')}`)
  else { await checkApple(); await checkSupabase() }
  process.exit(problems.length ? 1 : 0)
}
main().catch(error => { console.log(`::error::The check could not finish: ${error.cause?.code ?? error.message}`); process.exit(1) })
