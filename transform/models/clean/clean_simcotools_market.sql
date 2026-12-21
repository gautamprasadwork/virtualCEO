{{ config(alias='simcotools_market') }}
-- Daily exchange candles; a day fetched again later (overlap) keeps the newest copy.
select * exclude (rn) from (
    select (payload->>'day')::date as day, (payload->>'product_id')::integer as product_id,
           (payload->>'quality')::integer as quality,
           (payload->>'open')::double as open_price, (payload->>'high')::double as high_price,
           (payload->>'low')::double as low_price, (payload->>'close')::double as close_price,
           (payload->>'volume')::bigint as volume, (payload->>'vwap')::double as vwap,
           row_number() over (partition by payload->>'day', payload->>'product_id', payload->>'quality'
                              order by payload->>'fetched_at' desc, _file_date desc) rn
    from {{ source('raw', 'simcotools_market') }}
) where rn = 1
