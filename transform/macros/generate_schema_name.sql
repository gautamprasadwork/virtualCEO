{# Use the custom schema name as-is (clean, core, reporting) instead of main_clean. #}
{% macro generate_schema_name(custom_schema_name, node) -%}
  {{ custom_schema_name if custom_schema_name else target.schema }}
{%- endmacro %}
