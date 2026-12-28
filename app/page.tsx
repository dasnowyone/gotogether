import { redirect } from 'next/navigation'

// A real redirect, made on each visit, so an email confirmation link keeps its sign-in details.
export const dynamic = 'force-dynamic'

export default function Home() {
  redirect('/login')
}
