/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import {
  Body,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Preview,
  Text,
} from 'npm:@react-email/components@0.0.22'

import {
  brandBar,
  codeStyle,
  container,
  divider,
  footer,
  h1,
  main,
  text,
} from './_styles.ts'

interface ReauthenticationEmailProps {
  token: string
  siteName?: string
}

export const ReauthenticationEmail = ({
  token,
  siteName = 'talentos',
}: ReauthenticationEmailProps) => (
  <Html lang="ka" dir="ltr">
    <Head />
    <Preview>ვერიფიკაციის კოდი</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brandBar}>{siteName}</Text>
        <Heading style={h1}>ვერიფიკაციის კოდი</Heading>
        <Text style={text}>
          იდენტიფიკაციის დასადასტურებლად გამოიყენეთ ქვემოთ მოცემული კოდი:
        </Text>
        <Text style={codeStyle}>{token}</Text>
        <Hr style={divider} />
        <Text style={footer}>
          კოდი მოქმედია მოკლე დროით. თუ ეს მოთხოვნა თქვენ არ გაგიგზავნიათ —
          უგულებელყავით წერილი. © {siteName}
        </Text>
      </Container>
    </Body>
  </Html>
)

export default ReauthenticationEmail
