{{ config(alias='products', materialized='table') }}
-- Grain: one product in the game (the full catalogue, traded or not).
-- Catalogue facts come from the game's static web files (pipeline/extract_catalogue.mjs).
select
    resource_id                 as product_id,
    resource_name               as product_name,
    sector,
    made_in_building_type_id,
    sold_in_building_type_id,
    units_per_hour_level1,
    transport_per_unit,
    is_exchange_tradable,
    is_research,
    production_season,
    retail_season
from {{ ref('lookup_products') }}
