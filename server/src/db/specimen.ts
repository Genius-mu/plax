/** Drawn stand-ins for ID photos, so demo cases have something to look at. No real people. */

interface Person {
  firstName: string;
  lastName: string;
  country: string;
  number: string;
  type: string;
  expiry: string;
  skin: string;
  hair: string;
  shirt: string;
}

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

const face = (p: Person) => `
  <path d="M10 120c0-26 18-38 40-38s40 12 40 38z" fill="${p.shirt}"/>
  <path d="M40 70h20v18c0 6-20 6-20 0z" fill="${p.skin}"/>
  <ellipse cx="50" cy="48" rx="21" ry="26" fill="${p.skin}"/>
  <path d="M28 46c-3-26 12-32 22-32s25 6 22 32c-4-12-9-17-22-17s-18 5-22 17z" fill="${p.hair}"/>
  <circle cx="42" cy="49" r="2" fill="#1d1d28"/><circle cx="58" cy="49" r="2" fill="#1d1d28"/>
  <path d="M43 61c4 4 10 4 14 0" fill="none" stroke="#1d1d28" stroke-width="1.6" stroke-linecap="round"/>`;

export function specimenDocument(p: Person) {
  const field = (y: number, label: string, value: string) =>
    `<text x="212" y="${y}" font-size="11" fill="#54627a">${label}</text><text x="212" y="${y + 19}" font-size="17" font-weight="600" fill="#17233b">${esc(value)}</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 540 340" width="1080" height="680" font-family="Arial, sans-serif">
  <rect width="540" height="340" rx="18" fill="#dfe8f1"/>
  <g fill="none" stroke="#b9cadc">${Array.from({ length: 12 }, (_, i) => `<circle cx="470" cy="290" r="${30 + i * 22}"/>`).join('')}</g>
  <rect width="540" height="52" fill="#1f4468"/>
  <text x="24" y="34" font-size="19" font-weight="700" fill="#fff">${esc(p.type)}</text>
  <text x="516" y="34" font-size="16" fill="#cfe0ef" text-anchor="end">${esc(p.country)}</text>
  <rect x="24" y="76" width="160" height="200" fill="#c4d3e1"/>
  <svg x="24" y="76" width="160" height="200" viewBox="0 0 100 120" preserveAspectRatio="xMidYMax slice">${face(p)}</svg>
  ${field(92, 'Surname', p.lastName)}${field(140, 'Given name', p.firstName)}${field(188, 'Document number', p.number)}${field(236, 'Date of expiry', p.expiry)}
  <text x="24" y="314" font-size="15" letter-spacing="3" fill="#7a889c">SPECIMEN - NOT A REAL DOCUMENT</text>
</svg>`;
}

export function specimenSelfie(p: Person) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" width="800" height="960">
  <rect width="100" height="120" fill="#a9b7b4"/><rect y="70" width="100" height="50" fill="#93a4a0"/>${face(p)}
</svg>`;
}
