import type { Metadata } from 'next'

import { AuryaChat } from '@/components/aurya-chat'
import { getAssistantById } from '@/config/assistants'
import { notFound } from 'next/navigation'

export const metadata: Metadata = {
  title: 'Athena Copa do Mundo Feminina, cuidados com a saúde',
  description: 'Ambiente da Athena Copa do Mundo Feminina, cuidados com a saúde, para consultar orientações oficiais de saúde do viajante. Responds in all languages.',
}

export default function Page() {
  const assistant = getAssistantById('athena-viajante')
  if (!assistant) notFound()
  return <AuryaChat assistant={assistant} />
}
