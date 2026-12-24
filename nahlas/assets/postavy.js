// Obličeje postav. Sdílí aplikace i stránka rozhovoru s Claudem.
const VLASY = {
  jana: ['#3a2320', 'M50 104c-9-68 108-70 100 0 4 32 2 50-4 60H54c-6-10-8-30-4-60z', 'M64 94c8-36 54-44 74-4-22 2-40-6-48-16-4 10-14 18-26 20z', '#7cc4ff', '#33407d'],
  petr: ['#8d93a8', 'M60 106c-10-62 90-62 80 0z', 'M65 94c0-44 70-44 70 0-2-12-8-18-16-20-14-4-26 2-38 0-8 2-14 8-16 20z', '#f3f1ff', '#4a3560'],
  eva: ['#d98a3d', 'M80 44a21 21 0 1 0 40 0zM60 98c-6-54 86-54 80 0z', 'M64 94c6-32 64-34 72 0-20-12-50-12-72 0z', '#6fd6a8', '#1f4d4a'],
  tomas: ['#1d1a26', 'M60 96c-10-58 94-60 80 0z', 'M62 96c2-22 20-20 26-32 10 14 40 6 50 32-10-10-60-12-76 0z', '#ffd166', '#2f4a80'],
  marie: ['#d9dcec', 'M54 104c-16-66 108-66 92 0 4 16-4 28-12 30H66c-8-2-16-14-12-30z', 'M65 98c2-46 68-46 70 0-6-14-18-22-35-22s-29 8-35 22z', '#c79bff', '#5a3150'],
  ema: ['#f0b429', 'M58 98c-6-52 90-52 84 0zM36 96a15 20 0 1 0 28 8zM164 96a15 20 0 1 1-28 8z', 'M64 90c12-26 60-26 72 0z', '#ff7a52', '#2a5a78'],
};
function postava(kdo, velikost) {
  const [barva, vzadu, vpredu, triko, pozadi] = VLASY[kdo];
  const e = document.createElement('div');
  e.className = 'postava';
  e.style.width = `${velikost}px`;
  e.innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true"><clipPath id="kruh"><circle cx="100" cy="100" r="100"/></clipPath><g clip-path="url(#kruh)"><path d="M0 0h200v200H0z" fill="${pozadi}"/><path d="${vzadu}" fill="${barva}"/><path d="M36 204c4-38 30-50 64-50s60 12 64 50z" fill="${triko}"/><path d="M85 130h30v26c-6 11-24 11-30 0z" fill="#d99a78"/><ellipse cx="100" cy="102" rx="35" ry="41" fill="#efb793"/><path d="${vpredu}" fill="${barva}"/><circle cx="87" cy="104" r="4" fill="#2a1712"/><circle cx="113" cy="104" r="4" fill="#2a1712"/>${kdo === 'petr' || kdo === 'marie' ? '<path d="M76 104a11 11 0 1 0 22 0 11 11 0 1 0-22 0M102 104a11 11 0 1 0 22 0 11 11 0 1 0-22 0M98 104h4" fill="none" stroke="#2a1712" stroke-width="2.5"/>' : ''}<path d="M88 122q12 10 24 0" stroke="#8d3f34" stroke-width="4" fill="none" stroke-linecap="round"/></g></svg>`;
  return e;
}
