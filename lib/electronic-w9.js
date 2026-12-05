export const W9_REVISION = 'March 2024';
export const W9_CERTIFICATION = Object.freeze({
  intro: 'Under penalties of perjury, I certify that:',
  clauses: Object.freeze([
    '1. The number shown on this form is my correct taxpayer identification number (or I am waiting for a number to be issued to me); and',
    '2. I am not subject to backup withholding because (a) I am exempt from backup withholding, or (b) I have not been notified by the Internal Revenue Service (IRS) that I am subject to backup withholding as a result of a failure to report all interest or dividends, or (c) the IRS has notified me that I am no longer subject to backup withholding; and',
    '3. I am a U.S. citizen or other U.S. person (defined below); and',
    '4. The FATCA code(s) entered on this form (if any) indicating that I am exempt from FATCA reporting is correct.',
  ]),
});

const classifications = {
  individual: 'Individual/sole proprietor',
  c_corp: 'C corporation',
  s_corp: 'S corporation',
  partnership: 'Partnership',
  trust_estate: 'Trust/estate',
  llc: 'LLC',
  other: 'Other',
};
const specialCharacters = new Map(Array.from('€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ').map((character, i) => [
  character, [128, 130, 131, 132, 133, 134, 135, 136, 137, 138, 139, 140, 142, 145, 146,
    147, 148, 149, 150, 151, 152, 153, 154, 155, 156, 158, 159][i],
]));
function printableBytes(value) {
  return Buffer.from(Array.from(value, character => {
    const n = character.codePointAt(0);
    if ((n >= 32 && n <= 126) || (n >= 161 && n <= 255 && n !== 173)) return n;
    if (specialCharacters.has(character)) return specialCharacters.get(character);
    throw new Error('Unsupported printable character');
  }));
}

function invalid(message) {
  throw Object.assign(new Error(message), { statusCode: 400, status: 400 });
}

function field(value, label, max, required = false) {
  if (value == null && !required) return '';
  if (typeof value !== 'string') invalid(`Enter a valid ${label}.`);
  const normalized = value.trim().normalize('NFC');
  if (required && !normalized) invalid(`Enter your ${label}.`);
  if (normalized.length > max) invalid(`${label} must be ${max} characters or fewer.`);
  try { printableBytes(normalized); } catch {
    invalid(`${label} contains characters the electronic copy cannot print. Contact the onboarding team for an alternate signing option.`);
  }
  return normalized;
}

export function validateElectronicW9(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) invalid('Complete the electronic W-9.');
  const {
    classification, foreignOwners, backupWithholding, certify, tinType,
  } = p;
  if (!Object.hasOwn(classifications, classification) || typeof classification !== 'string') {
    invalid('Select a federal tax classification.');
  }
  const llcClass = classification === 'llc' ? field(p.llcClass, 'LLC tax classification', 1, true) : '';
  if (llcClass && !['C', 'S', 'P'].includes(llcClass)) invalid('Select C, S, or P for the LLC tax classification.');
  const otherClass = classification === 'other' ? field(p.otherClass, 'other classification', 70, true) : '';
  if (typeof foreignOwners !== 'boolean') invalid('Confirm the response for line 3b.');
  if (foreignOwners && !['partnership', 'trust_estate'].includes(classification) && llcClass !== 'P') {
    invalid('Line 3b is only available for partnership, trust/estate, or LLC classified as a partnership.');
  }
  const exemptPayeeCode = field(p.exemptPayeeCode, 'exempt payee code', 2);
  if (exemptPayeeCode && !/^(?:[1-9]|1[0-3])$/.test(exemptPayeeCode)) invalid('Enter an exempt payee code from 1 to 13, or leave it blank.');
  const fatcaCode = field(p.fatcaCode, 'FATCA exemption code', 1).toUpperCase();
  if (fatcaCode && !/^[A-M]$/.test(fatcaCode)) invalid('Enter a FATCA exemption code from A to M, or leave it blank.');
  if (!['SSN', 'EIN'].includes(tinType)) invalid('Select SSN or EIN.');
  const rawTin = field(p.tin, 'taxpayer identification number', 11, true);
  const formatted = tinType === 'SSN' ? /^\d{3}-\d{2}-\d{4}$/ : /^\d{2}-\d{7}$/;
  if ((!/^\d{9}$/.test(rawTin) && !formatted.test(rawTin)) || /^0{9}$/.test(rawTin.replaceAll('-', ''))) {
    invalid('Enter a valid nine-digit taxpayer identification number in the format shown.');
  }
  if (typeof backupWithholding !== 'boolean') invalid('Indicate whether you are currently subject to backup withholding.');
  if (certify !== true) invalid('Confirm the W-9 certification before signing.');
  return {
    revision: W9_REVISION,
    name: field(p.name, 'name on your tax return', 100, true),
    businessName: field(p.businessName, 'business name', 100),
    classification, llcClass, otherClass, foreignOwners, exemptPayeeCode, fatcaCode,
    address: field(p.address, 'address', 100, true),
    city: field(p.city, 'city', 65, true),
    state: field(p.state, 'state', 50, true),
    postalCode: field(p.postalCode, 'ZIP/postal code', 15, true),
    accountNumbers: field(p.accountNumbers, 'optional account reference', 70),
    tinType, tin: rawTin.replaceAll('-', ''), backupWithholding, certify,
    signature: field(p.signature, 'electronic signature', 100, true),
  };
}

