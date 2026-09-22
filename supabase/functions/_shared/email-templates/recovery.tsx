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

interface RecoveryEmailProps {
  siteName: string
  confirmationUrl: string
}

export const RecoveryEmail = ({
  siteName,
  confirmationUrl,
}: RecoveryEmailProps) => (
  <Html lang="ka" dir="ltr">
    <Head />
    <Preview>პაროლის აღდგენა — {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brandBar}>{siteName}</Text>
        <Heading style={h1}>პაროლის აღდგენა</Heading>
        <Text style={text}>
          ჩვენ მივიღეთ მოთხოვნა {siteName}-ზე თქვენი პაროლის აღდგენაზე.
          ახალი პაროლის დასაყენებლად, გთხოვთ, დააჭიროთ ღილაკს.
        </Text>
        <Button style={button} href={confirmationUrl}>
          პაროლის შეცვლა
        </Button>
        <Hr style={divider} />
        <Text style={footer}>
          თუ ეს მოთხოვნა თქვენ არ გამოგიგზავნიათ, უგულებელყავით წერილი —
          თქვენი პაროლი არ შეიცვლება. © {siteName}
        </Text>
      </Container>
    </Body>
  </Html>
)

export default RecoveryEmail
