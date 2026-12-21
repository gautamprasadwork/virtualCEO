-- One row per day and building type in building_counts, and per day and building in buildings.
select day, building_type_id from {{ ref('game_building_counts') }}
group by day, building_type_id having count(*) > 1
union all
select day, building_id from {{ ref('game_buildings') }}
group by day, building_id having count(*) > 1
