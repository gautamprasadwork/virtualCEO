{{ config(alias='product_inputs', materialized='table') }}
-- Grain: one input needed to make one unit of a product (the game's recipe).
select product_id, input_product_id, quantity_per_unit
from {{ ref('lookup_product_inputs') }}
