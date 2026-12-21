import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
select p.product_name, p.product_name as resource_name, p.sector,
       coalesce(string_agg(rtrim(rtrim(cast(pi.quantity_per_unit as varchar), '0'), '.') || ' x ' || i.product_name, ', ' order by pi.quantity_per_unit desc), '') as recipe,
       m.building_type_name as made_in, s.building_type_name as sold_in,
       p.units_per_hour_level1, p.transport_per_unit, p.is_exchange_tradable,
       coalesce(p.retail_season, p.production_season, '') as season
from game.products p
left join game.product_inputs pi using (product_id)
left join game.products i on i.product_id = pi.input_product_id
left join game.building_types m on m.building_type_id = p.made_in_building_type_id
left join game.building_types s on s.building_type_id = p.sold_in_building_type_id
group by all
""")
