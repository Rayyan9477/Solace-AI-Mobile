/** The backend's rules for a new password (`RegisterRequest`), said in words. */
export interface PasswordRule {
  readonly id: string;
  readonly label: string;
  readonly isMet: boolean;
}

export const MAX_PASSWORD_LENGTH = 128;

/** Whether a character has an upper- and a lowercase form, in any alphabet. */
const isUpper = (c: string): boolean => c !== c.toLowerCase();
const isLower = (c: string): boolean => c !== c.toUpperCase();

export function passwordRules(password: string): readonly PasswordRule[] {
  const characters = [...password];
  return [
    { id: "length", isMet: characters.length >= 8, label: "8 characters or more" },
    { id: "lower", isMet: characters.some(isLower), label: "A lowercase letter" },
    { id: "upper", isMet: characters.some(isUpper), label: "An uppercase letter" },
    { id: "digit", isMet: /[0-9]/.test(password), label: "A number" },
  ];
}

export const isStrongEnough = (password: string): boolean =>
  password.length <= MAX_PASSWORD_LENGTH &&
  passwordRules(password).every(({ isMet }) => isMet);
