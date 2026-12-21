{{ config(alias='building_upgrades', materialized='view') }}
-- Grain: one finished construction or upgrade. The game logs the KIND of building, not which one.
select m.transaction_id, m.time, m.day, m.building_type_id, m.building_name, m.building_level as level, m.description
from {{ ref('game_money_movements') }} m
where m.movement_type = 'upgrade'
