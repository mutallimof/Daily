-- 0021_lower_ai_limits.sql
-- Lower daily AI limits per account, so the free quotas of the AI providers last for everyone.
-- One chat message can use a few model calls (the coach reads and edits your plan with tools).
-- Change the numbers here and run this file again to tune them. Safe to run again.

CREATE OR REPLACE FUNCTION public.ai_daily_limit(p_kind text, p_anonymous boolean) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN p_anonymous THEN CASE p_kind WHEN 'plan' THEN 1 ELSE 3 END
    ELSE CASE p_kind
      WHEN 'gym_chat' THEN 25
      WHEN 'cook_chat' THEN 25
      WHEN 'plan' THEN 3
      WHEN 'receipt' THEN 20
      ELSE 15
    END
  END
$$;
