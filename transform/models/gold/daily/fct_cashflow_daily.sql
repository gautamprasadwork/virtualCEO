select *, all_income + all_expenses as net_cash_change from {{ ref('stg_cashflow_statement') }}
