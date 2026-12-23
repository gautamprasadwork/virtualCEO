import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
-- the product catalogue with its recipe written out, e.g. "12 x Water"
select p.product_name, p.product_name as resource_name, p.sector,
       coalesce((select string_agg(rtrim(rtrim(cast(r.quantity_per_unit as varchar), '0'), '.') || ' x ' || r.input_name, ', '
                                   order by r.quantity_per_unit desc)
                 from (select unnest(p.recipe, recursive := true)) r), '') as recipe,
       p.made_in, p.sold_in, p.units_per_hour_level1, p.transport_per_unit, p.is_exchange_tradable,
       coalesce(p.retail_season, p.production_season, '') as season
from game.products p
""")
