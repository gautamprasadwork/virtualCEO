select *, all_income + all_expenses as net_cash_change from {{ ref('clean_cash_flow_statement') }}
