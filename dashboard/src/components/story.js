// Shared frame for the five story pages: the takeaway box and the "next page" link.
import {html} from "npm:htl";

export const PAGES = [
  ["./", "Executive summary"], ["./growth", "Growth & profitability"], ["./commercial", "Commercial"],
  ["./operations", "Operations"], ["./data", "Data & methods"]
];

/** Rule-based takeaways shown under the page title. */
export function takeaways(lines) {
  return html`<div class="takeaways">${lines.map((t) => html`<p>${t}</p>`)}</div>`;
}

/** "Next: …" link at the bottom of page i (0-based). */
export function nextPage(i) {
  const n = PAGES[i + 1];
  return html`<div class="next">${i > 0 ? html`<a href=${PAGES[i - 1][0]}>← ${PAGES[i - 1][1]}</a>` : html`<span></span>`}
    ${n ? html`<a class="go" href=${n[0]}>Next: ${n[1]} →</a>` : ""}</div>`;
}

export const LINE_COLORS = ["#16424C", "#2B6CB0", "#2F855A", "#C05621", "#805AD5", "#718096", "#B7791F"];
