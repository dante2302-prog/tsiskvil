/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'

import {
  Body,
  Button,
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
  button,
  container,
  divider,
  footer,
  h1,
  main,
  text,
} from './_styles.ts'

interface MagicLinkEmailProps {
  siteName: string
  confirmationUrl: string
}

export const MagicLinkEmail = ({
  siteName,
  confirmationUrl,
}: MagicLinkEmailProps) => (
  <Html lang="ka" dir="ltr">
    <Head />
    <Preview>{siteName}-ზე შესვლის ბმული</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brandBar}>{siteName}</Text>
        <Heading style={h1}>შესვლის ბმული</Heading>
        <Text style={text}>
          {siteName}-ზე შესასვლელად დააჭირეთ ქვემოთ მოცემულ ღილაკს.
          ბმული მოქმედია მხოლოდ მოკლე დროით.
        </Text>
        <Button style={button} href={confirmationUrl}>
          სისტემაში შესვლა
        </Button>
        <Hr style={divider} />
        <Text style={footer}>
          თუ ბმული თქვენ არ მოგითხოვიათ, უგულებელყავით ეს წერილი. © {siteName}
        </Text>
      </Container>
    </Body>
  </Html>
)

export default MagicLinkEmail
