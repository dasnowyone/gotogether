export const sendInviteEmail = async ({
  to,
  inviterName,
  tripName,
  destination,
  joinUrl,
}: {
  to: string
  inviterName: string
  tripName: string
  destination: string
  joinUrl: string
}) => {
  const res = await fetch('/api/invite', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to, inviterName, tripName, destination, joinUrl }),
  })
  return res.ok
}
