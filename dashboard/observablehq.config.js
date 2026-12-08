export default {
  title: "virtualCEO",
  root: "src",
  theme: "air",
  base: "/virtualCEO/",
  pages: [
    {name: "Overview", path: "/"},
    {name: "Trading", path: "/trading"},
    {name: "Partners", path: "/partners"},
    {name: "Retail", path: "/retail"},
    {name: "Capital & costs", path: "/capital"},
    {name: "Data quality", path: "/quality"}
  ],
  head: '<link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>📈</text></svg>">',
  footer: "virtualCEO · automated reporting on a Sim Companies business · data: game exports → DuckDB/dbt → Observable Framework",
  toc: false,
  pager: false
};
