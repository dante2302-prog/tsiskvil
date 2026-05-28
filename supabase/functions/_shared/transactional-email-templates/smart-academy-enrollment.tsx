import * as React from 'npm:react@18.3.1'
import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Section,
  Text,
} from 'npm:@react-email/components@0.0.22'
import type { TemplateEntry } from './registry.ts'

const SITE_NAME = 'TalentOS'
const BRAND_COLOR = '#4f46e5'

interface SmartAcademyEnrollmentProps {
  fullName?: string
  email?: string
  phone?: string
  personalId?: string
  courseTitle?: string
  courseId?: string | number
  courseFormat?: string
  courseDuration?: string | number
  unitPrice?: string
  quantity?: number | string
  totalPrice?: string
  paymentType?: string
  cardType?: string
  isGift?: boolean
  giftRecipientName?: string
  promoCode?: string
  wantsConsultation?: boolean
  notes?: string
  courseLink?: string
}

const SmartAcademyEnrollmentEmail = ({
  fullName,
  email,
  phone,
  personalId,
  courseTitle,
  courseId,
  courseFormat,
  courseDuration,
  unitPrice,
  quantity,
  totalPrice,
  paymentType,
  cardType,
  isGift,
  giftRecipientName,
  promoCode,
  wantsConsultation,
  notes,
  courseLink,
}: SmartAcademyEnrollmentProps) => (
  <Html lang="ka" dir="ltr">
    <Head />
    <Preview>ახალი რეგისტრაცია Smart Academy-ის კურსზე</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>ახალი რეგისტრაცია</Heading>
        <Text style={subtitle}>Smart Academy-ის კურსზე</Text>

        <Section style={card}>
          <Heading as="h2" style={h2}>კურსის ინფორმაცია</Heading>
          <Text style={row}><strong>კურსი:</strong> {courseTitle ?? '—'}</Text>
          {courseId && <Text style={row}><strong>კურსის ID:</strong> {String(courseId)}</Text>}
          {courseFormat && <Text style={row}><strong>ფორმატი:</strong> {courseFormat}</Text>}
          {courseDuration && <Text style={row}><strong>ხანგრძლივობა:</strong> {String(courseDuration)} სთ</Text>}
          {unitPrice && <Text style={row}><strong>ფასი (ერთეული):</strong> {unitPrice}</Text>}
          {quantity && <Text style={row}><strong>რაოდენობა:</strong> {String(quantity)}</Text>}
          {totalPrice && <Text style={rowHighlight}><strong>ჯამური თანხა:</strong> {totalPrice} ₾</Text>}
        </Section>

        <Section style={card}>
          <Heading as="h2" style={h2}>მონაწილის მონაცემები</Heading>
          <Text style={row}><strong>სახელი/გვარი:</strong> {fullName ?? '—'}</Text>
          <Text style={row}><strong>ელფოსტა:</strong> {email ?? '—'}</Text>
          <Text style={row}><strong>ტელეფონი:</strong> {phone ?? '—'}</Text>
          <Text style={row}><strong>პირადი ნომერი:</strong> {personalId ?? '—'}</Text>
        </Section>

        <Section style={card}>
          <Heading as="h2" style={h2}>გადახდა და დამატებითი</Heading>
          {paymentType && <Text style={row}><strong>გადახდის ტიპი:</strong> {paymentType}</Text>}
          {cardType && <Text style={row}><strong>ბარათის ტიპი:</strong> {cardType}</Text>}
          {isGift && (
            <>
              <Text style={row}><strong>საჩუქარი:</strong> დიახ</Text>
              {giftRecipientName && <Text style={row}><strong>მიმღები:</strong> {giftRecipientName}</Text>}
            </>
          )}
          {promoCode && <Text style={row}><strong>პრომო კოდი:</strong> {promoCode}</Text>}
          {wantsConsultation && <Text style={row}><strong>კონსულტაცია:</strong> მსურს</Text>}
          {notes && (
            <>
              <Hr style={hr} />
              <Text style={row}><strong>შენიშვნა:</strong></Text>
              <Text style={notesBox}>{notes}</Text>
            </>
          )}
          {courseLink && (
            <>
              <Hr style={hr} />
              <Text style={row}><strong>კურსის ლინკი:</strong> {courseLink}</Text>
            </>
          )}
        </Section>

        <Text style={footer}>
          ეს შეტყობინება გამოგზავნილია {SITE_NAME}-ის სისტემიდან.
        </Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: SmartAcademyEnrollmentEmail,
  subject: (data: Record<string, any>) =>
    `ახალი რეგისტრაცია: ${data.courseTitle ?? 'Smart Academy კურსი'}${
      data.fullName ? ` (${data.fullName})` : ''
    }`,
  displayName: 'Smart Academy Enrollment',
  previewData: {
    fullName: 'გიორგი ბერიძე',
    email: 'giorgi@example.com',
    phone: '+995 555 123 456',
    personalId: '01001012345',
    courseTitle: 'JavaScript საფუძვლები',
    courseId: 42,
    courseFormat: 'ონლაინ',
    courseDuration: 24,
    unitPrice: '450 ₾',
    quantity: 1,
    totalPrice: '450',
    paymentType: 'ბარათი',
    wantsConsultation: true,
    courseLink: 'https://smartacademy.ge/course/42',
  },
} satisfies TemplateEntry

const main: React.CSSProperties = {
  backgroundColor: '#ffffff',
  fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
}
const container: React.CSSProperties = { padding: '32px 24px', maxWidth: '640px', margin: '0 auto' }
const h1: React.CSSProperties = { fontSize: '24px', fontWeight: 700, color: BRAND_COLOR, margin: '0 0 4px' }
const h2: React.CSSProperties = { fontSize: '15px', fontWeight: 600, color: '#0f172a', margin: '0 0 12px', textTransform: 'uppercase', letterSpacing: '0.04em' }
const subtitle: React.CSSProperties = { fontSize: '14px', color: '#64748b', margin: '0 0 24px' }
const card: React.CSSProperties = { background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '20px', margin: '0 0 16px' }
const row: React.CSSProperties = { fontSize: '14px', color: '#334155', margin: '4px 0', lineHeight: 1.5 }
const rowHighlight: React.CSSProperties = { ...row, fontSize: '16px', color: BRAND_COLOR, fontWeight: 600, marginTop: '10px' }
const hr: React.CSSProperties = { borderColor: '#e2e8f0', margin: '12px 0' }
const notesBox: React.CSSProperties = { fontSize: '13px', color: '#475569', background: '#ffffff', padding: '10px 12px', borderRadius: '8px', border: '1px solid #e2e8f0', whiteSpace: 'pre-wrap' }
const footer: React.CSSProperties = { fontSize: '12px', color: '#94a3b8', textAlign: 'center', marginTop: '24px' }
