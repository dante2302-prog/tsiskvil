import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  companyName?: string
  contactPerson?: string
  email?: string
  phone?: string
  employeeCount?: string | number
  message?: string
}

const EnterpriseInquiryEmail = ({ companyName, contactPerson, email, phone, employeeCount, message }: Props) => (
  <Html lang="ka" dir="ltr">
    <Head />
    <Preview>ახალი Enterprise მოთხოვნა — {companyName ?? ''}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>🏢 ახალი Enterprise მოთხოვნა</Heading>
        <Section style={card}>
          <Text style={row}><strong>კომპანია:</strong> {companyName ?? '—'}</Text>
          <Text style={row}><strong>საკონტაქტო პირი:</strong> {contactPerson ?? '—'}</Text>
          <Text style={row}><strong>ელ. ფოსტა:</strong> {email ?? '—'}</Text>
          <Text style={row}><strong>ტელეფონი:</strong> {phone || 'არ არის მითითებული'}</Text>
          <Text style={row}><strong>თანამშრომლების რაოდენობა:</strong> {employeeCount ?? '—'}</Text>
        </Section>
        {message && (
          <Section style={card}>
            <Heading as="h2" style={h2}>დამატებითი ინფორმაცია</Heading>
            <Text style={notesBox}>{message}</Text>
          </Section>
        )}
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: EnterpriseInquiryEmail,
  subject: (d: Record<string, any>) => `🏢 ახალი Enterprise შეთავაზების მოთხოვნა — ${d.companyName ?? ''}`,
  displayName: 'Enterprise Inquiry',
  previewData: { companyName: 'Acme', contactPerson: 'გიორგი', email: 'g@acme.com', phone: '+995...', employeeCount: 50 },
} satisfies TemplateEntry

const main: React.CSSProperties = { backgroundColor: '#ffffff', fontFamily: '-apple-system, sans-serif' }
const container: React.CSSProperties = { padding: '32px 24px', maxWidth: '640px', margin: '0 auto' }
const h1: React.CSSProperties = { fontSize: '22px', fontWeight: 700, color: '#4f46e5', margin: '0 0 16px' }
const h2: React.CSSProperties = { fontSize: '14px', fontWeight: 600, color: '#0f172a', margin: '0 0 8px', textTransform: 'uppercase' }
const card: React.CSSProperties = { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 20px', margin: '0 0 12px' }
const row: React.CSSProperties = { fontSize: '14px', color: '#334155', margin: '4px 0' }
const notesBox: React.CSSProperties = { fontSize: '14px', color: '#475569', whiteSpace: 'pre-wrap', margin: 0 }
