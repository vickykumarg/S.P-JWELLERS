export function formatPaise(value: string | null | undefined): string {
  if (value === null || value === undefined || !/^-?\d+$/.test(value)) return "Price on request";
  const paise = BigInt(value);
  const rupees = paise / 100n;
  const fraction = (paise < 0n ? -paise : paise) % 100n;
  return `₹${new Intl.NumberFormat("en-IN").format(rupees)}.${fraction.toString().padStart(2, "0")}`;
}
