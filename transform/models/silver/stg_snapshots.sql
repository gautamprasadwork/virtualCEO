-- Game-day boundaries: the game closes its books once a day (~01:10 UTC).
-- Every statement row timestamp is one boundary; report_date = the day the books closed.
with ts as (
    select distinct "timestamp"::timestamptz as snapshot_ts from {{ source('bronze','balance_sheet') }}
    union
    select distinct "timestamp"::timestamptz from {{ source('bronze','income_statement') }}
)
select
    snapshot_ts,
    cast(timezone('UTC', snapshot_ts) as date) as report_date,
    lag(snapshot_ts) over (order by snapshot_ts) as period_start_ts
from ts
