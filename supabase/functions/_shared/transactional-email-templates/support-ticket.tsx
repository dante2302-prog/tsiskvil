import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  ticketTitle?: string
  category?: string
  priority?: string
  description?: string
  createdBy?: string
}

const SupportTicketEmail = ({ ticketTitle, category, priority, description, createdBy }: Props) => (
  <Html lang="ka" dir="ltr">
    <Head />
    <Preview>ახალი საპორტ ტიკეტი: {ticketTitle ?? ''}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>ახალი საპორტ ტიკეტი</Heading>
        <Section style={card}>
          <Text style={row}><strong>სათაური:</strong> {ticketTitle ?? '—'}</Text>
          <Text style={row}><strong>კატეგორია:</strong> {category ?? '—'}</Text>
          <Text style={row}><strong>პრიორიტეტი:</strong> {priority ?? '—'}</Text>
          <Text style={row}><strong>შემქმნელი:</strong> {createdBy ?? '—'}</Text>
        </Section>
        <Section style={card}>
          <Heading as="h2" style={h2}>აღწერა</Heading>
          <Text style={notesBox}>{description ?? '—'}</Text>
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: SupportTicketEmail,
  subject: (d: Record<string, any>) => `[საპორტ ტიკეტი] ${d.ticketTitle ?? ''}`,
  displayName: 'Support Ticket',
  previewData: { ticketTitle: 'ტესტი', category: 'ზოგადი', priority: 'საშუალო', description: 'აღწერის ტექსტი', createdBy: 'user@example.com' },
} satisfies TemplateEntry

const main: React.CSSProperties = { backgroundColor: '#ffffff', fontFamily: '-apple-system, sans-serif' }
const container: React.CSSProperties = { padding: '32px 24px', maxWidth: '640px', margin: '0 auto' }
const h1: React.CSSProperties = { fontSize: '22px', fontWeight: 700, color: '#4f46e5', margin: '0 0 16px' }
const h2: React.CSSProperties = { fontSize: '14px', fontWeight: 600, color: '#0f172a', margin: '0 0 8px', textTransform: 'uppercase' }
const card: React.CSSProperties = { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 20px', margin: '0 0 12px' }
const row: React.CSSProperties = { fontSize: '14px', color: '#334155', margin: '4px 0' }
const notesBox: React.CSSProperties = { fontSize: '14px', color: '#475569', whiteSpace: 'pre-wrap', margin: 0 }
