import * as React from 'npm:react@18.3.1'
import { Body, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  fullName?: string
  email?: string
  loginUrl?: string
}

const EmployeeWelcomeEmail = ({ fullName, email, loginUrl }: Props) => (
  <Html lang="ka" dir="ltr">
    <Head />
    <Preview>კეთილი იყოს თქვენი მობრძანება TalentOS-ში</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>კეთილი იყოს თქვენი მობრძანება{fullName ? `, ${fullName}` : ''}!</Heading>
        <Text style={p}>თქვენ წარმატებით დარეგისტრირდით TalentOS HR სისტემაში.</Text>
        <Section style={card}>
          <Text style={row}><strong>მომხმარებელი:</strong> {email ?? '—'}</Text>
        </Section>
        <Section style={warn}>
          <Text style={warnText}>
            🔐 უსაფრთხოების მიზნით, თქვენი დროებითი პაროლი გამოგიგზავნეთ SMS-ით.
            გთხოვთ, შესვლისთანავე შეცვალოთ იგი.
          </Text>
        </Section>
        {loginUrl && (
          <Text style={p}>
            შესვლის ბმული: <a href={loginUrl} style={{ color: '#4f46e5' }}>{loginUrl}</a>
          </Text>
        )}
        <Text style={footer}>TalentOS HR System</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: EmployeeWelcomeEmail,
  subject: 'კეთილი იყოს თქვენი მობრძანება TalentOS-ში',
  displayName: 'Employee Welcome',
  previewData: { fullName: 'გიორგი', email: 'g@example.com', loginUrl: 'https://talentos.space' },
} satisfies TemplateEntry

const main: React.CSSProperties = { backgroundColor: '#ffffff', fontFamily: '-apple-system, sans-serif' }
const container: React.CSSProperties = { padding: '32px 24px', maxWidth: '640px', margin: '0 auto' }
const h1: React.CSSProperties = { fontSize: '22px', fontWeight: 700, color: '#4f46e5', margin: '0 0 16px' }
const p: React.CSSProperties = { fontSize: '14px', color: '#334155', lineHeight: 1.6, margin: '0 0 12px' }
const card: React.CSSProperties = { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 20px', margin: '12px 0' }
const row: React.CSSProperties = { fontSize: '14px', color: '#334155', margin: 0 }
const warn: React.CSSProperties = { background: '#fef3c7', borderLeft: '4px solid #f59e0b', borderRadius: '8px', padding: '12px 16px', margin: '12px 0' }
const warnText: React.CSSProperties = { fontSize: '13px', color: '#92400e', margin: 0, lineHeight: 1.5 }
const footer: React.CSSProperties = { fontSize: '12px', color: '#94a3b8', textAlign: 'center', marginTop: '24px' }
