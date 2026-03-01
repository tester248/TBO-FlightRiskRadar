import type { Metadata } from 'next'
import { getAuthenticatedUser } from '@/lib/auth'
import { redirect } from 'next/navigation'
import { DashboardChat } from '@/components/chat/DashboardChat'

export const metadata: Metadata = { title: 'Dashboard' }

export default async function DashboardHome() {
  const user = await getAuthenticatedUser()
  if (!user) redirect('/login')

  return (
    <div className="flex flex-col gap-10">
      {/* Primary AI Search Interface Front and Center */}
      <DashboardChat />
    </div>
  )
}
