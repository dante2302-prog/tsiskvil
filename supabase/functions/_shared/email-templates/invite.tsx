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

interface InviteEmailProps {
  siteName: string
  siteUrl: string
  confirmationUrl: string
}

export const InviteEmail = ({
  siteName,
  siteUrl,
  confirmationUrl,
}: InviteEmailProps) => (
  <Html lang="ka" dir="ltr">
    <Head />
    <Preview>თქვენ მიწვეული ხართ — {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brandBar}>{siteName}</Text>
        <Heading style={h1}>თქვენ მიწვეული ხართ</Heading>
        <Text style={text}>
          მიგიწვევთ შემოგვიერთდეთ პლატფორმაზე{' '}
          <Link href={siteUrl} style={link}>
            <strong>{siteName}</strong>
          </Link>
          . დააჭირეთ ღილაკს მოწვევის მისაღებად და ანგარიშის შესაქმნელად.
        </Text>
        <Button style={button} href={confirmationUrl}>
          მოწვევის მიღება
        </Button>
        <Hr style={divider} />
        <Text style={footer}>
          თუ ეს მოწვევა შეცდომით მოგივიდათ, შეგიძლიათ უგულებელყოთ წერილი.
          © {siteName}
        </Text>
      </Container>
    </Body>
  </Html>
)

export default InviteEmail
