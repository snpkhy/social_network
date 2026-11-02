import { describe, expect, it } from "vitest";

import {
  DEFAULT_COUNTRY_CODE,
  findCountryByCode,
  findCountryByDialCode,
  getMaxPhoneLength,
  isValidLocalLength,
} from "../phone/countries";
import { validatePasswordStrength, validatePhone } from "./auth";

describe("countries", () => {
  it("finds countries by code and dial code", () => {
    expect(findCountryByCode(DEFAULT_COUNTRY_CODE)?.dialCode).toBe("+380");
    expect(findCountryByCode("ZZ")).toBeUndefined();
    // +1 is shared by the US and Canada; the first one in the list wins.
    expect(findCountryByDialCode("+1")?.code).toBe("US");
  });

  it("checks local number lengths", () => {
    const germany = findCountryByCode("DE")!;
    expect(getMaxPhoneLength(germany)).toBe(11);
    expect(isValidLocalLength(germany, "1234567890")).toBe(true);
    expect(isValidLocalLength(germany, "123456789")).toBe(false);
  });
});

describe("validatePhone", () => {
  it("checks the local length of a known country code", () => {
    expect(validatePhone("+380 67 123 45 67")).toBe(true);
    expect(validatePhone("+380 67 123 45 6")).toBe(false);
    expect(validatePhone("+1 (202) 555-0123")).toBe(true);
  });

  it("recognizes three-digit dial codes", () => {
    expect(validatePhone("+420 123 456 789")).toBe(true);
    expect(validatePhone("+420 123 456 7890")).toBe(false);
  });

  it("accepts 10–15 digits for unknown codes and rejects short input", () => {
    expect(validatePhone("+999 123 456 789")).toBe(true);
    expect(validatePhone("+999 12345")).toBe(false);
    expect(validatePhone("123456")).toBe(false);
  });
});

describe("validatePasswordStrength", () => {
  it("reports each rule and the overall result", () => {
    expect(validatePasswordStrength("Passw0rd").isValid).toBe(true);
    expect(validatePasswordStrength("password1")).toMatchObject({
      length: true,
      uppercase: false,
      lowercase: true,
      number: true,
      isValid: false,
    });
    expect(validatePasswordStrength("Ab1").isValid).toBe(false);
  });
});
