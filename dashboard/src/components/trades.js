// One trades file (data/trades.parquet) serves Trading, Partners and Stores; these give each page its view.
export const contractsOf = (trades) => trades.filter((d) => d.channel === "contract")
  .map((d) => ({...d, contract_value: d.amount, game_profit: d.profit, margin_on_cost: d.cost ? d.profit / d.cost : null}));
export const exchangeOf = (trades) => trades.filter((d) => d.channel === "exchange")
  .map((d) => ({...d, trade_value: d.amount, game_profit: d.profit}));
export const storeSalesOf = (trades) => trades.filter((d) => d.channel === "store")
  .map((d) => ({...d, units: d.quantity, revenue: d.amount, unit_cogs: d.unit_cost, cogs: d.cost, gross_profit: d.profit}));
