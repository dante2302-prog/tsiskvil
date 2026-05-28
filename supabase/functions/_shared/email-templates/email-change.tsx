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
  Link,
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
  link,
  main,
  text,
} from './_styles.ts'

interface EmailChangeEmailProps {
  siteName: string
  oldEmail: string
  email: string
  newEmail: string
  confirmationUrl: string
}

export const EmailChangeEmail = ({
  siteName,
  oldEmail,
  newEmail,
  confirmationUrl,
}: EmailChangeEmailProps) => (
  <Html lang="ka" dir="ltr">
    <Head />
    <Preview>ელფოსტის შეცვლის დადასტურება — {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brandBar}>{siteName}</Text>
        <Heading style={h1}>დაადასტურეთ ელფოსტის შეცვლა</Heading>
        <Text style={text}>
          მოთხოვნა იქნა გაგზავნილი {siteName}-ზე ელფოსტის შესაცვლელად:{' '}
          <Link href={`mailto:${oldEmail}`} style={link}>
            {oldEmail}
          </Link>{' '}
          → {' '}
          <Link href={`mailto:${newEmail}`} style={link}>
            {newEmail}
          </Link>
          .
        </Text>
        <Text style={text}>
          ცვლილების დასადასტურებლად, დააჭირეთ ღილაკს:
        </Text>
        <Button style={button} href={confirmationUrl}>
          ცვლილების დადასტურება
        </Button>
        <Hr style={divider} />
        <Text style={footer}>
          თუ ცვლილება თქვენ არ მოგითხოვიათ — დაუყოვნებლივ დაიცავით ანგარიში.
          © {siteName}
        </Text>
      </Container>
    </Body>
  </Html>
)

export default EmailChangeEmail
