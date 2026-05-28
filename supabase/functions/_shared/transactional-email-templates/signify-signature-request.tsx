import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  recipientName?: string
  documentTitle?: string
  signingUrl?: string
}

const SignifySignatureRequestEmail = ({ recipientName, documentTitle, signingUrl }: Props) => (
  <Html lang="ka" dir="ltr">
    <Head />
    <Preview>ელექტრონული ხელმოწერის მოთხოვნა — Signify</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>📝 ელექტრონული ხელმოწერის მოთხოვნა</Heading>
        <Text style={p}>{recipientName ? `გამარჯობა, ${recipientName}!` : 'გამარჯობა!'}</Text>
        <Text style={p}>თქვენ მოგეთხოვათ დოკუმენტის ელექტრონული ხელმოწერა Signify-ს მეშვეობით.</Text>
        <Section style={card}>
          <Text style={row}><strong>დოკუმენტი:</strong> {documentTitle ?? '—'}</Text>
        </Section>
        {signingUrl ? (
          <Section style={{ textAlign: 'center', margin: '24px 0' }}>
            <Button href={signingUrl} style={btn}>✍️ დოკუმენტის ხელმოწერა</Button>
            <Text style={small}>ან გადადით ბმულზე: {signingUrl}</Text>
          </Section>
        ) : (
          <Text style={p}>გთხოვთ შეხვიდეთ TalentOS-ში და გადახვიდეთ <strong>დოკუმენტების</strong> განყოფილებაში.</Text>
        )}
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: SignifySignatureRequestEmail,
  subject: '📝 ელექტრონული ხელმოწერის მოთხოვნა — Signify',
  displayName: 'Signify Signature Request',
  previewData: { recipientName: 'გიორგი', documentTitle: 'ხელშეკრულება #123', signingUrl: 'https://example.com/sign' },
} satisfies TemplateEntry

const main: React.CSSProperties = { backgroundColor: '#ffffff', fontFamily: '-apple-system, sans-serif' }
const container: React.CSSProperties = { padding: '32px 24px', maxWidth: '640px', margin: '0 auto' }
const h1: React.CSSProperties = { fontSize: '22px', fontWeight: 700, color: '#4f46e5', margin: '0 0 16px' }
const p: React.CSSProperties = { fontSize: '14px', color: '#334155', lineHeight: 1.6, margin: '0 0 12px' }
const card: React.CSSProperties = { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '16px 20px', margin: '12px 0' }
const row: React.CSSProperties = { fontSize: '14px', color: '#334155', margin: 0 }
const btn: React.CSSProperties = { backgroundColor: '#4f46e5', color: '#ffffff', padding: '14px 28px', borderRadius: '8px', fontWeight: 700, textDecoration: 'none', display: 'inline-block' }
const small: React.CSSProperties = { fontSize: '12px', color: '#94a3b8', marginTop: '12px' }
