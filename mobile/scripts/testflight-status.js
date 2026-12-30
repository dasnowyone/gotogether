// Asks Apple where the TestFlight builds stand. Only reads. The log is public, so it never prints names or emails.
const crypto = require('crypto')
const clean = name => (process.env[name] || '').replace(/\s/g, '')
const APP = require('../app.json').expo.ios.bundleIdentifier

// ── APPLE ──
const text = clean('ASC_KEY_P8').replace(/(BEGIN|END)PRIVATEKEY/g, '').replace(/[^A-Za-z0-9+/=]/g, '')
const key = crypto.createPrivateKey({ key: Buffer.from(text, 'base64'), format: 'der', type: 'pkcs8' })
function makeToken() {
  const part = value => Buffer.from(JSON.stringify(value)).toString('base64url')
  const now = Math.floor(Date.now() / 1000)
  const body = `${part({ alg: 'ES256', kid: clean('ASC_KEY_ID'), typ: 'JWT' })}.${part({ iss: clean('ASC_ISSUER_ID'), iat: now, exp: now + 300, aud: 'appstoreconnect-v1' })}`
  return `${body}.${crypto.sign('sha256', Buffer.from(body), { key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
}
async function ask(path) {
  const response = await fetch(`https://api.appstoreconnect.apple.com/v1/${path}`, { headers: { Authorization: `Bearer ${makeToken()}` } })
  const body = await response.json().catch(() => ({}))
  if (response.status !== 200) console.log(`${path.split('?')[0].replace(/\/[^/]+\//, '/…/')}: Apple answered ${response.status} ${body.errors?.[0]?.code ?? ''}`)
  return { data: body.data ?? [], included: body.included ?? [] }
}

// ── REPORT ──
async function main() {
  const app = (await ask(`apps?filter[bundleId]=${APP}`)).data[0]
  if (!app) return console.log('No app record found.')

  const uploads = await ask(`apps/${app.id}/buildUploads?limit=10`)
  console.log(`Uploads: ${uploads.data.length}`)
  for (const { attributes: a } of uploads.data) console.log(`  build ${a.cfBundleVersion}, ${a.uploadedDate ?? a.createdDate}: ${JSON.stringify(a.state)}`)

  const builds = await ask(`builds?filter[app]=${app.id}&limit=10&include=buildBetaDetail`)
  console.log(`Builds: ${builds.data.length}`)
  for (const build of builds.data) {
    const a = build.attributes
    const detail = builds.included.find(item => item.id === build.relationships?.buildBetaDetail?.data?.id)?.attributes
    console.log(`  build ${a.version}, ${a.uploadedDate}: ${a.processingState}, expired ${a.expired}, non-exempt encryption ${a.usesNonExemptEncryption}, internal ${detail?.internalBuildState}, external ${detail?.externalBuildState}`)
  }

  const groups = await ask(`betaGroups?filter[app]=${app.id}&limit=20`)
  console.log(`Tester groups: ${groups.data.length}`)
  for (const [i, group] of groups.data.entries()) {
    const testers = await ask(`betaGroups/${group.id}/betaTesters?limit=50`)
    const inside = await ask(`betaGroups/${group.id}/builds?limit=50`)
    const a = group.attributes
    console.log(`  group ${i + 1}: internal ${a.isInternalGroup}, gets every build ${a.hasAccessToAllBuilds}, builds ${inside.data.length}, testers ${testers.data.length} (${testers.data.map(t => t.attributes.state).join(', ')})`)
  }
}
main().catch(error => { console.log(`::error::The check could not finish: ${error.cause?.code ?? error.message}`); process.exit(1) })
