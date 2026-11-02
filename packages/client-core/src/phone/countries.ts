export interface CountryInfo {
  code: string; // ISO 3166-1 alpha-2
  name: string;
  dialCode: string; // e.g. "+380"
  flag: string; // emoji flag
  phoneLengths: number[]; // valid local digit counts (without country code)
  mask?: string; // display mask hint
}

/**
 * List of supported countries for phone registration.
 * Sorted by most likely users first, then alphabetically.
 */
export const COUNTRIES: CountryInfo[] = [
  {
    code: "UA",
    name: "Україна",
    dialCode: "+380",
    flag: "🇺🇦",
    phoneLengths: [9],
    mask: "XX XXX XX XX",
  },
  {
    code: "US",
    name: "United States",
    dialCode: "+1",
    flag: "🇺🇸",
    phoneLengths: [10],
    mask: "XXX XXX XXXX",
  },
  {
    code: "GB",
    name: "United Kingdom",
    dialCode: "+44",
    flag: "🇬🇧",
    phoneLengths: [10],
    mask: "XXXX XXXXXX",
  },
  {
    code: "PL",
    name: "Polska",
    dialCode: "+48",
    flag: "🇵🇱",
    phoneLengths: [9],
    mask: "XXX XXX XXX",
  },
  {
    code: "DE",
    name: "Deutschland",
    dialCode: "+49",
    flag: "🇩🇪",
    phoneLengths: [10, 11],
    mask: "XXX XXXXXXXX",
  },
  {
    code: "FR",
    name: "France",
    dialCode: "+33",
    flag: "🇫🇷",
    phoneLengths: [9],
    mask: "X XX XX XX XX",
  },
  {
    code: "IT",
    name: "Italia",
    dialCode: "+39",
    flag: "🇮🇹",
    phoneLengths: [9, 10],
    mask: "XXX XXX XXXX",
  },
  {
    code: "ES",
    name: "España",
    dialCode: "+34",
    flag: "🇪🇸",
    phoneLengths: [9],
    mask: "XXX XXX XXX",
  },
  {
    code: "CZ",
    name: "Česko",
    dialCode: "+420",
    flag: "🇨🇿",
    phoneLengths: [9],
    mask: "XXX XXX XXX",
  },
  {
    code: "SK",
    name: "Slovensko",
    dialCode: "+421",
    flag: "🇸🇰",
    phoneLengths: [9],
    mask: "XXX XXX XXX",
  },
  {
    code: "RO",
    name: "România",
    dialCode: "+40",
    flag: "🇷🇴",
    phoneLengths: [9],
    mask: "XXX XXX XXX",
  },
  {
    code: "TR",
    name: "Türkiye",
    dialCode: "+90",
    flag: "🇹🇷",
    phoneLengths: [10],
    mask: "XXX XXX XX XX",
  },
  {
    code: "PT",
    name: "Portugal",
    dialCode: "+351",
    flag: "🇵🇹",
    phoneLengths: [9],
    mask: "XXX XXX XXX",
  },
  {
    code: "NL",
    name: "Nederland",
    dialCode: "+31",
    flag: "🇳🇱",
    phoneLengths: [9],
    mask: "X XXXX XXXX",
  },
  {
    code: "BE",
    name: "België",
    dialCode: "+32",
    flag: "🇧🇪",
    phoneLengths: [8, 9],
    mask: "XXX XX XX XX",
  },
  {
    code: "AT",
    name: "Österreich",
    dialCode: "+43",
    flag: "🇦🇹",
    phoneLengths: [10, 11],
    mask: "XXX XXXXXXX",
  },
  {
    code: "SE",
    name: "Sverige",
    dialCode: "+46",
    flag: "🇸🇪",
    phoneLengths: [9],
    mask: "XX XXX XX XX",
  },
  {
    code: "NO",
    name: "Norge",
    dialCode: "+47",
    flag: "🇳🇴",
    phoneLengths: [8],
    mask: "XXXX XXXX",
  },
  {
    code: "DK",
    name: "Danmark",
    dialCode: "+45",
    flag: "🇩🇰",
    phoneLengths: [8],
    mask: "XXXX XXXX",
  },
  {
    code: "FI",
    name: "Suomi",
    dialCode: "+358",
    flag: "🇫🇮",
    phoneLengths: [9, 10],
    mask: "XX XXX XXXX",
  },
  {
    code: "LT",
    name: "Lietuva",
    dialCode: "+370",
    flag: "🇱🇹",
    phoneLengths: [8],
    mask: "XXXX XXXX",
  },
  {
    code: "LV",
    name: "Latvija",
    dialCode: "+371",
    flag: "🇱🇻",
    phoneLengths: [8],
    mask: "XXXX XXXX",
  },
  {
    code: "EE",
    name: "Eesti",
    dialCode: "+372",
    flag: "🇪🇪",
    phoneLengths: [7, 8],
    mask: "XXXX XXXX",
  },
  {
    code: "CA",
    name: "Canada",
    dialCode: "+1",
    flag: "🇨🇦",
    phoneLengths: [10],
    mask: "XXX XXX XXXX",
  },
  {
    code: "AU",
    name: "Australia",
    dialCode: "+61",
    flag: "🇦🇺",
    phoneLengths: [9],
    mask: "XXX XXX XXX",
  },
  {
    code: "JP",
    name: "日本",
    dialCode: "+81",
    flag: "🇯🇵",
    phoneLengths: [10, 11],
    mask: "XX XXXX XXXX",
  },
  {
    code: "KR",
    name: "대한민국",
    dialCode: "+82",
    flag: "🇰🇷",
    phoneLengths: [9, 10],
    mask: "XX XXXX XXXX",
  },
  {
    code: "IN",
    name: "India",
    dialCode: "+91",
    flag: "🇮🇳",
    phoneLengths: [10],
    mask: "XXXXX XXXXX",
  },
  {
    code: "BR",
    name: "Brasil",
    dialCode: "+55",
    flag: "🇧🇷",
    phoneLengths: [10, 11],
    mask: "XX XXXXX XXXX",
  },
  {
    code: "IL",
    name: "ישראל",
    dialCode: "+972",
    flag: "🇮🇱",
    phoneLengths: [9],
    mask: "XX XXX XXXX",
  },
  {
    code: "GE",
    name: "საქართველო",
    dialCode: "+995",
    flag: "🇬🇪",
    phoneLengths: [9],
    mask: "XXX XXX XXX",
  },
  {
    code: "MD",
    name: "Moldova",
    dialCode: "+373",
    flag: "🇲🇩",
    phoneLengths: [8],
    mask: "XXXX XXXX",
  },
];

export const DEFAULT_COUNTRY_CODE = "UA";

export function findCountryByCode(code: string): CountryInfo | undefined {
  return COUNTRIES.find((c) => c.code === code);
}

export function findCountryByDialCode(
  dialCode: string,
): CountryInfo | undefined {
  return COUNTRIES.find((c) => c.dialCode === dialCode);
}

export function getMaxPhoneLength(country: CountryInfo): number {
  return Math.max(...country.phoneLengths);
}

export function isValidLocalLength(
  country: CountryInfo,
  localDigits: string,
): boolean {
  return country.phoneLengths.includes(localDigits.length);
}
