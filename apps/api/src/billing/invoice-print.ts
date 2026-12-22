import { Invoice, InvoiceLine, InvoicePayment } from '@prisma/client';

type PrintableInvoice = Invoice & {
  lines: InvoiceLine[];
  payments: InvoicePayment[];
};

function escapeHtml(value: unknown) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function objectValue(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function formatInr(paise: bigint | string) {
  const amount = BigInt(paise);
  const rupees = amount / 100n;
  const cents = (amount % 100n).toString().padStart(2, '0');
  return `INR ${rupees.toLocaleString('en-IN')}.${cents}`;
}

const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
const teens = ['Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function underThousand(value: number): string {
  const words: string[] = [];
  const hundreds = Math.floor(value / 100);
  const remainder = value % 100;
  if (hundreds) words.push(`${ones[hundreds]} Hundred`);
  if (remainder >= 10 && remainder < 20) words.push(teens[remainder - 10]);
  else {
    const ten = Math.floor(remainder / 10);
    const unit = remainder % 10;
    if (ten) words.push(tens[ten]);
    if (unit) words.push(ones[unit]);
  }
  return words.join(' ');
}

function rupeesInWords(amount: bigint) {
  if (amount === 0n) return 'Zero';
  const units: [bigint, string][] = [
    [10_000_000n, 'Crore'],
    [100_000n, 'Lakh'],
    [1_000n, 'Thousand'],
    [1n, ''],
  ];
  let remainder = amount;
  const parts: string[] = [];
  for (const [divisor, label] of units) {
    const group = remainder / divisor;
    remainder %= divisor;
    if (!group) continue;
    const words = underThousand(Number(group));
    parts.push(label ? `${words} ${label}` : words);
  }
  return parts.join(' ');
}

export function invoiceAmountInWords(totalPaise: bigint) {
  const rupees = totalPaise / 100n;
  const paise = totalPaise % 100n;
  const rupeeWords = `${rupeesInWords(rupees)} Rupees`;
  return paise ? `${rupeeWords} and ${rupeesInWords(paise)} Paise Only` : `${rupeeWords} Only`;
}

export function renderInvoicePrint(invoice: PrintableInvoice, development: boolean) {
  const business = objectValue(invoice.businessSnapshot);
  const customer = objectValue(invoice.customerSnapshot);
  const rows = invoice.lines.map((line) => {
    const calculation = objectValue(line.calculation);
    const taxBreakup = Array.isArray(line.taxBreakup) ? line.taxBreakup : [];
    const gross = calculation.grossWeightGrams ? `${escapeHtml(calculation.grossWeightGrams)} g` : '—';
    const quantity = (line.quantityMilli / 1000n).toString();
    const lineTotal = typeof calculation.totalPaise === 'string'
      ? calculation.totalPaise
      : (line.lineTotalPaise + (line.taxPaise ?? 0n)).toString();
    return `<tr>
      <td>${escapeHtml(line.description)}<small>${escapeHtml(calculation.sku ?? '')}</small></td>
      <td>${escapeHtml(line.hsnCode ?? 'Not configured')}</td>
      <td>${escapeHtml(quantity)}<small>${gross}</small></td>
      <td>${formatInr(line.taxablePaise ?? line.lineTotalPaise)}</td>
      <td>${formatInr(String(calculation.discountPaise ?? '0'))}</td>
      <td>${taxBreakup.map((entry) => {
        const tax = objectValue(entry);
        return `${escapeHtml(tax.name)} ${escapeHtml(tax.rateBasisPoints)} bps: ${formatInr(String(tax.amountPaise ?? '0'))}`;
      }).join('<br>')}</td>
      <td>${formatInr(lineTotal)}</td>
    </tr>`;
  }).join('');
  const payments = invoice.payments.map((payment) => `
    <tr><td>${escapeHtml(payment.direction)}</td><td>${escapeHtml(payment.method)}</td>
    <td>${escapeHtml(payment.reference ?? payment.externalReference ?? '—')}</td><td>${formatInr(payment.amountPaise)}</td>
    <td>${escapeHtml(payment.receivedAt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }))}</td></tr>`).join('');
  const payable = invoice.totalPaise - invoice.paidPaise;

  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(invoice.number)} · ${escapeHtml(business.name ?? 'S.P Jwellers')}</title>
<style>
  *{box-sizing:border-box}body{font:14px Arial,sans-serif;color:#211d19;margin:28px auto;max-width:980px;padding:0 20px}
  h1,h2,p{margin:0}header{display:flex;justify-content:space-between;border-bottom:2px solid #9a6b27;padding-bottom:18px;margin-bottom:20px}
  header h1{font-size:23px;margin-bottom:7px}header p,.meta p{line-height:1.55}.meta{text-align:right}
  .development{background:#fff0d6;color:#603d06;border:1px solid #d5aa61;padding:10px;margin-bottom:16px}
  .parties{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin:18px 0}.parties h2{font-size:14px;margin-bottom:7px}
  table{width:100%;border-collapse:collapse;margin:12px 0 20px}th,td{border:1px solid #d9d4cd;padding:8px;text-align:left;vertical-align:top}
  th{background:#f4f1eb}td small{display:block;color:#716b63;margin-top:3px}.totals{margin-left:auto;width:min(380px,100%)}.totals p{display:flex;justify-content:space-between;padding:5px 0}
  .grand{font-size:18px;font-weight:bold;border-top:2px solid #9a6b27;margin-top:7px;padding-top:10px!important}
  footer{display:flex;justify-content:space-between;margin-top:56px}.sign{border-top:1px solid #777;padding-top:7px;width:220px;text-align:center}
  .actions{position:sticky;top:0;background:#fff;padding:10px 0;display:flex;justify-content:flex-end;gap:10px}
  button{padding:9px 16px;border:1px solid #80602e;background:#80602e;color:#fff;cursor:pointer}
  @media print{body{margin:0;max-width:none;padding:0}.actions{display:none}.development{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
  @media(max-width:650px){body{padding:0 8px;font-size:12px}.parties{grid-template-columns:1fr}th,td{padding:5px}header{gap:10px}}
</style></head>
<body>
<div class="actions"><button onclick="window.print()">Print / Save as PDF</button></div>
${development ? '<p class="development"><strong>DEVELOPMENT TEST INVOICE</strong> — Not a statutory GST invoice. Verify registration, HSN/SAC and tax rules before production.</p>' : ''}
<header><div><h1>${escapeHtml(business.name ?? 'S.P Jwellers')}</h1>
<p>${escapeHtml(business.address ?? 'Business address not configured')}</p>
<p>GSTIN: ${escapeHtml(business.gstin ?? 'Not configured')}</p></div>
<div class="meta"><h1>TAX INVOICE</h1><p><strong>${escapeHtml(invoice.number)}</strong></p>
<p>Date: ${escapeHtml(invoice.issuedAt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }))}</p>
<p>Financial year: ${escapeHtml(invoice.financialYear ?? '—')}</p>
<p>Place of supply: ${escapeHtml(invoice.placeOfSupplyStateCode ?? '—')}</p></div></header>
<section class="parties"><div><h2>Bill to</h2><p>${escapeHtml(customer.name ?? 'Walk-in customer')}</p>
<p>${escapeHtml(customer.phone ?? '')}</p><p>${escapeHtml(customer.address ?? '')}</p>
<p>GSTIN: ${escapeHtml(customer.gstin ?? '—')}</p></div>
<div><h2>Supply details</h2><p>Country: India</p><p>Supply type: ${escapeHtml(objectValue(invoice.calculation).supply ?? '—')}</p>
<p>HSN/SAC is listed per line item.</p></div></section>
<table><thead><tr><th>Description</th><th>HSN/SAC</th><th>Qty / Weight</th><th>Taxable value</th><th>Discount</th><th>GST breakup</th><th>Line total</th></tr></thead>
<tbody>${rows}</tbody></table>
<section class="totals">
<p><span>Subtotal</span><strong>${formatInr(invoice.subtotalPaise)}</strong></p>
<p><span>Discount</span><strong>${formatInr(invoice.discountPaise)}</strong></p>
<p><span>Taxable value</span><strong>${formatInr(invoice.taxablePaise ?? invoice.subtotalPaise - invoice.discountPaise)}</strong></p>
<p><span>Total GST</span><strong>${formatInr(invoice.taxPaise)}</strong></p>
<p class="grand"><span>Invoice total</span><strong>${formatInr(invoice.totalPaise)}</strong></p>
<p><span>Received</span><strong>${formatInr(invoice.paidPaise)}</strong></p>
<p><span>Outstanding</span><strong>${formatInr(payable)}</strong></p>
</section>
<p><strong>Amount in words:</strong> ${escapeHtml(invoiceAmountInWords(invoice.totalPaise))}</p>
<h2 style="margin-top:24px;font-size:16px">Payment transactions</h2>
<table><thead><tr><th>Type</th><th>Method</th><th>Reference</th><th>Amount</th><th>Date</th></tr></thead><tbody>${payments || '<tr><td colspan="5">No payments recorded.</td></tr>'}</tbody></table>
<footer><div><p>Thank you for your purchase.</p><p>Preserve this invoice for your records.</p></div><div class="sign">Authorized signature</div></footer>
</body></html>`;
}
