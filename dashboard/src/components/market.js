// Your prices next to the exchange's average (VWAP) for the same product, quality and day.
import * as d3 from "npm:d3";

/** Group trades by product, quality, channel and side; compare your average price with the market's. */
export function vsMarket(rows) {
  const priced = rows.filter((d) => d.market_value != null && d.quantity > 0);
  return d3.rollups(priced, (v) => {
    const units = d3.sum(v, (d) => d.quantity), amount = d3.sum(v, (d) => d.amount), market = d3.sum(v, (d) => d.market_value);
    return {resource_name: v[0].resource_name, sector: v[0].sector, quality: v[0].quality, channel: v[0].channel, side: v[0].side,
      trades: v.length, units, your_price: amount / units, market_price: market / units, diff: amount / market - 1,
      // money better (+) or worse (−) than trading at the market average: selling higher or buying lower is better
      vs_market: v[0].side === "buy" ? market - amount : amount - market};
  }, (d) => `${d.resource_name}|${d.quality}|${d.channel}|${d.side}`).map(([, o]) => o);
}

export const VS_HEADER = {resource_name: "Product", quality: "Q", channel: "Where", side: "Side", trades: "Trades", units: "Units",
  your_price: "Your price", market_price: "Exchange VWAP", diff: "vs exchange", vs_market: "Gain vs exchange"};
