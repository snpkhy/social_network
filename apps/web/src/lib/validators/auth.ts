import { COUNTRIES, type CountryInfo } from '@/lib/phone/countries';

export const validatePhone = (phone: string): boolean => {
  const digits = phone.replace(/\D/g, '');

  if (digits.length < 7) return false;

  const sortedCountries = [...COUNTRIES].sort(
    (a, b) => b.dialCode.length - a.dialCode.length,
  );

  const withPlus = `+${digits}`;

  for (const country of sortedCountries) {
    if (withPlus.startsWith(country.dialCode)) {
      const localPart = digits.slice(country.dialCode.length - 1);
      return country.phoneLengths.includes(localPart.length);
    }
  }

  return digits.length >= 10 && digits.length <= 15;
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
