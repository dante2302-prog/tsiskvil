CREATE TABLE public.rate_limits (key text NOT NULL, window_start timestamptz NOT NULL, count integer NOT NULL DEFAULT 1, PRIMARY KEY (key, window_start));
GRANT ALL ON public.rate_limits TO service_role;
REVOKE ALL ON public.rate_limits FROM anon, authenticated;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;
CREATE INDEX rate_limits_cleanup_idx ON public.rate_limits(window_start);
CREATE OR REPLACE FUNCTION public.check_rate_limit(p_key text, p_max integer, p_window_seconds integer) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_start timestamptz; v_count integer;
BEGIN
 IF p_key IS NULL OR length(p_key) NOT BETWEEN 1 AND 512 OR p_max NOT BETWEEN 1 AND 1000000 OR p_window_seconds NOT BETWEEN 1 AND 86400 THEN RAISE EXCEPTION 'Invalid rate limit configuration'; END IF;
 v_start := to_timestamp(floor(extract(epoch FROM clock_timestamp()) / p_window_seconds) * p_window_seconds);
 INSERT INTO public.rate_limits AS rl(key, window_start, count) VALUES(p_key,v_start,1)
 ON CONFLICT(key,window_start) DO UPDATE SET count = LEAST(rl.count + 1, 1000001) RETURNING count INTO v_count;
 RETURN jsonb_build_object('allowed',v_count <= p_max,'remaining',greatest(p_max-v_count,0),'resetTime',extract(epoch FROM (v_start + make_interval(secs => p_window_seconds))) * 1000);
END; $$;
REVOKE ALL ON FUNCTION public.check_rate_limit(text,integer,integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text,integer,integer) TO service_role;
ALTER TABLE public.enterprise_inquiries ADD CONSTRAINT enterprise_inquiry_text_lengths CHECK (char_length(company_name)<=255 AND char_length(contact_person)<=255 AND char_length(email)<=255 AND char_length(phone)<=50 AND char_length(employee_count)<=20 AND char_length(message)<=2000 AND char_length(status)<=40) NOT VALID;
ALTER TABLE public.pricing_inquiries ADD CONSTRAINT pricing_inquiry_text_lengths CHECK (char_length(company_name)<=200 AND char_length(contact_person)<=120 AND char_length(contact_position)<=120 AND char_length(email)<=255 AND char_length(phone)<=40 AND char_length(website)<=255 AND char_length(industry)<=120 AND char_length(country)<=80 AND char_length(current_hr_system)<=200 AND char_length(special_requirements)<=2000 AND char_length(additional_notes)<=2000 AND char_length(internal_notes)<=2000 AND char_length(timeline)<=80 AND char_length(budget_range)<=80 AND char_length(hosting_preference)<=80 AND char_length(status)<=40 AND cardinality(modules_needed)<=30 AND cardinality(integrations_needed)<=30 AND char_length(array_to_string(modules_needed,','))<=6000 AND char_length(array_to_string(integrations_needed,','))<=6000) NOT VALID;
DROP POLICY "Anyone can submit enterprise inquiry" ON public.enterprise_inquiries;
DROP POLICY "Anyone can submit pricing inquiry" ON public.pricing_inquiries;
REVOKE INSERT ON public.enterprise_inquiries, public.pricing_inquiries FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.enterprise_inquiries, public.pricing_inquiries TO service_role;