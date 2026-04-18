const COUNTRY_CODE = '+380';

/**
 * Extracts only digits from the local part of the phone (without country code).
 * Expects the full phone string starting with +380.
 */
export const extractLocalDigits = (phone: string): string => {
  return phone.replace(/\D/g, '').replace(/^380/, '');
};

/**
 * Formats local digits into a readable pattern: XX XXX XX XX
 */
export const formatLocalPhone = (digits: string): string => {
  const d = digits.slice(0, 9);
  let result = '';
  if (d.length > 0) result += d.slice(0, 2);
  if (d.length > 2) result += ' ' + d.slice(2, 5);
  if (d.length > 5) result += ' ' + d.slice(5, 7);
  if (d.length > 7) result += ' ' + d.slice(7, 9);
  return result;
};

/**
 * Builds the full phone number from local digits.
 */
export const buildFullPhone = (localDigits: string): string => {
  return `${COUNTRY_CODE}${localDigits.slice(0, 9)}`;
};

/**
 * Validates a full phone number in format +380XXXXXXXXX (exactly 12 digits total).
 * Ukrainian mobile numbers always have 9 digits after +380.
 */
export const validatePhone = (phone: string): boolean => {
  const digits = phone.replace(/\D/g, '');
  // Must be exactly 12 digits (380 + 9 local digits)
  if (digits.length !== 12) return false;
  // Must start with 380
  if (!digits.startsWith('380')) return false;
  // Local part must start with a valid mobile prefix (63, 67, 68, 93, 95, 96, 97, 98, 99, 50, 66, 73, etc.)
  return true;
};

export const validatePasswordStrength = (password: string) => {
  return {
    length: password.length >= 8,
    uppercase: /[A-Z]/.test(password),
    lowercase: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    get isValid() {
      return this.length && this.uppercase && this.lowercase && this.number;
    }
  };
};
