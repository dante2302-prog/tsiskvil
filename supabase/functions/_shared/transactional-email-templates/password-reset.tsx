import * as React from 'npm:react@18.3.1'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

interface Props {
  fullName?: string
  email?: string
  password?: string
  loginUrl?: string
  buttonText?: string
}

const PasswordResetEmail = ({ fullName, email, password, loginUrl, buttonText }: Props) => (
  <Html lang="ka" dir="ltr">
    <Head />
    <Preview>{password ? 'თქვენი პაროლი განახლდა' : 'პაროლის აღდგენა'} — TalentOS</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>{password ? 'პაროლი განახლდა' : 'პაროლის აღდგენა'}</Heading>
        <Text style={p}>გამარჯობა{fullName ? `, ${fullName}` : ''}!</Text>
        <Text style={p}>
          {password
            ? 'თქვენი TalentOS-ის ანგარიშის პაროლი წარმატებით განახლდა ადმინისტრატორის მიერ.'
            : 'მივიღეთ მოთხოვნა თქვენი TalentOS-ის ანგარიშის პაროლის აღდგენაზე. ახალი პაროლის დასაყენებლად დააჭირეთ ქვემოთ მოცემულ ღილაკს — ბმული ერთჯერადია და მოქმედებს შეზღუდული დროით.'}
        </Text>

        <Section style={credBox}>
          {email && (
            <Text style={credRow}>
              <span style={credLabel}>მომხმარებელი:</span>{' '}
              <span style={credValue}>{email}</span>
            </Text>
          )}
          {password && (
            <Text style={credRow}>
              <span style={credLabel}>ახალი პაროლი:</span>{' '}
              <span style={credPassword}>{password}</span>
            </Text>
          )}
        </Section>

        {loginUrl && (
          <Section style={{ textAlign: 'center', margin: '20px 0' }}>
            <Button href={loginUrl} style={button}>{buttonText ?? 'სისტემაში შესვლა'}</Button>
          </Section>
        )}

        {password && (
          <Section style={warn}>
            <Text style={warnText}>
              ⚠️ უსაფრთხოების მიზნით, შესვლისთანავე აუცილებლად შეცვალეთ პაროლი თქვენთვის სასურველი მნიშვნელობით.
            </Text>
          </Section>
        )}

        <Text style={small}>
          თუ თქვენ არ მოგითხოვიათ პაროლის განახლება, დაუყოვნებლივ დაუკავშირდით HR-ს.
        </Text>
        <Text style={footer}>TalentOS</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: PasswordResetEmail,
  subject: 'თქვენი პაროლი განახლდა — TalentOS',
  displayName: 'Password Reset',
  previewData: {
    fullName: 'გიორგი',
    email: 'user@example.com',
    password: 'Temp1234!',
    loginUrl: 'https://talentos.space/auth',
  },
} satisfies TemplateEntry

const main: React.CSSProperties = { backgroundColor: '#ffffff', fontFamily: '-apple-system, sans-serif' }
const container: React.CSSProperties = { padding: '32px 24px', maxWidth: '640px', margin: '0 auto' }
const h1: React.CSSProperties = { fontSize: '22px', fontWeight: 700, color: '#4f46e5', margin: '0 0 16px' }
const p: React.CSSProperties = { fontSize: '14px', color: '#334155', lineHeight: 1.6, margin: '0 0 12px' }
const credBox: React.CSSProperties = { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px 20px', margin: '16px 0' }
const credRow: React.CSSProperties = { fontSize: '14px', color: '#334155', margin: '6px 0', lineHeight: 1.6 }
const credLabel: React.CSSProperties = { color: '#64748b', fontWeight: 500 }
const credValue: React.CSSProperties = { color: '#0f172a', fontWeight: 600 }
const credPassword: React.CSSProperties = { color: '#4f46e5', fontWeight: 700, fontFamily: 'monospace', fontSize: '15px', letterSpacing: '0.5px' }
const button: React.CSSProperties = { background: '#4f46e5', color: '#ffffff', padding: '12px 24px', borderRadius: '8px', textDecoration: 'none', fontWeight: 600, fontSize: '14px', display: 'inline-block' }
const warn: React.CSSProperties = { background: '#fef3c7', borderLeft: '4px solid #f59e0b', borderRadius: '8px', padding: '12px 16px', margin: '12px 0' }
const warnText: React.CSSProperties = { fontSize: '13px', color: '#92400e', margin: 0, lineHeight: 1.5 }
const small: React.CSSProperties = { fontSize: '12px', color: '#94a3b8', margin: '12px 0' }
const footer: React.CSSProperties = { fontSize: '12px', color: '#94a3b8', textAlign: 'center', marginTop: '24px' }
