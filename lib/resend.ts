import { postAsUser } from '@/lib/api'

export const sendInviteEmail = async ({
  to,
  tripId,
}: {
  to: string
  tripId: string
}) => {
  const res = await postAsUser('/api/invite', { to, tripId })
  return res.ok
}
