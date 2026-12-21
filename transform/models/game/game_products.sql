{{ config(alias='products', materialized='table') }}
-- Grain: one product in the game (the full list, traded or not).
select resource_id as product_id, resource_name as product_name, sector
from {{ ref('lookup_products') }}
