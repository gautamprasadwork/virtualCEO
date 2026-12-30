// Site configuration for Observable Framework.
const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="40" height="40">\n  <title>Shrek X65W</title>\n  <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16424C"/><stop offset="1" stop-color="#0C2A31"/></linearGradient></defs>\n  <rect x="16" y="16" width="480" height="480" rx="104" fill="url(#bg)"/>\n  <rect x="34" y="34" width="444" height="444" rx="88" fill="none" stroke="#F4B942" stroke-opacity=".35" stroke-width="4"/>\n  <text x="256" y="112" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-weight="800" font-size="62" letter-spacing="14" fill="#FFFFFF">SHREK</text>\n  <g stroke="#F4B942" stroke-width="40">\n    <line x1="164" y1="140" x2="348" y2="318"/><line x1="348" y1="140" x2="164" y2="318"/>\n  </g>\n  <!-- pine tree standing in the top notch of the X -->\n  <g fill="#3FB27F" stroke="#0E2F36" stroke-width="5" stroke-linejoin="round">\n    <polygon points="256,138 236,166 246,166 230,190 282,190 266,166 276,166"/>\n  </g>\n  <rect x="251" y="190" width="10" height="12" fill="#C98A2B"/>\n  <path d="M256 128 l3 6 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1z" fill="#F4B942"/>\n  <g fill="none" stroke="#FFFFFF" stroke-width="24" stroke-linecap="round" stroke-linejoin="round">\n    <circle cx="150" cy="414" r="34"/><path d="M177 352 C 144 350, 118 372, 116 414"/>\n    <path d="M292 352 H 226 L 220 398 C 238 386, 268 382, 284 396 C 300 410, 298 440, 278 451 C 258 462, 232 458, 216 444"/>\n    <path d="M330 354 L 348 452 L 370 388 L 392 452 L 410 354"/>\n  </g>\n</svg>';

export default {
  title: "virtualCEO",
  root: "src",
  theme: "air",
  base: "/virtualCEO/",
  style: "style.css",
  pages: [
    {name: "Company", path: "/"},
    {name: "Explore the data", open: true, pages: [
      {name: "Database & SQL", path: "/sql"},
      {name: "Daily performance", path: "/performance"},
      {name: "Trading", path: "/trading"},
      {name: "Partners", path: "/partners"},
      {name: "Stores", path: "/retail"},
      {name: "Production & buildings", path: "/production"},
      {name: "Capital & costs", path: "/capital"},
      {name: "Data quality", path: "/quality"}
    ]}
  ],
  head: `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A//www.w3.org/2000/svg%22%20viewBox%3D%220%200%2064%2064%22%3E%3Crect%20x%3D%222%22%20y%3D%222%22%20width%3D%2260%22%20height%3D%2260%22%20rx%3D%2214%22%20fill%3D%22%23123A43%22/%3E%3Cg%20stroke%3D%22%23F4B942%22%20stroke-width%3D%229%22%3E%3Cline%20x1%3D%2218%22%20y1%3D%2216%22%20x2%3D%2246%22%20y2%3D%2248%22/%3E%3Cline%20x1%3D%2246%22%20y1%3D%2216%22%20x2%3D%2218%22%20y2%3D%2248%22/%3E%3C/g%3E%3C/svg%3E">`,
  header: `<div class="brand">${LOGO}<div><b>Shrek X65W</b><span>company profile & daily report</span></div></div>`,
  footer: "virtualCEO · automated reporting on a Sim Companies business · game exports → DuckDB/dbt → Observable Framework · icons: Lucide (ISC)",
  toc: false,
  pager: false
};
