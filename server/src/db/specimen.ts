/** Drawn stand-ins for ID photos, so demo cases have something to look at. No real people. */

export interface Person {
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

const bust = (p: Person) => `
  <path d="M6 122c1-22 15-31 33-34h22c18 3 32 12 33 34z" fill="${p.shirt}"/>
  <path d="M39 88l11 15 11-15 5 2-16 22-16-22z" fill="#fff" fill-opacity=".85"/>
  <path d="M40 68h20v20c-2 9-18 9-20 0z" fill="${p.skin}"/>
  <path d="M40 74c5 6 15 6 20 0v7c-6 5-14 5-20 0z" fill="#000" fill-opacity=".16"/>
  <ellipse cx="29.5" cy="52" rx="3.2" ry="5.5" fill="${p.skin}"/><ellipse cx="70.5" cy="52" rx="3.2" ry="5.5" fill="${p.skin}"/>
  <path d="M30 44c0-17 9-24 20-24s20 7 20 24c0 21-9 34-20 34S30 65 30 44z" fill="${p.skin}"/>
  <path d="M50 20c11 0 20 7 20 24 0 21-9 34-20 34 7-6 11-18 11-33S57 24 50 20z" fill="#000" fill-opacity=".07"/>
  <path d="M28.5 47C26 26 35 13 50 13s24 13 21.5 34c-2-9-4-14-9-17-8 2-18 2-25 0-5 3-7 8-9 17z" fill="${p.hair}"/>`;

export const portraitSvg = (p: Person) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" width="100%" height="100%" preserveAspectRatio="xMidYMax slice">${bust(p)}</svg>`;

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
  <svg x="24" y="76" width="160" height="200" viewBox="0 0 100 120" preserveAspectRatio="xMidYMax slice">${bust(p)}</svg>
  ${field(92, 'Surname', p.lastName)}${field(140, 'Given name', p.firstName)}${field(188, 'Document number', p.number)}${field(236, 'Date of expiry', p.expiry)}
  <text x="24" y="314" font-size="15" letter-spacing="3" fill="#7a889c">SPECIMEN - NOT A REAL DOCUMENT</text>
</svg>`;
}

export function specimenSelfie(p: Person) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120" width="800" height="960">
  <rect width="100" height="120" fill="#a8b4bd"/><circle cx="50" cy="52" r="44" fill="#b6c1c9"/>${bust(p)}
</svg>`;
}
