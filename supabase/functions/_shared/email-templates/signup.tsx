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

interface SignupEmailProps {
  siteName: string
  siteUrl: string
  recipient: string
  confirmationUrl: string
}

export const SignupEmail = ({
  siteName,
  recipient,
  confirmationUrl,
}: SignupEmailProps) => (
  <Html lang="ka" dir="ltr">
    <Head />
    <Preview>დაადასტურეთ თქვენი ელფოსტა — {siteName}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brandBar}>{siteName}</Text>
        <Heading style={h1}>დაადასტურეთ თქვენი ელფოსტა</Heading>
        <Text style={text}>
          გამარჯობა, მადლობა {siteName}-ზე რეგისტრაციისთვის. იმისათვის რომ
          გააქტიუროთ ანგარიში <strong>{recipient}</strong>, გთხოვთ, დაადასტუროთ
          ელფოსტა ქვემოთ მოცემული ღილაკით.
        </Text>
        <Button style={button} href={confirmationUrl}>
          ელფოსტის დადასტურება
        </Button>
        <Hr style={divider} />
        <Text style={footer}>
          თუ რეგისტრაცია არ განგიხორციელებიათ, შეგიძლიათ უგულებელყოთ ეს წერილი.
          © {siteName}
        </Text>
      </Container>
    </Body>
  </Html>
)

export default SignupEmail
