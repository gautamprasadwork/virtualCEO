{{ config(alias='collector_runs') }}
-- One row per collector upload folder (data/raw/<date>/): when the collector ran and the game day
-- it ran in. Snapshots (company, employees, buildings, warehouse) are filed under that game day.
-- If the collector ran twice in one game day, only the later upload is kept (is_kept).
with folders as (
    select distinct file_date from {{ source('raw', 'file_log') }}
    where file_name not like 'simcotools%'
), profile as (
    select _file_date as file_date, max((payload->>'collected_at')::timestamptz) as collected_at
    from {{ source('raw', 'company_profile') }} group by 1
), ledger as (   -- fallback: the time in the ledger file name (account_history_HHMMSS.csv, UTC)
    select file_date,
           max(timezone('UTC', file_date::timestamp
               + to_seconds(regexp_extract(file_name, '_(\d{2})(\d{2})(\d{2})\.csv$', 1)::integer * 3600
                          + regexp_extract(file_name, '_(\d{2})(\d{2})(\d{2})\.csv$', 2)::integer * 60
                          + regexp_extract(file_name, '_(\d{2})(\d{2})(\d{2})\.csv$', 3)::integer))) as collected_at
    from {{ source('raw', 'file_log') }}
    where regexp_matches(file_name, '^account_history_\d{6}\.csv$')
    group by 1
), runs as (
    select f.file_date, coalesce(p.collected_at, l.collected_at) as collected_at
    from folders f
    left join profile p using (file_date)
    left join ledger l using (file_date)
), dated as (
    select file_date, collected_at,
           -- no time known: the collector runs after the books close, so the day after the folder date
           coalesce({{ game_day('collected_at') }}, file_date + 1) as game_day
    from runs
)
select *,
       row_number() over (partition by game_day order by collected_at desc nulls last, file_date desc) = 1 as is_kept
from dated
