const callingCodes = {
  Pakistan: "+92",
  Afghanistan: "+93",
  Australia: "+61",
  Bahrain: "+973",
  Bangladesh: "+880",
  Canada: "+1",
  China: "+86",
  Egypt: "+20",
  France: "+33",
  Germany: "+49",
  India: "+91",
  Indonesia: "+62",
  Italy: "+39",
  Japan: "+81",
  Kuwait: "+965",
  Malaysia: "+60",
  Nepal: "+977",
  Netherlands: "+31",
  Oman: "+968",
  Qatar: "+974",
  "Saudi Arabia": "+966",
  Singapore: "+65",
  "South Africa": "+27",
  "Sri Lanka": "+94",
  Turkey: "+90",
  "United Arab Emirates": "+971",
  "United Kingdom": "+44",
  "United States": "+1",
};

export function callingCode(country) {
  return Object.hasOwn(callingCodes, country) ? callingCodes[country] : "";
}

// Preserve explicit international numbers. A local trunk zero is not part
// of the international number in these countries (unlike Italian landlines).
const trunkZero = new Set([
  "+92",
  "+93",
  "+61",
  "+880",
  "+86",
  "+20",
  "+33",
  "+49",
  "+91",
  "+62",
  "+81",
  "+60",
  "+977",
  "+31",
  "+966",
  "+27",
  "+94",
  "+90",
  "+971",
  "+44",
]);

export function internationalPhone(phone, country) {
  const code = callingCode(country);
  const value = phone.trim();
  if (!code || !value) return value;
  if (value.startsWith("+") && !value.startsWith(code)) return value;
  let local = value.startsWith(code) ? value.slice(code.length).trim() : value;
  if (trunkZero.has(code)) local = local.replace(/^0(?=[1-9])/, "");
  return code + local;
}

const domain =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}(?::\d{1,5})?(?:[/?#]|$)/i;

export function normalizeWebsite(value) {
  const text = value.trim();
  if (!text || /[\s\\]/.test(text)) return "";
  const explicit = /^https?:\/\//i.test(text);
  if (!explicit && !domain.test(text)) return "";
  const website = explicit ? text : "https://" + text;
  if (website.length > 300) return "";
  try {
    const parsed = new URL(website);
    if (
      parsed.username ||
      parsed.password ||
      !/^https?:$/.test(parsed.protocol)
    )
      return "";
    return website;
  } catch {
    return "";
  }
}
