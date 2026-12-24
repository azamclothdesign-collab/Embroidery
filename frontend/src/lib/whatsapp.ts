/** wa.me link for the number set in Admin → Settings, or null when it is missing. Local 03… numbers become 923…. */
export function whatsappUrl(number: string, text?: string): string | null {
  const digits = number.replaceAll(/\D/g, "").replace(/^0/, "92");
  if (digits.length < 10) return null;
  return `https://wa.me/${digits}${text === undefined ? "" : `?text=${encodeURIComponent(text)}`}`;
}
