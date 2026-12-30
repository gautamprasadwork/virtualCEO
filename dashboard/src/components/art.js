// Full-colour product illustrations (original drawings for this site, 48×48 viewBox).
// Shaded with simple gradients so they read as objects, not line icons. Products without a drawing
// fall back to the outline icons in icons.js.

const G = (id, a, b, x2 = 0, y2 = 1) =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

const ART = {
  "Tree": (u) => `<defs>${G(u + "a", "#4FB36B", "#1F6B3A")}${G(u + "b", "#8B5A2B", "#5E3A18", 1, 0)}</defs>
    <rect x="21" y="36" width="6" height="8" rx="1" fill="url(#${u}b)"/>
    <path d="M24 4 34 17h-5l8 10h-5l8 10H8l8-10h-5l8-10h-5z" fill="url(#${u}a)" stroke="#185A30" stroke-width="1.2" stroke-linejoin="round"/>
    <path d="M24 4 29 10.5 24 9 19 10.5z" fill="#7DD08F" opacity=".7"/>
    <circle cx="20" cy="21" r="1.6" fill="#E53E3E"/><circle cx="29" cy="27" r="1.6" fill="#F6C343"/><circle cx="17" cy="32" r="1.6" fill="#F6C343"/><circle cx="31" cy="34" r="1.6" fill="#E53E3E"/>`,
  "Sub-orbital rocket": (u) => `<defs>${G(u + "a", "#FFFFFF", "#B9C3CF", 1, 0)}${G(u + "f", "#FFD166", "#F3722C")}</defs>
    <path d="M18 36h12l-2 8h-8z" fill="url(#${u}f)"/>
    <path d="M24 3c6 6 8 14 8 22v11H16V25c0-8 2-16 8-22z" fill="url(#${u}a)" stroke="#5B6B7C" stroke-width="1.2"/>
    <path d="M24 3c3 3 5 7 6 11H18c1-4 3-8 6-11z" fill="#D64545"/>
    <circle cx="24" cy="20" r="3.4" fill="#2B6CB0" stroke="#5B6B7C" stroke-width="1"/>
    <path d="M16 28 9 36v3l7-3zM32 28l7 8v3l-7-3z" fill="#D64545" stroke="#7A2727" stroke-width=".8"/>`,
  "BFR": (u) => `<defs>${G(u + "a", "#F4F6F8", "#9AA6B4", 1, 0)}${G(u + "f", "#FFE08A", "#F3722C")}</defs>
    <path d="M17 39h14l-3 7h-8z" fill="url(#${u}f)"/>
    <path d="M24 2c5 4 7 10 7 17v20H17V19c0-7 2-13 7-17z" fill="url(#${u}a)" stroke="#55606E" stroke-width="1.2"/>
    <path d="M17 24h14M17 31h14" stroke="#7D8896" stroke-width="1"/>
    <path d="M17 12 12 16v5l5-2zM31 12l5 4v5l-5-2zM17 33l-6 6v3l6-2zM31 33l6 6v3l-6-2z" fill="#3D4652"/>
    <circle cx="24" cy="15" r="2.6" fill="#1A202C"/>`,
  "Satellite": (u) => `<defs>${G(u + "p", "#3C6FD1", "#173B80", 1, 1)}${G(u + "b", "#F7D774", "#C9932A")}</defs>
    <g transform="rotate(-30 24 24)">
      <rect x="2" y="19" width="14" height="10" rx="1" fill="url(#${u}p)" stroke="#0E2A5E" stroke-width="1"/>
      <rect x="32" y="19" width="14" height="10" rx="1" fill="url(#${u}p)" stroke="#0E2A5E" stroke-width="1"/>
      <path d="M2 24h14M32 24h14M7 19v10M11 19v10M37 19v10M41 19v10" stroke="#6E9BEA" stroke-width=".7"/>
      <rect x="16" y="23" width="16" height="2" fill="#8792A0"/>
      <rect x="18" y="16" width="12" height="16" rx="2" fill="url(#${u}b)" stroke="#8A6116" stroke-width="1"/>
      <path d="M24 16v-6" stroke="#55606E" stroke-width="1.4"/><circle cx="24" cy="9" r="2.4" fill="#E2E8F0" stroke="#55606E"/>
    </g>`,
  "Luxury jet": (u) => `<defs>${G(u + "a", "#FFFFFF", "#AEB8C4")}</defs>
    <path d="M4 27c0-2 3-4 8-4h22l8-7h3l-4 8c0 3-2 5-6 5H10c-4 0-6-1-6-2z" fill="url(#${u}a)" stroke="#4A5568" stroke-width="1.1"/>
    <path d="M18 24 26 14h4l-4 10zM18 29l8 8h4l-4-8z" fill="#C9A227" stroke="#7D6414" stroke-width=".8"/>
    <path d="M9 24.5h3" stroke="#2D3748" stroke-width="1.6" stroke-linecap="round"/>
    <path d="M14 25.5h16" stroke="#7B8794" stroke-width="1.3" stroke-dasharray="2 1.6"/>
    <path d="M6 28h30" stroke="#C9A227" stroke-width="1"/>`,
  "Jumbo jet": (u) => `<defs>${G(u + "a", "#FFFFFF", "#A7B2BF")}</defs>
    <path d="M3 26c0-3 4-5 10-5h24l6-7h3l-3 8c1 3-1 6-6 6H9c-4 0-6-1-6-2z" fill="url(#${u}a)" stroke="#4A5568" stroke-width="1.1"/>
    <path d="M9 21c2-3 5-4 9-4h3l-2 4z" fill="url(#${u}a)" stroke="#4A5568" stroke-width="1"/>
    <path d="M17 24 25 11h5l-3 13zM17 28l8 12h5l-3-12z" fill="#2B6CB0" stroke="#173B80" stroke-width=".8"/>
    <ellipse cx="23" cy="33" rx="3" ry="1.6" fill="#4A5568"/><ellipse cx="23" cy="17.5" rx="3" ry="1.4" fill="#4A5568"/>
    <path d="M12 24h22" stroke="#7B8794" stroke-width="1.2" stroke-dasharray="1.6 1.4"/>`,
  "Single engine plane": (u) => `<defs>${G(u + "a", "#FBD38D", "#D69E2E")}</defs>
    <path d="M8 25c0-2 3-3 7-3h20l6-5h2l-2 6c0 3-2 5-5 5H12c-3 0-4-1-4-3z" fill="url(#${u}a)" stroke="#7B5A14" stroke-width="1.1"/>
    <rect x="17" y="17" width="5" height="16" rx="1.5" fill="#C05621" stroke="#7B341E" stroke-width=".8"/>
    <path d="M6 18v14" stroke="#4A5568" stroke-width="2" stroke-linecap="round"/><circle cx="8" cy="25" r="1.6" fill="#4A5568"/>
    <path d="M24 22.5h5" stroke="#2D3748" stroke-width="1.6" stroke-linecap="round"/>`,
  "Power": (u) => `<defs>${G(u + "a", "#FFE680", "#F2A900")}</defs>
    <circle cx="24" cy="24" r="20" fill="#2D3748"/>
    <path d="M27 5 12 27h10l-3 16 17-24H26z" fill="url(#${u}a)" stroke="#9C6B00" stroke-width="1.2" stroke-linejoin="round"/>`,
  "Construction units": (u) => `<defs>${G(u + "t", "#F6AD55", "#C05621")}${G(u + "s", "#DD6B20", "#9C4221", 1, 0)}</defs>
    <path d="M6 18 24 9l18 9-18 9z" fill="url(#${u}t)" stroke="#7B341E" stroke-width="1"/>
    <path d="M6 18v14l18 9V27z" fill="url(#${u}s)" stroke="#7B341E" stroke-width="1"/>
    <path d="M42 18v14l-18 9V27z" fill="#C05621" stroke="#7B341E" stroke-width="1"/>
    <path d="M10 22.5 20 27.5M28 27.5l10-5" stroke="#FBD38D" stroke-width="2"/>`,
  "Bricks": (u) => `<defs>${G(u + "a", "#E07A5F", "#A1442C")}</defs>
    ${[[3, 8, 19], [24, 8, 19], [3, 19, 9], [14, 19, 19], [35, 19, 9], [3, 30, 19], [24, 30, 19]].map(([x, y, w]) =>
      `<rect x="${x}" y="${y}" width="${w}" height="9" rx="1" fill="url(#${u}a)" stroke="#6B2A19" stroke-width="1"/>`).join("")}`,
  "Planks": (u) => `<defs>${G(u + "a", "#E9B872", "#B07A3A")}</defs>
    ${[10, 20, 30].map((y, i) => `<rect x="${4 + i * 2}" y="${y}" width="38" height="8" rx="1.5" fill="url(#${u}a)" stroke="#7A4E1E" stroke-width="1"/>
      <path d="M${10 + i * 2} ${y + 3}h10M${26 + i * 2} ${y + 5}h9" stroke="#9C6A30" stroke-width=".8"/>`).join("")}`,
  "Reinforced concrete": (u) => `<defs>${G(u + "a", "#CBD2D9", "#8A96A3")}</defs>
    <rect x="5" y="14" width="38" height="22" rx="2" fill="url(#${u}a)" stroke="#4A5568" stroke-width="1.1"/>
    <path d="M5 21h38M5 29h38" stroke="#718096" stroke-width=".8" opacity=".7"/>
    <path d="M12 9v32M24 9v32M36 9v32" stroke="#9C4221" stroke-width="2.2" stroke-linecap="round"/>`,
  "Batteries": (u) => `<defs>${G(u + "a", "#68D391", "#2F855A")}</defs>
    <rect x="13" y="9" width="22" height="34" rx="3" fill="#2D3748" stroke="#1A202C" stroke-width="1"/>
    <rect x="19" y="5" width="10" height="5" rx="1" fill="#A0AEC0"/>
    <rect x="16" y="22" width="16" height="18" rx="1.5" fill="url(#${u}a)"/>
    <path d="M25 12 20 20h4l-2 7 6-9h-4z" fill="#F6E05E"/>`,
  "Apples": (u) => `<defs>${G(u + "a", "#FC8181", "#C53030", 1, 1)}</defs>
    <path d="M24 15c-4-3-12-3-14 5-2 9 4 20 9 20 2 0 3-1 5-1s3 1 5 1c5 0 11-11 9-20-2-8-10-8-14-5z" fill="url(#${u}a)" stroke="#822727" stroke-width="1.1"/>
    <path d="M24 15c0-4 1-7 3-9" stroke="#5E3A18" stroke-width="1.6" fill="none" stroke-linecap="round"/>
    <path d="M26 10c4-4 9-3 10-2-2 3-6 4-10 2z" fill="#48BB78"/>
    <ellipse cx="16" cy="21" rx="2.4" ry="4" fill="#fff" opacity=".35"/>`,
  "Seeds": (u) => `<defs>${G(u + "a", "#D9B26B", "#9C7333")}</defs>
    <path d="M12 16h24l3 26H9z" fill="url(#${u}a)" stroke="#6B4E1F" stroke-width="1.1"/>
    <path d="M12 16c0-3 2-5 4-6h16c2 1 4 3 4 6" fill="#C79A50" stroke="#6B4E1F" stroke-width="1"/>
    <path d="M24 38c0-6 0-10 0-14M24 26c-3-3-7-3-8-2 1 3 5 4 8 2zM24 30c3-3 7-3 8-2-1 3-5 4-8 2z" stroke="#2F855A" stroke-width="1.4" fill="#48BB78"/>`,
  "Water": (u) => `<defs>${G(u + "a", "#90CDF4", "#2B6CB0")}</defs>
    <path d="M24 4C18 14 11 21 11 29a13 13 0 0 0 26 0c0-8-7-15-13-25z" fill="url(#${u}a)" stroke="#1E4E8C" stroke-width="1.1"/>
    <path d="M17 29c0 4 2 7 6 8" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".7"/>`,
  "Transport": (u) => `<defs>${G(u + "a", "#63B3ED", "#2C5282")}</defs>
    <rect x="3" y="14" width="26" height="18" rx="2" fill="#EDF2F7" stroke="#4A5568" stroke-width="1.1"/>
    <path d="M29 19h8l6 7v6H29z" fill="url(#${u}a)" stroke="#1A365D" stroke-width="1.1"/>
    <path d="M32 21h4l4 5h-8z" fill="#BEE3F8"/>
    <circle cx="11" cy="34" r="4" fill="#2D3748"/><circle cx="35" cy="34" r="4" fill="#2D3748"/>
    <circle cx="11" cy="34" r="1.5" fill="#A0AEC0"/><circle cx="35" cy="34" r="1.5" fill="#A0AEC0"/>`,
};

let seq = 0;
/** Full-colour SVG markup for a product, or null if there is no drawing for it. */
export function artSvg(product, size = 20) {
  const f = ART[product];
  if (!f) return null;
  const u = "p" + (++seq).toString(36);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48">${f(u)}</svg>`;
}
export const hasArt = (product) => product in ART;
