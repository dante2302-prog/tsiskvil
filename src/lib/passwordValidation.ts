import { z } from 'zod';

/**
 * Strong password validation schema
 * Requirements:
 * - Minimum 10 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 * - At least one special character
 */
export const strongPasswordSchema = z
  .string()
  .min(10, { message: 'პაროლი უნდა შეიცავდეს მინიმუმ 10 სიმბოლოს' })
  .regex(/[A-Z]/, { message: 'პაროლი უნდა შეიცავდეს მინიმუმ ერთ დიდ ასოს (A-Z)' })
  .regex(/[a-z]/, { message: 'პაროლი უნდა შეიცავდეს მინიმუმ ერთ პატარა ასოს (a-z)' })
  .regex(/[0-9]/, { message: 'პაროლი უნდა შეიცავდეს მინიმუმ ერთ ციფრს (0-9)' })
  .regex(/[^A-Za-z0-9]/, { message: 'პაროლი უნდა შეიცავდეს მინიმუმ ერთ სპეციალურ სიმბოლოს (!@#$%^&*...)' });

/**
 * Password strength checker
 */
export function getPasswordStrength(password: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;

  if (password.length >= 10) score += 1;
  if (password.length >= 16) score += 1;
  if (/[A-Z]/.test(password)) score += 1;
  if (/[a-z]/.test(password)) score += 1;
  if (/[0-9]/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 2) {
    return { score, label: 'სუსტი', color: 'text-destructive' };
  } else if (score <= 4) {
    return { score, label: 'საშუალო', color: 'text-yellow-500' };
  } else {
    return { score, label: 'ძლიერი', color: 'text-green-500' };
  }
}

/**
 * Generate a secure random password
 */
export function generateSecurePassword(length: number = 14): string {
  const uppercase = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lowercase = 'abcdefghijklmnopqrstuvwxyz';
  const numbers = '0123456789';
  const special = '!@#$%^&*';
  const allChars = uppercase + lowercase + numbers + special;

  // Ensure at least one of each required type
  let password = '';
  password += uppercase[Math.floor(Math.random() * uppercase.length)];
  password += lowercase[Math.floor(Math.random() * lowercase.length)];
  password += numbers[Math.floor(Math.random() * numbers.length)];
  password += special[Math.floor(Math.random() * special.length)];

  // Fill the rest with random characters
  for (let i = password.length; i < length; i++) {
    password += allChars[Math.floor(Math.random() * allChars.length)];
  }

  // Shuffle the password
  return password
    .split('')
    .sort(() => Math.random() - 0.5)
    .join('');
}

/**
 * Check common weak passwords
 */
const COMMON_WEAK_PASSWORDS = [
  'password', 'password1', '123456', '12345678', 'qwerty', 'abc123',
  'letmein', 'welcome', 'admin', 'login', 'pass1234', 'test1234'
];

export function isCommonPassword(password: string): boolean {
  return COMMON_WEAK_PASSWORDS.includes(password.toLowerCase());
}

/**
 * Shared password requirements used by every password-setting screen.
 * Special characters: any non-letter/non-digit symbol.
 */
export const PASSWORD_MIN_LENGTH = 10;

export const PASSWORD_REQUIREMENTS: { id: string; label: string; test: (p: string) => boolean }[] = [
  { id: 'length', label: `მინიმუმ ${PASSWORD_MIN_LENGTH} სიმბოლო`, test: (p) => p.length >= PASSWORD_MIN_LENGTH },
  { id: 'upper', label: 'დიდი ასო (A-Z)', test: (p) => /[A-Z]/.test(p) },
  { id: 'lower', label: 'პატარა ასო (a-z)', test: (p) => /[a-z]/.test(p) },
  { id: 'digit', label: 'ციფრი (0-9)', test: (p) => /[0-9]/.test(p) },
  { id: 'special', label: 'სპეციალური სიმბოლო (!@#$...)', test: (p) => /[^A-Za-z0-9]/.test(p) },
];

/** Returns the first unmet requirement message, or null when all are met. */
export function firstUnmetRequirement(password: string): string | null {
  const miss = PASSWORD_REQUIREMENTS.find((r) => !r.test(password));
  return miss ? `პაროლს აკლია: ${miss.label}` : null;
}

/** Maps a backend auth error from updateUser to a precise Georgian message. */
export function getPasswordUpdateErrorMessage(error: unknown): string {
  const e = (error ?? {}) as { name?: string; code?: string; status?: number; message?: string; reasons?: string[] };
  const code = e.code ?? '';
  const msg = (e.message ?? '').toLowerCase();
  const reasons = Array.isArray(e.reasons) ? e.reasons : [];

  if (code === 'weak_password' || reasons.length > 0) {
    if (reasons.includes('pwned')) {
      return 'ეს პაროლი ნაპოვნია ცნობილ მონაცემთა გაჟონვებში. უსაფრთხოებისთვის აირჩიეთ სხვა, უნიკალური პაროლი.';
    }
    if (reasons.includes('length')) return `პაროლი ძალიან მოკლეა - საჭიროა მინიმუმ ${PASSWORD_MIN_LENGTH} სიმბოლო.`;
    if (reasons.includes('characters')) return 'პაროლს უნდა ჰქონდეს დიდი და პატარა ასო, ციფრი და სპეციალური სიმბოლო.';
    return 'პაროლი არ აკმაყოფილებს უსაფრთხოების მოთხოვნებს.';
  }
  if (code === 'same_password' || msg.includes('different from the old') || msg.includes('same')) {
    return 'ახალი პაროლი უნდა განსხვავდებოდეს მიმდინარე პაროლისგან.';
  }
  if (msg.includes('current password')) {
    return 'სისტემა ითხოვს მიმდინარე პაროლს. გამოდით, შედით თავიდან ან გამოიყენეთ პაროლის აღდგენის ბმული.';
  }
  if (code === 'reauthentication_needed' || code === 'reauthentication_not_valid' || msg.includes('current password')) {
    return 'უსაფრთხოების მიზნით საჭიროა ხელახლა შესვლა. გამოდით და შედით თავიდან.';
  }
  if (['session_expired', 'session_not_found', 'bad_jwt', 'refresh_token_not_found'].includes(code)
      || e.name === 'AuthSessionMissingError' || e.status === 401) {
    return 'სესია ვადაგასულია. გთხოვთ, შეხვიდეთ თავიდან ან მოითხოვოთ ახალი აღდგენის ბმული.';
  }
  if (code.startsWith('over_') || e.status === 429) {
    return 'ძალიან ბევრი მცდელობა. დაიცადეთ რამდენიმე წუთი და სცადეთ თავიდან.';
  }
  return 'პაროლის შეცვლა ვერ მოხერხდა. სცადეთ თავიდან.';
}
