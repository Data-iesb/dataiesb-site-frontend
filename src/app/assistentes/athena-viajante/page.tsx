import type { Metadata } from 'next'

import { AuryaChat } from '@/components/aurya-chat'
import { getAssistantById } from '@/config/assistants'
import { notFound } from 'next/navigation'

export const metadata: Metadata = {
  title: 'Athena Saúde do Viajante',
  description: 'Ambiente da Athena Saúde do Viajante para consultar orientações oficiais de saúde do viajante.',
}

export default function Page() {
  const assistant = getAssistantById('athena-viajante')
  if (!assistant) notFound()
  return <AuryaChat assistant={assistant} />
}
