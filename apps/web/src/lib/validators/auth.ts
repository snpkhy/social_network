export const validatePhone = (phone: string): boolean => {
  const regex = /^[\d\s+()-]{10,}$/;
  return regex.test(phone);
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
