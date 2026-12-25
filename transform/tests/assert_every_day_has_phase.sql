-- Every closed day from the first day simcotools covers has an economy phase.
-- The open day is skipped: when the phase changes during it, the new phase is only
-- listed by simcotools later, and the row fills in on the next run.
select day from {{ ref('game_company_profile') }}
where economy_phase is null
  and not is_open_day
  and day >= (select min(day) from {{ ref('clean_simcotools_realm_days') }})
