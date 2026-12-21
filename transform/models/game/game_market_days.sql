{{ config(alias='market_days', materialized='table') }}
-- Grain: one product at one quality on the exchange on one day (public data from simcotools.com).
-- Prices use the same money unit as the ledger.
select day, product_id, quality,
       open_price::decimal(18, 3) as open_price, high_price::decimal(18, 3) as high_price,
       low_price::decimal(18, 3) as low_price, close_price::decimal(18, 3) as close_price,
       volume, vwap::decimal(18, 3) as vwap
from {{ ref('clean_simcotools_market') }}
