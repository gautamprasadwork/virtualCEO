-- The game and simcotools number the leaderboard one apart (simcotools = game + 1) on every day both have.
-- company_days relies on this to give one consistent rank series; if it ever changes, this fails.
select h.report_day, h.company_rank, s.company_rank as simcotools_rank
from {{ ref('clean_company_history') }} h
join {{ ref('clean_simcotools_company_history') }} s on s.day = h.report_day
where s.company_rank - h.company_rank <> 1
