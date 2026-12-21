-- 0001: NDIS operations schema: workspace state, members and roles, participants data, accounts, access requests, RLS

set check_function_bodies = off;
set search_path = public, extensions;



--
-- Name: _default_admin_on_signup(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public._default_admin_on_signup() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if lower(new.email) = any (select lower(e) from unnest(public._default_admins()) e) then
    insert into public.members (user_id, role) values (new.id, 'admin')
    on conflict (user_id) do update set role = 'admin';
  end if;
  return new;
end $$;


--
-- Name: _default_admins(); Type: FUNCTION; Schema: public; Owner: -
--

-- Emails that become admin on sign-up. Set before the first admin signs up:
--   alter database postgres set app.default_admins = 'owner@example.com,second@example.com';
CREATE FUNCTION public._default_admins() RETURNS text[]
    LANGUAGE sql STABLE
    SET search_path TO ''
    AS $$ select coalesce(string_to_array(nullif(current_setting('app.default_admins', true), ''), ','), array[]::text[]); $$;


--
-- Name: _ensure_profile(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public._ensure_profile() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  insert into public.profiles (id, email, display_name)
  select u.id, u.email, split_part(u.email, '@', 1) from auth.users u where u.id = new.user_id
  on conflict (id) do nothing;
  return new;
end $$;


--
-- Name: _find_user(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public._find_user(p_login text) RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select coalesce(
    (select id from public.profiles
      where lower(username) = lower(trim(p_login)) or lower(email) = lower(trim(p_login)) limit 1),
    (select id from auth.users where lower(email) = lower(trim(p_login)) limit 1));
$$;


--
-- Name: delete_account(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.delete_account(p_user_id uuid) RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if p_user_id is null or not exists (select 1 from auth.users where id = p_user_id) then raise exception 'no account'; end if;
  if p_user_id = auth.uid() then raise exception 'you cannot delete your own account'; end if;
  if exists (select 1 from public.members where user_id = p_user_id and role = 'admin')
     and (select count(*) from public.members where role = 'admin') <= 1 then
    raise exception 'cannot delete the last admin';
  end if;
  begin
    update public.access_requests set reviewed_by = null where reviewed_by = p_user_id;
    delete from auth.users where id = p_user_id;
  exception when foreign_key_violation then
    return 'in_use';
  end;
  return 'deleted';
end $$;


--
-- Name: get_my_access(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_my_access() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select jsonb_build_object(
    'userId', u.id, 'email', u.email, 'username', p.username, 'displayName', p.display_name,
    'isActive', coalesce(p.is_active, true),
    'role', m.role,
    'isMember', m.user_id is not null and m.role <> 'customer' and coalesce(p.is_active, true))
    from auth.users u
    left join public.members m on m.user_id = u.id
    left join public.profiles p on p.id = u.id
   where u.id = auth.uid();
$$;


--
-- Name: is_admin(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_admin() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (select 1 from public.members m
                   join public.profiles p on p.id = m.user_id
                  where m.user_id = auth.uid() and m.role = 'admin' and p.is_active);
$$;


--
-- Name: is_member(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_member() RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (select 1 from public.members m
                   join public.profiles p on p.id = m.user_id
                  where m.user_id = auth.uid() and m.role <> 'customer' and p.is_active);
$$;


--
-- Name: list_access_requests(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.list_access_requests() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select case when public.is_admin() then
    coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'userId', r.user_id, 'email', r.email, 'username', r.username,
        'displayName', coalesce(r.full_name, r.username), 'requestedAt', r.requested_at)
        order by r.requested_at)
      from public.access_requests r
      where r.status = 'pending_review' and r.user_id is not null), '[]'::jsonb)
  else '[]'::jsonb end;
$$;


--
-- Name: list_members(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.list_members() RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  -- members, plus logins that have no access and no pending request (removed people, rejected sign-ups):
  -- role is null for those, so an admin can give access again or delete the login.
  select case when public.is_admin() then
    coalesce((select jsonb_agg(jsonb_build_object(
        'userId', p.id,
        'email', case when p.email like '%@users.noemail.invalid' then null else p.email end,
        'username', p.username, 'displayName', p.display_name,
        'role', m.role, 'isActive', p.is_active, 'lastSignIn', u.last_sign_in_at)
        order by coalesce(p.username, p.email))
      from public.profiles p
      left join public.members m on m.user_id = p.id
      left join auth.users u on u.id = p.id
      where m.user_id is not null
         or not exists (select 1 from public.access_requests r
                         where r.user_id = p.id and r.status = 'pending_review')), '[]'::jsonb)
  else '[]'::jsonb end;
$$;


--
-- Name: login_email(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.login_email(p_login text) RETURNS text
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select email from public.profiles
   where lower(username) = lower(trim(p_login)) and is_active limit 1;
$$;


--
-- Name: register_customer(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.register_customer() RETURNS text
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare v_email text; v_name text; v_username text; v_role text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;

  select role into v_role from public.members where user_id = auth.uid();
  if v_role is not null then return v_role; end if;                     -- already a member: nothing to do

  if exists (select 1 from public.access_requests
              where user_id = auth.uid() and status = 'pending_review') then
    raise exception 'a staff access request is already pending for this login';
  end if;

  select lower(u.email),
         coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
         nullif(trim(u.raw_user_meta_data->>'username_requested'), '')
    into v_email, v_name, v_username
    from auth.users u where u.id = auth.uid();
  if v_email like '%@users.noemail.invalid' then null; else v_username := null; end if;

  insert into public.profiles (id, email, username, display_name)
  select u.id, u.email, v_username, coalesce(nullif(trim(v_name), ''), v_username, split_part(u.email, '@', 1))
    from auth.users u where u.id = auth.uid()
  on conflict (id) do update
    set username = coalesce(public.profiles.username, excluded.username),
        display_name = coalesce(public.profiles.display_name, excluded.display_name);

  insert into public.members (user_id, role) values (auth.uid(), 'customer')
  on conflict (user_id) do nothing;
  return 'customer';
end $$;


--
-- Name: reject_access_request(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.reject_access_request(p_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  update public.access_requests
     set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now()
   where id = p_id and status = 'pending_review';
end $$;


--
-- Name: remove_member(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.remove_member(p_login text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare v_id uuid;
begin
  if auth.uid() is not null and not public.is_admin() then raise exception 'admin only'; end if;
  v_id := public._find_user(p_login);
  if v_id is null then raise exception 'no account %', p_login; end if;
  if exists (select 1 from public.members where user_id = v_id and role = 'admin')
     and (select count(*) from public.members where role = 'admin') <= 1 then
    raise exception 'cannot remove the last admin';
  end if;
  delete from public.members where user_id = v_id;
  -- reopen: an approved request would otherwise block the person from asking again
  update public.access_requests set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now()
   where user_id = v_id and status = 'approved';
end $$;


--
-- Name: request_access(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.request_access() RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare v_email text; v_name text; v_username text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select lower(u.email),
         coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name'),
         nullif(trim(u.raw_user_meta_data->>'username_requested'), '')
    into v_email, v_name, v_username
    from auth.users u where u.id = auth.uid();
  if v_email like '%@users.noemail.invalid' then v_email := null; else v_username := null; end if;

  insert into public.profiles (id, email, username, display_name)
  select u.id, u.email, v_username, coalesce(nullif(trim(v_name), ''), v_username, split_part(u.email, '@', 1))
    from auth.users u where u.id = auth.uid()
  on conflict (id) do update
    set username = coalesce(public.profiles.username, excluded.username),
        display_name = coalesce(public.profiles.display_name, excluded.display_name);

  insert into public.access_requests (user_id, email, full_name, username, requested_at, status, reviewed_by, reviewed_at)
  values (auth.uid(), v_email, v_name, v_username, now(), 'pending_review', null, null)
  on conflict (user_id) where user_id is not null do update
    set email = excluded.email, full_name = excluded.full_name, username = excluded.username,
        requested_at = now(), status = 'pending_review', reviewed_by = null, reviewed_at = null
    where public.access_requests.status <> 'approved';
end $$;


--
-- Name: set_member(text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_member(p_login text, p_role text DEFAULT 'staff'::text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare v_id uuid;
begin
  if auth.uid() is not null and not public.is_admin() then raise exception 'admin only'; end if;
  if p_role not in ('admin','manager','finance','compliance','staff','customer') then raise exception 'invalid role %', p_role; end if;
  v_id := public._find_user(p_login);
  if v_id is null then raise exception 'no account % (they must sign in or sign up once first)', p_login; end if;
  if p_role <> 'admin' and exists (select 1 from public.members where user_id = v_id and role = 'admin')
     and (select count(*) from public.members where role = 'admin') <= 1 then
    raise exception 'cannot demote the last admin';
  end if;
  insert into public.members (user_id, role) values (v_id, p_role)
  on conflict (user_id) do update set role = excluded.role;
  update public.access_requests
     set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now()
   where user_id = v_id and status = 'pending_review';
end $$;


--
-- Name: update_member(uuid, text, boolean); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_member(p_user_id uuid, p_display_name text DEFAULT NULL::text, p_active boolean DEFAULT NULL::boolean) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not public.is_admin() then raise exception 'admin only'; end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then raise exception 'no account'; end if;
  if p_active is false then
    if p_user_id = auth.uid() then raise exception 'you cannot deactivate your own account'; end if;
    if exists (select 1 from public.members where user_id = p_user_id and role = 'admin')
       and (select count(*) from public.members m join public.profiles p on p.id = m.user_id
             where m.role = 'admin' and p.is_active and m.user_id <> p_user_id) = 0 then
      raise exception 'cannot deactivate the last admin';
    end if;
  end if;
  update public.profiles
     set display_name = coalesce(nullif(trim(p_display_name), ''), display_name),
         is_active    = coalesce(p_active, is_active)
   where id = p_user_id;
end $$;


--
-- Name: username_available(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.username_available(p_username text) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select not (exists (select 1 from public.profiles where lower(username) = lower(trim(p_username)))
           or exists (select 1 from public.access_requests
                       where status = 'pending_review' and lower(username) = lower(trim(p_username))));
$$;




--
-- Name: access_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.access_requests (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    email text,
    full_name text,
    username text,
    requested_at timestamp with time zone DEFAULT now() NOT NULL,
    status text DEFAULT 'pending_review'::text NOT NULL,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    CONSTRAINT access_requests_status_check CHECK ((status = ANY (ARRAY['pending_review'::text, 'approved'::text, 'rejected'::text])))
);


--
-- Name: app_state; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.app_state (
    workspace text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_by uuid
);


--
-- Name: audit_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_log (
    id bigint NOT NULL,
    workspace text NOT NULL,
    category text NOT NULL,
    action text NOT NULL,
    message text,
    at timestamp with time zone DEFAULT now() NOT NULL,
    actor uuid
);


--
-- Name: audit_log_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.audit_log_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: audit_log_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.audit_log_id_seq OWNED BY public.audit_log.id;


--
-- Name: client_errors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.client_errors (
    id bigint NOT NULL,
    workspace text NOT NULL,
    app_key text,
    at timestamp with time zone DEFAULT now() NOT NULL,
    actor uuid,
    name text,
    message text,
    stack text,
    fingerprint text,
    url text,
    route text,
    version text,
    language text,
    user_agent text
);


--
-- Name: client_errors_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.client_errors_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: client_errors_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.client_errors_id_seq OWNED BY public.client_errors.id;


--
-- Name: members; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.members (
    user_id uuid NOT NULL,
    role text DEFAULT 'staff'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT members_role_check CHECK ((role = ANY (ARRAY['admin'::text, 'manager'::text, 'finance'::text, 'compliance'::text, 'staff'::text, 'customer'::text])))
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    email text,
    username text,
    display_name text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: audit_log id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log ALTER COLUMN id SET DEFAULT nextval('public.audit_log_id_seq'::regclass);


--
-- Name: client_errors id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.client_errors ALTER COLUMN id SET DEFAULT nextval('public.client_errors_id_seq'::regclass);


--
-- Name: access_requests access_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.access_requests
    ADD CONSTRAINT access_requests_pkey PRIMARY KEY (id);


--
-- Name: app_state app_state_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_state
    ADD CONSTRAINT app_state_pkey PRIMARY KEY (workspace);


--
-- Name: audit_log audit_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_pkey PRIMARY KEY (id);


--
-- Name: client_errors client_errors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.client_errors
    ADD CONSTRAINT client_errors_pkey PRIMARY KEY (id);


--
-- Name: members members_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.members
    ADD CONSTRAINT members_pkey PRIMARY KEY (user_id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: access_requests_user_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX access_requests_user_uq ON public.access_requests USING btree (user_id) WHERE (user_id IS NOT NULL);


--
-- Name: audit_log_workspace_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX audit_log_workspace_at_idx ON public.audit_log USING btree (workspace, at DESC);


--
-- Name: client_errors_workspace_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX client_errors_workspace_at_idx ON public.client_errors USING btree (workspace, at DESC);


--
-- Name: profiles_username_uq; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX profiles_username_uq ON public.profiles USING btree (lower(username)) WHERE (username IS NOT NULL);


--
-- Name: members members_ensure_profile; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER members_ensure_profile BEFORE INSERT ON public.members FOR EACH ROW EXECUTE FUNCTION public._ensure_profile();


--
-- Name: access_requests access_requests_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.access_requests
    ADD CONSTRAINT access_requests_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: access_requests access_requests_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.access_requests
    ADD CONSTRAINT access_requests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: app_state app_state_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.app_state
    ADD CONSTRAINT app_state_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id);


--
-- Name: audit_log audit_log_actor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_log
    ADD CONSTRAINT audit_log_actor_fkey FOREIGN KEY (actor) REFERENCES auth.users(id);


--
-- Name: client_errors client_errors_actor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.client_errors
    ADD CONSTRAINT client_errors_actor_fkey FOREIGN KEY (actor) REFERENCES auth.users(id);


--
-- Name: members members_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.members
    ADD CONSTRAINT members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: access_requests; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.access_requests ENABLE ROW LEVEL SECURITY;

--
-- Name: app_state; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.app_state ENABLE ROW LEVEL SECURITY;

--
-- Name: app_state app_state_del; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY app_state_del ON public.app_state FOR DELETE TO authenticated USING (public.is_admin());


--
-- Name: app_state app_state_ins; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY app_state_ins ON public.app_state FOR INSERT TO authenticated WITH CHECK (public.is_member());


--
-- Name: app_state app_state_sel; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY app_state_sel ON public.app_state FOR SELECT TO authenticated USING (public.is_member());


--
-- Name: app_state app_state_upd; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY app_state_upd ON public.app_state FOR UPDATE TO authenticated USING (public.is_member()) WITH CHECK (public.is_member());


--
-- Name: audit_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;

--
-- Name: audit_log audit_log_del; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY audit_log_del ON public.audit_log FOR DELETE TO authenticated USING (public.is_admin());


--
-- Name: audit_log audit_log_ins; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY audit_log_ins ON public.audit_log FOR INSERT TO authenticated WITH CHECK (public.is_member());


--
-- Name: audit_log audit_log_sel; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY audit_log_sel ON public.audit_log FOR SELECT TO authenticated USING (public.is_member());


--
-- Name: audit_log audit_log_upd; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY audit_log_upd ON public.audit_log FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());


--
-- Name: client_errors; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.client_errors ENABLE ROW LEVEL SECURITY;

--
-- Name: client_errors client_errors_del; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY client_errors_del ON public.client_errors FOR DELETE TO authenticated USING (public.is_admin());


--
-- Name: client_errors client_errors_ins; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY client_errors_ins ON public.client_errors FOR INSERT TO authenticated WITH CHECK (public.is_member());


--
-- Name: client_errors client_errors_sel; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY client_errors_sel ON public.client_errors FOR SELECT TO authenticated USING (public.is_admin());


--
-- Name: client_errors client_errors_upd; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY client_errors_upd ON public.client_errors FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());


--
-- Name: members; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--



--
-- Name: FUNCTION _default_admin_on_signup(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public._default_admin_on_signup() FROM PUBLIC;


--
-- Name: FUNCTION _default_admins(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public._default_admins() FROM PUBLIC;


--
-- Name: FUNCTION _ensure_profile(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public._ensure_profile() FROM PUBLIC;


--
-- Name: FUNCTION _find_user(p_login text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public._find_user(p_login text) FROM PUBLIC;


--
-- Name: FUNCTION delete_account(p_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.delete_account(p_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.delete_account(p_user_id uuid) TO authenticated;


--
-- Name: FUNCTION get_my_access(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.get_my_access() FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_my_access() TO authenticated;


--
-- Name: FUNCTION is_admin(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_admin() TO authenticated;


--
-- Name: FUNCTION is_member(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.is_member() FROM PUBLIC;
GRANT ALL ON FUNCTION public.is_member() TO authenticated;


--
-- Name: FUNCTION list_access_requests(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.list_access_requests() FROM PUBLIC;
GRANT ALL ON FUNCTION public.list_access_requests() TO authenticated;


--
-- Name: FUNCTION list_members(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.list_members() FROM PUBLIC;
GRANT ALL ON FUNCTION public.list_members() TO authenticated;


--
-- Name: FUNCTION login_email(p_login text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.login_email(p_login text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.login_email(p_login text) TO anon;
GRANT ALL ON FUNCTION public.login_email(p_login text) TO authenticated;


--
-- Name: FUNCTION register_customer(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.register_customer() FROM PUBLIC;
GRANT ALL ON FUNCTION public.register_customer() TO authenticated;


--
-- Name: FUNCTION reject_access_request(p_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.reject_access_request(p_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.reject_access_request(p_id uuid) TO authenticated;


--
-- Name: FUNCTION remove_member(p_login text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.remove_member(p_login text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.remove_member(p_login text) TO authenticated;


--
-- Name: FUNCTION request_access(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.request_access() FROM PUBLIC;
GRANT ALL ON FUNCTION public.request_access() TO authenticated;


--
-- Name: FUNCTION set_member(p_login text, p_role text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.set_member(p_login text, p_role text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.set_member(p_login text, p_role text) TO authenticated;


--
-- Name: FUNCTION update_member(p_user_id uuid, p_display_name text, p_active boolean); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.update_member(p_user_id uuid, p_display_name text, p_active boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION public.update_member(p_user_id uuid, p_display_name text, p_active boolean) TO authenticated;


--
-- Name: FUNCTION username_available(p_username text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.username_available(p_username text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.username_available(p_username text) TO anon;
GRANT ALL ON FUNCTION public.username_available(p_username text) TO authenticated;


--
-- Name: TABLE app_state; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.app_state TO authenticated;


--
-- Name: TABLE audit_log; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.audit_log TO authenticated;


--
-- Name: SEQUENCE audit_log_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,USAGE ON SEQUENCE public.audit_log_id_seq TO authenticated;


--
-- Name: TABLE client_errors; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,INSERT,DELETE,UPDATE ON TABLE public.client_errors TO authenticated;


--
-- Name: SEQUENCE client_errors_id_seq; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,USAGE ON SEQUENCE public.client_errors_id_seq TO authenticated;


--
-- PostgreSQL database dump complete
--


