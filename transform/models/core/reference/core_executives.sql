{{ config(alias='executives') }}
select executive_id, executive_name, min(role_start) as first_role_start,
       arg_max(role, snapshot_date) as current_role
from {{ ref('clean_executives') }} group by all
