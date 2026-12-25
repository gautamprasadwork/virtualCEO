import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "loaders"))
from export import emit

emit("""
-- what we have for each closed game day: a missing snapshot means the collector did not run during
-- that game day (snapshots are filed under the game day the collector ran in). Money and statements fill in later (the ledger and 30-day statements are re-read);
-- warehouse stock and employees are snapshots and cannot be rebuilt.
with d as (select day from game.company_profile
           where not is_open_day and day >= (select min(game_day) from clean.collector_runs)),
led as (select day, count(*) n from game.trade group by 1),
stk as (select distinct day from game.stock),
emp as (select distinct day from game.employees),
fil as (select distinct game_day as day from clean.collector_runs)
select d.day as report_day,
       coalesce(led.n, 0)                        as ledger_rows,
       p.sales is not null                       as has_statements,
       p.company_value is not null               as has_value,
       stk.day is not null                       as has_stock,
       emp.day is not null                       as has_employees,
       fil.day is not null                       as collector_ran
from d
left join game.company_profile p using (day)
left join led using (day)
left join stk using (day)
left join emp using (day)
left join fil using (day)
order by 1
""")
