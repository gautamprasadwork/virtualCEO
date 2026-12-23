{{ config(alias='products', materialized='table') }}
-- Grain: one product in the game (the full catalogue, not only what you deal in).
-- The recipe is the same for every quality, so it is stored once per product, as a list:
--   recipe = [{input_product_id, input_name, quantity_per_unit}, ...]  (empty for raw materials)
-- made_in / sold_in name the building types; all of it comes from the game's public files.
with recipe as (
    select i.product_id,
           list({'input_product_id': i.input_product_id, 'input_name': p.product_name,
                 'quantity_per_unit': i.quantity_per_unit::double} order by i.input_product_id) as recipe
    from {{ ref('lookup_product_inputs') }} i
    join {{ ref('lookup_products') }} p on p.product_id = i.input_product_id
    group by 1
)
select
    p.product_id, p.product_name, p.sector,
    coalesce(r.recipe, []) as recipe,
    mb.building_type_name as made_in,
    sb.building_type_name as sold_in,
    p.units_per_hour_level1, p.transport_per_unit, p.is_exchange_tradable, p.is_research,
    p.production_season, p.retail_season
from {{ ref('lookup_products') }} p
left join recipe r using (product_id)
left join {{ ref('lookup_building_types') }} mb on mb.building_type_id = p.made_in_building_type_id
left join {{ ref('lookup_building_types') }} sb on sb.building_type_id = p.sold_in_building_type_id