// Rounded up from Helvetica's WinAnsi advances; conservative widths prevent clipping.
function advance(character) {
  if (character === ' ') return 0.28;
  if (/[ilI1.,;:'!|]/.test(character)) return 0.56;
  if (/[a-z]/.test(character) && character !== 'm' && character !== 'w') return 0.67;
  return 1.05;
}

function wrap(value, limit) {
  const lines = [];
  let rest = value;
  while (rest) {
    let width = 0;
    let count = 0;
    while (count < rest.length && width + advance(rest[count]) <= limit) {
      width += advance(rest[count++]);
    }
    if (count === rest.length) {
      lines.push(rest);
      break;
    }
    const cut = rest.lastIndexOf(' ', count);
    if (cut < 1) {
      lines.push(rest.slice(0, count));
      rest = rest.slice(count);
    } else {
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut + 1);
    }
  }
  return lines;
}

export function renderElectronicW9Pdf(w9, { signedAt, recordId }) {
  if (w9.revision !== W9_REVISION || w9.certify !== true) {
    throw new Error('Unsupported W-9 revision or missing certification.');
  }
  const timestamp = new Date(signedAt);
  if (!signedAt || Number.isNaN(timestamp.valueOf())) throw new Error('Missing W-9 signature date.');
  const classification = classifications[w9.classification]
    + (w9.llcClass ? ` (${w9.llcClass})` : '') + (w9.otherClass ? `: ${w9.otherClass}` : '');
  const operations = [];
  let y = 746;
  function line(value, size = 10, { indent = 0, crossed = false } = {}) {
    const x = 42 + indent;
    for (const segment of wrap(value, (525 - indent) / size)) {
      operations.push(`BT /F1 ${size} Tf 1 0 0 1 ${x} ${y} Tm <${printableBytes(segment).toString('hex')}> Tj ET`);
      if (crossed) operations.push(`q 0.7 w ${x} ${y + 3} m ${Math.min(571, x + Array.from(segment).reduce((sum, c) => sum + advance(c), 0) * size)} ${y + 3} l S Q`);
      y -= size + 3;
    }
  }
  function labeled(label, value) { line(label, 9); line(value || '(blank)', 10, { indent: 8 }); y -= 2; }
  line('Form W-9 (Rev. March 2024)', 16);
  line('Request for Taxpayer Identification Number and Certification', 11);
  line('Electronic substitute form | Give form to the requester. Do not send to the IRS.', 9);
  y -= 8;
  labeled('1. Name of entity/individual (as shown on tax return)', w9.name);
  labeled('2. Business name/disregarded entity name, if different', w9.businessName);
  labeled('3a. Federal tax classification', classification);
  labeled('3b. Foreign partners, owners, or beneficiaries (if line 3b applies)', w9.foreignOwners ? 'Box checked' : 'Box not checked');
  labeled('4. Exempt payee code / FATCA exemption code', `${w9.exemptPayeeCode || '(blank)'} / ${w9.fatcaCode || '(blank)'}`);
  labeled('5. Address (number, street, and apt. or suite no.)', w9.address);
  labeled('6. City, state, and ZIP code', `${w9.city}, ${w9.state} ${w9.postalCode}`);
  labeled('7. Account number(s) (optional)', w9.accountNumbers);
  const n = w9.tin;
  const tin = w9.tinType === 'SSN' ? `${n.slice(0, 3)}-${n.slice(3, 5)}-${n.slice(5)}` : `${n.slice(0, 2)}-${n.slice(2)}`;
  labeled('Part I. Taxpayer Identification Number (TIN)', `${w9.tinType}: ${tin}`);
  line('Part II. Certification', 11);
  line(W9_CERTIFICATION.intro, 9);
  for (const [index, clause] of W9_CERTIFICATION.clauses.entries()) {
    line(clause, 9, { crossed: index === 1 && w9.backupWithholding });
  }
  if (w9.backupWithholding) line('Item 2 crossed out: The signer indicated current backup withholding.', 9);
  line('U.S. person includes a U.S. citizen or resident alien individual; a domestic partnership, corporation, company, or association; a nonforeign estate; and a domestic trust.', 8);
  y -= 6;
  labeled('Electronic signature of U.S. person', w9.signature);
  line(`Signed UTC: ${timestamp.toISOString()}`, 9);
  if (recordId) line(`Submission reference: ${recordId}`, 8);
  if (y < 32) throw new Error('W-9 snapshot layout exceeds printable area.');

  const stream = operations.join('\n');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let body = '%PDF-1.4\n';
  const offsets = ['0000000000 65535 f \n'];
  for (const [index, object] of objects.entries()) {
    offsets.push(`${String(Buffer.byteLength(body)).padStart(10, '0')} 00000 n \n`);
    body += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  return Buffer.from(`${body}xref\n0 ${offsets.length}\n${offsets.join('')}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${Buffer.byteLength(body)}\n%%EOF\n`);
}
