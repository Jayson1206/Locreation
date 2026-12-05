-- Private source and reviewed proposals. Public content remains a separate projection.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated, service_role;
create table private.tour_authoring_contexts (
 tour_id uuid primary key references public.tours(id) on delete cascade,
 revision bigint not null check(revision>0), context jsonb not null
);
create table private.tour_ai_proposals (
 tour_id uuid primary key references public.tours(id) on delete cascade,
 id uuid not null unique, version bigint not null check(version>0), request_id uuid not null,
 data jsonb not null check(pg_column_size(data)<=250000)
);
create table private.tour_ai_requests (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id),
 tour_id uuid not null references public.tours(id) on delete cascade, preparation_id uuid not null,
 draft_revision bigint not null, context_revision bigint not null,
 expected_proposal_id uuid, expected_proposal_version bigint, scope jsonb not null,
 input_fingerprint text not null check(input_fingerprint ~ '^[a-f0-9]{64}$'),
 checkpoint_ids uuid[] not null, target_keys text[] not null,
 status text not null default 'prepared' check(status in ('prepared','running','completed','failed','applied','dismissed','replaced')),
 created_at timestamptz not null default clock_timestamp(), expires_at timestamptz not null default clock_timestamp()+interval '24 hours',
 lease_until timestamptz not null default clock_timestamp()+interval '120 seconds',
 proposal_id uuid, error_code text, input_tokens bigint, output_tokens bigint,
 unique(owner_id,preparation_id)
);
create index ai_requests_owner_active on private.tour_ai_requests(owner_id,status,lease_until);
create index ai_requests_expiry on private.tour_ai_requests(expires_at);
create table private.ai_usage_counters (key text primary key, used integer not null default 0 check(used>=0), expires_at timestamptz not null);
create table private.tour_ai_apply_receipts (
 apply_operation_id uuid primary key, owner_id uuid not null references auth.users(id),
 tour_id uuid not null references public.tours(id) on delete cascade, proposal_id uuid not null,
 apply_fingerprint text not null, applied_revision bigint not null, applied_context_revision bigint not null,
 expires_at timestamptz not null default clock_timestamp()+interval '24 hours'
);
create index ai_apply_receipts_expiry on private.tour_ai_apply_receipts(expires_at);
alter table private.tour_ai_apply_receipts enable row level security;
alter table private.tour_authoring_contexts enable row level security;
alter table private.tour_ai_proposals enable row level security;
alter table private.tour_ai_requests enable row level security;
alter table private.ai_usage_counters enable row level security;
revoke all on all tables in schema private from public,anon,authenticated,service_role;

create function private.empty_authoring_context() returns jsonb language sql immutable set search_path='' as $$
 select '{"brief":"","audience":"","learningGoal":"","durationMinutes":null,"tone":"","checkpoints":{}}'::jsonb
$$;
create function private.validate_authoring_context(p_context jsonb,p_content jsonb)
returns void language plpgsql set search_path='' as $$
declare k text; entry record; note jsonb; maximum integer;
begin
 if jsonb_typeof(p_context) is distinct from 'object' or not(p_context ?& array['brief','audience','learningGoal','durationMinutes','tone','checkpoints']) or
 p_context-array['brief','audience','learningGoal','durationMinutes','tone','checkpoints']<>'{}'::jsonb then raise exception 'invalid_authoring_context' using errcode='22023'; end if;
 foreach k in array array['brief','audience','learningGoal','tone'] loop
  maximum=case k when 'brief' then 4000 when 'learningGoal' then 1000 else 200 end;
  if jsonb_typeof(p_context->k) is distinct from 'string' or char_length(p_context->>k)>maximum then raise exception 'invalid_authoring_context' using errcode='22023'; end if;
 end loop;
 if p_context->'durationMinutes'<>'null'::jsonb then
  if jsonb_typeof(p_context->'durationMinutes') is distinct from 'number' then raise exception 'invalid_authoring_context' using errcode='22023'; end if;
  if (p_context->>'durationMinutes')::numeric not between 1 and 1440 or trunc((p_context->>'durationMinutes')::numeric)<>(p_context->>'durationMinutes')::numeric then raise exception 'invalid_authoring_context' using errcode='22023'; end if;
 end if;
 if jsonb_typeof(p_context->'checkpoints') is distinct from 'object' or (select count(*) from jsonb_object_keys(p_context->'checkpoints'))>100 then raise exception 'invalid_authoring_context' using errcode='22023'; end if;
 for entry in select * from jsonb_each(p_context->'checkpoints') loop
  if not exists(select 1 from jsonb_array_elements(p_content->'checkpoints') c where c->>'id'=entry.key) then raise exception 'invalid_authoring_context' using errcode='22023'; end if;
  note=entry.value;
  if jsonb_typeof(note) is distinct from 'object' or not(note ?& array['placeLabel','notes','aiPhotoIds']) or note-array['placeLabel','notes','aiPhotoIds']<>'{}'::jsonb or
   jsonb_typeof(note->'placeLabel') is distinct from 'string' or char_length(note->>'placeLabel')>160 or
   jsonb_typeof(note->'notes') is distinct from 'string' or char_length(note->>'notes')>2000 or
   jsonb_typeof(note->'aiPhotoIds') is distinct from 'array' or jsonb_array_length(note->'aiPhotoIds')>5 then raise exception 'invalid_authoring_context' using errcode='22023'; end if;
  if (select count(*)<>count(distinct value) from jsonb_array_elements(note->'aiPhotoIds')) or exists(
   select 1 from jsonb_array_elements(note->'aiPhotoIds') a where jsonb_typeof(a) is distinct from 'string' or not exists(
    select 1 from jsonb_array_elements(p_content->'checkpoints') c, jsonb_array_elements(c->'photos') photo where c->>'id'=entry.key and photo->'assetId'=a
   )) then raise exception 'invalid_authoring_context' using errcode='22023'; end if;
 end loop;
end $$;
create function private.prune_authoring_context(p_context jsonb,p_content jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare c jsonb; note jsonb; entries jsonb='{}'; photos jsonb;
begin
 for c in select value from jsonb_array_elements(p_content->'checkpoints') loop
  note=p_context->'checkpoints'->(c->>'id');
  if note is not null then
   select coalesce(jsonb_agg(a.value order by a.ordinality),'[]'::jsonb) into photos
   from jsonb_array_elements(note->'aiPhotoIds') with ordinality a(value,ordinality)
   where exists(select 1 from jsonb_array_elements(c->'photos') photo where photo->'assetId'=a.value);
   entries=entries||jsonb_build_object(c->>'id',jsonb_set(note,'{aiPhotoIds}',photos));
  end if;
 end loop;
 return jsonb_set(p_context,'{checkpoints}',entries);
end $$;
create function private.authoring_bundle(p_id uuid,p_owner_id uuid)
returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('draft',jsonb_build_object('id',t.id,'revision',t.revision,'updatedAt',t.updated_at,'content',public._tour_content(t.id)),
 'context',coalesce(c.context,private.empty_authoring_context()),'contextRevision',coalesce(c.revision,0))
 from public.tours t left join private.tour_authoring_contexts c on c.tour_id=t.id where t.id=p_id and t.owner_id=p_owner_id
$$;
create function private.set_tour_content(p_id uuid,p_content jsonb)
returns void language plpgsql set search_path='' as $$
declare c jsonb; pos integer=0;
begin
 perform public._validate_tour_content(p_content,false);
 perform public._validate_media_references(p_id,p_content);
 if public._tour_content(p_id)=p_content then return; end if;
 delete from public.checkpoints where tour_id=p_id;
 for c in select value from jsonb_array_elements(p_content->'checkpoints') loop
  insert into public.checkpoints(id,tour_id,position,title,latitude,longitude,location_description,explanation,activity_prompt,photos)
  values((c->>'id')::uuid,p_id,pos,c->>'title',(c#>>'{coordinates,lat}')::double precision,(c#>>'{coordinates,lng}')::double precision,c->>'locationDescription',c->>'explanation',c->>'activityPrompt',c->'photos');
  pos=pos+1;
 end loop;
 update public.tours set title=p_content->>'title',introduction=p_content->>'introduction',revision=revision+1,updated_at=now() where id=p_id;
end $$;
create function public.get_authoring_bundle(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.tours where id=p_id and owner_id=auth.uid() for share;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 return private.authoring_bundle(p_id,auth.uid());
end $$;
create function public.save_authoring_bundle(p_id uuid,p_expected_revision bigint,p_expected_context_revision bigint,p_content jsonb,p_context jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.tours; current_context jsonb; source_revision bigint;
begin
 select * into t from public.tours where id=p_id and owner_id=auth.uid() for update;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 if t.revision is distinct from p_expected_revision then raise exception 'revision_conflict' using errcode='PT409'; end if;
 select context,revision into current_context,source_revision from private.tour_authoring_contexts where tour_id=p_id;
 source_revision=coalesce(source_revision,0); current_context=coalesce(current_context,private.empty_authoring_context());
 if source_revision is distinct from p_expected_context_revision then raise exception 'context_conflict' using errcode='PT409'; end if;
 perform private.validate_authoring_context(p_context,p_content);
 perform private.set_tour_content(p_id,p_content);
 if current_context<>p_context then
  insert into private.tour_authoring_contexts(tour_id,revision,context) values(p_id,source_revision+1,p_context)
  on conflict(tour_id) do update set revision=excluded.revision,context=excluded.context;
 end if;
 return private.authoring_bundle(p_id,auth.uid());
end $$;
create or replace function public.save_tour(p_id uuid,p_expected_revision bigint,p_content jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.tours; current_context jsonb; cleaned jsonb;
begin
 select * into t from public.tours where id=p_id and owner_id=auth.uid() for update;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 if t.revision is distinct from p_expected_revision then raise exception 'revision_conflict' using errcode='PT409'; end if;
 perform private.set_tour_content(p_id,p_content);
 select context into current_context from private.tour_authoring_contexts where tour_id=p_id;
 if current_context is not null then
  cleaned=private.prune_authoring_context(current_context,p_content);
  if cleaned<>current_context then update private.tour_authoring_contexts set context=cleaned,revision=revision+1 where tour_id=p_id; end if;
 end if;
 return public.get_draft(p_id);
end $$;
create function public.get_ai_proposal(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.tours where id=p_id and owner_id=auth.uid() for share;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 return (select data from private.tour_ai_proposals where tour_id=p_id);
end $$;
revoke all on all functions in schema private from public,anon,authenticated,service_role;
revoke all on function public.get_authoring_bundle(uuid),public.save_authoring_bundle(uuid,bigint,bigint,jsonb,jsonb),public.get_ai_proposal(uuid) from public,anon,authenticated;
grant execute on function public.get_authoring_bundle(uuid),public.save_authoring_bundle(uuid,bigint,bigint,jsonb,jsonb),public.get_ai_proposal(uuid) to authenticated;

create function private.ai_target_keys(p_content jsonb,p_scope jsonb) returns text[] language plpgsql set search_path='' as $$
declare all_keys text[]=array['tour:title','tour:introduction']; chosen text[]='{}'; c jsonb; s jsonb; k text; key text;
begin
 for c in select value from jsonb_array_elements(p_content->'checkpoints') loop
  foreach k in array array['title','locationDescription','explanation','activityPrompt'] loop all_keys=array_append(all_keys,(c->>'id')||':'||k); end loop;
 end loop;
 if p_scope='{"kind":"whole"}'::jsonb then return all_keys; end if;
 if jsonb_typeof(p_scope) is distinct from 'object' or p_scope-array['kind','targets']<>'{}'::jsonb or p_scope->>'kind' is distinct from 'fields' or jsonb_typeof(p_scope->'targets') is distinct from 'array' or jsonb_array_length(p_scope->'targets') not between 1 and 42 then raise exception 'invalid_suggestion_scope' using errcode='22023'; end if;
 for s in select value from jsonb_array_elements(p_scope->'targets') loop
  if jsonb_typeof(s) is distinct from 'object' or not(s ?& array['checkpointId','field']) or s-array['checkpointId','field']<>'{}'::jsonb or jsonb_typeof(s->'field') is distinct from 'string' then raise exception 'invalid_suggestion_scope' using errcode='22023'; end if;
  key=coalesce(s->>'checkpointId','tour')||':'||(s->>'field');
  if not(key=any(all_keys)) or key=any(chosen) then raise exception 'invalid_suggestion_scope' using errcode='22023'; end if;
  chosen=array_append(chosen,key);
 end loop;
 return chosen;
end $$;
create function private.ai_text_key(p_suggestion jsonb) returns text language plpgsql set search_path='' as $$
declare field text; maximum integer;
begin
 if jsonb_typeof(p_suggestion) is distinct from 'object' or not(p_suggestion ?& array['checkpointId','field','value']) or p_suggestion-array['checkpointId','field','value']<>'{}'::jsonb or jsonb_typeof(p_suggestion->'field') is distinct from 'string' or jsonb_typeof(p_suggestion->'value') is distinct from 'string' then raise exception 'invalid_suggestion' using errcode='22023'; end if;
 field=p_suggestion->>'field';
 if p_suggestion->'checkpointId'='null'::jsonb then
  if field not in ('title','introduction') then raise exception 'invalid_suggestion' using errcode='22023'; end if;
 elsif jsonb_typeof(p_suggestion->'checkpointId') is distinct from 'string' or field not in ('title','locationDescription','explanation','activityPrompt') then raise exception 'invalid_suggestion' using errcode='22023';
 end if;
 maximum=case field when 'title' then 160 when 'explanation' then 6000 else 2000 end;
 if char_length(p_suggestion->>'value')>maximum then raise exception 'invalid_suggestion' using errcode='22023'; end if;
 return coalesce(p_suggestion->>'checkpointId','tour')||':'||field;
end $$;
create function public._prepare_ai_request(p_owner_id uuid,p_tour_id uuid,p_expected_revision bigint,p_expected_context_revision bigint,p_expected_proposal_id uuid,p_expected_proposal_version bigint,p_scope jsonb,p_input_fingerprint text,p_preparation_id uuid,p_limits jsonb default '{"burst":5,"authorDay":20,"globalDay":100}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.tours; bundle jsonb; previous private.tour_ai_proposals; existing private.tour_ai_requests; request private.tour_ai_requests;
 ids uuid[]; targets text[]; instant timestamptz=clock_timestamp(); day_key text; burst_key text; counter_keys text[]; limits integer[]; counter_used integer; i integer;
begin
 select * into t from public.tours where id=p_tour_id and owner_id=p_owner_id for update;
 if not found or p_owner_id is null then raise exception 'not_found' using errcode='P0002'; end if;
 if p_preparation_id is null or p_input_fingerprint is null or p_input_fingerprint!~'^[a-f0-9]{64}$' then raise exception 'invalid_request' using errcode='22023'; end if;
 select * into existing from private.tour_ai_requests where owner_id=p_owner_id and preparation_id=p_preparation_id;
 if found then
  if existing.tour_id<>p_tour_id or existing.draft_revision<>p_expected_revision or existing.context_revision<>p_expected_context_revision or existing.scope<>p_scope or existing.input_fingerprint<>p_input_fingerprint or existing.expected_proposal_id is distinct from p_expected_proposal_id or existing.expected_proposal_version is distinct from p_expected_proposal_version then raise exception 'request_input_changed' using errcode='PT409'; end if;
  if existing.expires_at<=instant then raise exception 'request_expired' using errcode='PT409'; end if;
  return jsonb_build_object('requestId',existing.id,'expiresAt',existing.expires_at);
 end if;
 bundle=private.authoring_bundle(p_tour_id,p_owner_id);
 if t.revision is distinct from p_expected_revision then raise exception 'revision_conflict' using errcode='PT409'; end if;
 if (bundle->>'contextRevision')::bigint is distinct from p_expected_context_revision then raise exception 'context_conflict' using errcode='PT409'; end if;
 if jsonb_array_length(bundle#>'{draft,content,checkpoints}') not between 1 and 10 then raise exception 'ai_checkpoint_limit' using errcode='22023'; end if;
 select * into previous from private.tour_ai_proposals where tour_id=p_tour_id;
 if previous.id is distinct from p_expected_proposal_id or previous.version is distinct from p_expected_proposal_version then raise exception 'proposal_conflict' using errcode='PT409'; end if;
 targets=private.ai_target_keys(bundle#>'{draft,content}',p_scope);
 if p_scope->>'kind'='fields' and (previous.id is null or (previous.data->>'draftRevision')::bigint<>t.revision or (previous.data->>'contextRevision')::bigint<>p_expected_context_revision) then raise exception 'proposal_source_changed' using errcode='PT409'; end if;
 select array_agg((c->>'id')::uuid order by n) into ids from jsonb_array_elements(bundle#>'{draft,content,checkpoints}') with ordinality x(c,n);
 if jsonb_typeof(p_limits) is distinct from 'object' or p_limits-array['burst','authorDay','globalDay']<>'{}'::jsonb or not(p_limits ?& array['burst','authorDay','globalDay']) then raise exception 'invalid_limits' using errcode='22023'; end if;
 limits=array[(p_limits->>'globalDay')::integer,(p_limits->>'authorDay')::integer,(p_limits->>'burst')::integer];
 if array_position(limits,null) is not null or limits[1] not between 1 and 100 or limits[2] not between 1 and 20 or limits[3] not between 1 and 5 then raise exception 'invalid_limits' using errcode='22023'; end if;
 day_key=to_char(instant at time zone 'UTC','YYYYMMDD'); burst_key=floor(extract(epoch from instant)/600)::text;
 counter_keys=array['global:'||day_key,'author:'||p_owner_id::text||':day:'||day_key,'author:'||p_owner_id::text||':burst:'||burst_key];
 for i in 1..3 loop
  insert into private.ai_usage_counters(key,expires_at) values(counter_keys[i],instant+interval '2 days') on conflict(key) do nothing;
  select c.used into counter_used from private.ai_usage_counters c where key=counter_keys[i] for update;
  if counter_used>=limits[i] then raise exception 'ai_rate_limited' using errcode='PT429'; end if;
 end loop;
 -- The global then author counter locks serialize starts across different tours.
 update private.tour_ai_requests set status='failed',error_code='lease_expired' where owner_id=p_owner_id and status in ('prepared','running') and lease_until<=instant;
 if exists(select 1 from private.tour_ai_requests where owner_id=p_owner_id and status in ('prepared','running') and lease_until>instant and expires_at>instant) then raise exception 'generation_in_progress' using errcode='PT409'; end if;
 update private.ai_usage_counters set used=used+1 where key=any(counter_keys);
 insert into private.tour_ai_requests(owner_id,tour_id,preparation_id,draft_revision,context_revision,expected_proposal_id,expected_proposal_version,scope,input_fingerprint,checkpoint_ids,target_keys)
 values(p_owner_id,p_tour_id,p_preparation_id,t.revision,p_expected_context_revision,p_expected_proposal_id,p_expected_proposal_version,p_scope,p_input_fingerprint,ids,targets) returning * into request;
 delete from private.tour_ai_requests where id in(select id from private.tour_ai_requests where expires_at<instant order by expires_at limit 100);
 delete from private.ai_usage_counters where key in(select key from private.ai_usage_counters where expires_at<instant order by expires_at limit 100);
 delete from private.tour_ai_apply_receipts where apply_operation_id in(select apply_operation_id from private.tour_ai_apply_receipts where expires_at<instant order by expires_at limit 100);
 return jsonb_build_object('requestId',request.id,'expiresAt',request.expires_at);
end $$;
create function public._claim_ai_request(p_owner_id uuid,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.tour_ai_requests; bundle jsonb; previous private.tour_ai_proposals;
begin
 select * into r from private.tour_ai_requests where id=p_request_id and owner_id=p_owner_id;
 if not found then return '{"status":"terminal","code":"request_missing"}'::jsonb; end if;
 perform 1 from public.tours where id=r.tour_id and owner_id=p_owner_id for update;
 if not found then return '{"status":"terminal","code":"request_missing"}'::jsonb; end if;
 select * into r from private.tour_ai_requests where id=p_request_id for update;
 if r.expires_at<=clock_timestamp() then return '{"status":"terminal","code":"request_expired"}'::jsonb; end if;
 select * into previous from private.tour_ai_proposals where tour_id=r.tour_id;
 if r.status='completed' and previous.request_id=r.id then return jsonb_build_object('status','completed','proposal',previous.data); end if;
 if r.status not in ('prepared','running') then return jsonb_build_object('status','terminal','code',r.status); end if;
 if r.lease_until<=clock_timestamp() then
  update private.tour_ai_requests set status='failed',error_code='lease_expired' where id=r.id;
  return '{"status":"terminal","code":"lease_expired"}'::jsonb;
 end if;
 if r.status='running' then return '{"status":"running"}'::jsonb; end if;
 bundle=private.authoring_bundle(r.tour_id,p_owner_id);
 if (bundle#>>'{draft,revision}')::bigint<>r.draft_revision or (bundle->>'contextRevision')::bigint<>r.context_revision or previous.id is distinct from r.expected_proposal_id or previous.version is distinct from r.expected_proposal_version then
  update private.tour_ai_requests set status='failed',error_code='source_changed' where id=r.id;
  return '{"status":"terminal","code":"source_changed"}'::jsonb;
 end if;
 update private.tour_ai_requests set status='running',lease_until=clock_timestamp()+interval '120 seconds' where id=r.id;
 return jsonb_build_object('status','claimed','bundle',bundle,'scope',r.scope,'requestId',r.id,'inputFingerprint',r.input_fingerprint,'previousProposal',previous.data);
end $$;
create function public._fail_ai_request(p_owner_id uuid,p_request_id uuid,p_code text)
returns void language plpgsql security definer set search_path='' as $$
declare tour uuid;
begin
 if p_code is null or p_code!~'^[a-z0-9_]{1,60}$' then raise exception 'invalid_request' using errcode='22023'; end if;
 select tour_id into tour from private.tour_ai_requests where id=p_request_id and owner_id=p_owner_id;
 perform 1 from public.tours where id=tour and owner_id=p_owner_id for update;
 if not found then return; end if;
 update private.tour_ai_requests set status='failed',error_code=p_code where id=p_request_id and owner_id=p_owner_id and status in ('prepared','running');
end $$;
create function public._finish_ai_request(p_owner_id uuid,p_request_id uuid,p_result jsonb,p_usage jsonb default '{"inputTokens":0,"outputTokens":0}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.tour_ai_requests; previous private.tour_ai_proposals; expected_id uuid; expected_version bigint; expected_keys text[]=array['tour:title','tour:introduction']; actual_keys text[]='{}'; checkpoint uuid; k text; s jsonb; key text; order_ids uuid[];
begin
 select * into r from private.tour_ai_requests where id=p_request_id and owner_id=p_owner_id;
 if not found then raise exception 'request_missing' using errcode='PT409'; end if;
 perform 1 from public.tours where id=r.tour_id and owner_id=p_owner_id for update;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 select * into r from private.tour_ai_requests where id=p_request_id for update;
 select * into previous from private.tour_ai_proposals where tour_id=r.tour_id;
 if r.status='completed' and previous.request_id=r.id then return previous.data; end if;
 if r.status<>'running' or r.lease_until<=clock_timestamp() or r.expires_at<=clock_timestamp() then raise exception 'request_terminal' using errcode='PT409'; end if;
 if previous.id is distinct from r.expected_proposal_id or previous.version is distinct from r.expected_proposal_version then raise exception 'proposal_conflict' using errcode='PT409'; end if;
 expected_id=case when r.scope->>'kind'='fields' then previous.id else r.id end;
 expected_version=case when r.scope->>'kind'='fields' then previous.version+1 else 1 end;
 if jsonb_typeof(p_result) is distinct from 'object' or not(p_result ?& array['id','version','requestId','draftRevision','contextRevision','inputFingerprint','model','promptVersion','suggestions','suggestedOrder','questions']) or p_result-array['id','version','requestId','draftRevision','contextRevision','inputFingerprint','model','promptVersion','suggestions','suggestedOrder','questions']<>'{}'::jsonb or
 (p_result->>'id')::uuid is distinct from expected_id or (p_result->>'version')::bigint is distinct from expected_version or (p_result->>'requestId')::uuid is distinct from r.id or
 (p_result->>'draftRevision')::bigint is distinct from r.draft_revision or (p_result->>'contextRevision')::bigint is distinct from r.context_revision or p_result->>'inputFingerprint' is distinct from r.input_fingerprint or
 jsonb_typeof(p_result->'model') is distinct from 'string' or char_length(p_result->>'model') not between 1 and 100 or
 jsonb_typeof(p_result->'promptVersion') is distinct from 'string' or char_length(p_result->>'promptVersion') not between 1 and 80 or
 jsonb_typeof(p_result->'suggestions') is distinct from 'array' or jsonb_typeof(p_result->'questions') is distinct from 'array' or jsonb_array_length(p_result->'questions')>20 then raise exception 'invalid_proposal' using errcode='22023'; end if;
 if exists(select 1 from jsonb_array_elements(p_result->'questions') q where jsonb_typeof(q) is distinct from 'string' or char_length(q#>>'{}')>1000) then raise exception 'invalid_proposal' using errcode='22023'; end if;
 foreach checkpoint in array r.checkpoint_ids loop
  foreach k in array array['title','locationDescription','explanation','activityPrompt'] loop expected_keys=array_append(expected_keys,checkpoint::text||':'||k); end loop;
 end loop;
 for s in select value from jsonb_array_elements(p_result->'suggestions') loop
  key=private.ai_text_key(s);
  if not(key=any(expected_keys)) or key=any(actual_keys) then raise exception 'invalid_proposal' using errcode='22023'; end if;
  actual_keys=array_append(actual_keys,key);
 end loop;
 if cardinality(actual_keys)<>cardinality(expected_keys) then raise exception 'incomplete_proposal' using errcode='22023'; end if;
 if p_result->'suggestedOrder'<>'null'::jsonb then
  if jsonb_typeof(p_result->'suggestedOrder') is distinct from 'array' then raise exception 'invalid_suggested_order' using errcode='22023'; end if;
  select coalesce(array_agg(value::uuid order by n),'{}'::uuid[]) into order_ids from jsonb_array_elements_text(p_result->'suggestedOrder') with ordinality x(value,n);
  if cardinality(order_ids)<>cardinality(r.checkpoint_ids) or not(order_ids @> r.checkpoint_ids and order_ids <@ r.checkpoint_ids) or (select count(distinct id) from unnest(order_ids) id)<>cardinality(order_ids) or order_ids[1]<>r.checkpoint_ids[1] or order_ids[cardinality(order_ids)]<>r.checkpoint_ids[cardinality(r.checkpoint_ids)] then raise exception 'invalid_suggested_order' using errcode='22023'; end if;
 end if;
 if previous.request_id is not null then update private.tour_ai_requests set status='replaced' where id=previous.request_id; end if;
 insert into private.tour_ai_proposals(tour_id,id,version,request_id,data) values(r.tour_id,expected_id,expected_version,r.id,p_result)
 on conflict(tour_id) do update set id=excluded.id,version=excluded.version,request_id=excluded.request_id,data=excluded.data;
 if jsonb_typeof(p_usage) is distinct from 'object' or not(p_usage ?& array['inputTokens','outputTokens']) or p_usage-array['inputTokens','outputTokens']<>'{}'::jsonb or (p_usage->>'inputTokens')!~'^[0-9]+$' or (p_usage->>'outputTokens')!~'^[0-9]+$' or jsonb_typeof(p_usage->'inputTokens') is distinct from 'number' or jsonb_typeof(p_usage->'outputTokens') is distinct from 'number' then raise exception 'invalid_usage' using errcode='22023'; end if;
 update private.tour_ai_requests set status='completed',proposal_id=expected_id,input_tokens=(p_usage->>'inputTokens')::bigint,output_tokens=(p_usage->>'outputTokens')::bigint where id=r.id;
 return p_result;
end $$;
create function public.apply_ai_proposal(p_id uuid,p_proposal_id uuid,p_expected_proposal_version bigint,p_expected_revision bigint,p_expected_context_revision bigint,p_operation_id uuid,p_selection jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.tours; proposal private.tour_ai_proposals; receipt private.tour_ai_apply_receipts; bundle jsonb; content jsonb; selected text[]='{}'; available text[]; s jsonb; key text; position integer; reordered jsonb; fingerprint text;
begin
 select * into t from public.tours where id=p_id and owner_id=auth.uid() for update;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 if p_operation_id is null then raise exception 'invalid_request' using errcode='22023'; end if;
 fingerprint=md5(p_selection::text);
 select * into receipt from private.tour_ai_apply_receipts where apply_operation_id=p_operation_id;
 if found then
  if receipt.owner_id<>auth.uid() or receipt.tour_id<>p_id or receipt.proposal_id is distinct from p_proposal_id or receipt.apply_fingerprint is distinct from fingerprint then raise exception 'operation_input_changed' using errcode='PT409'; end if;
  if receipt.expires_at<=clock_timestamp() then raise exception 'operation_expired' using errcode='PT409'; end if;
  return jsonb_build_object('bundle',private.authoring_bundle(p_id,auth.uid()),'operationId',p_operation_id,'appliedRevision',receipt.applied_revision);
 end if;
 if t.revision is distinct from p_expected_revision then raise exception 'revision_conflict' using errcode='PT409'; end if;
 bundle=private.authoring_bundle(p_id,auth.uid());
 if (bundle->>'contextRevision')::bigint is distinct from p_expected_context_revision then raise exception 'context_conflict' using errcode='PT409'; end if;
 select * into proposal from private.tour_ai_proposals where tour_id=p_id;
 if proposal.id is null or p_proposal_id is null or p_expected_proposal_version is null or proposal.id is distinct from p_proposal_id or proposal.version is distinct from p_expected_proposal_version then raise exception 'proposal_conflict' using errcode='PT409'; end if;
 if (proposal.data->>'draftRevision')::bigint<>t.revision or (proposal.data->>'contextRevision')::bigint<>p_expected_context_revision then raise exception 'proposal_source_changed' using errcode='PT409'; end if;
 if jsonb_typeof(p_selection) is distinct from 'object' or not(p_selection ?& array['accepted','acceptSuggestedOrder']) or p_selection-array['accepted','acceptSuggestedOrder']<>'{}'::jsonb or jsonb_typeof(p_selection->'accepted') is distinct from 'array' or jsonb_array_length(p_selection->'accepted')>42 or jsonb_typeof(p_selection->'acceptSuggestedOrder') is distinct from 'boolean' then raise exception 'invalid_proposal_selection' using errcode='22023'; end if;
 if jsonb_array_length(p_selection->'accepted')=0 and not(p_selection->>'acceptSuggestedOrder')::boolean then raise exception 'invalid_proposal_selection' using errcode='22023'; end if;
 select array_agg(private.ai_text_key(value)) into available from jsonb_array_elements(proposal.data->'suggestions');
 content=bundle#>'{draft,content}';
 for s in select value from jsonb_array_elements(p_selection->'accepted') loop
  key=private.ai_text_key(s);
  if not(key=any(available)) or key=any(selected) then raise exception 'invalid_proposal_selection' using errcode='22023'; end if;
  selected=array_append(selected,key);
  if s->'checkpointId'='null'::jsonb then content=jsonb_set(content,array[s->>'field'],s->'value');
  else
   select n::integer-1 into position from jsonb_array_elements(content->'checkpoints') with ordinality x(c,n) where c->>'id'=s->>'checkpointId';
   if position is null then raise exception 'invalid_proposal_selection' using errcode='22023'; end if;
   content=jsonb_set(content,array['checkpoints',position::text,s->>'field'],s->'value');
  end if;
 end loop;
 if (p_selection->>'acceptSuggestedOrder')::boolean then
  if jsonb_typeof(proposal.data->'suggestedOrder') is distinct from 'array' then raise exception 'no_suggested_order' using errcode='22023'; end if;
  select jsonb_agg(c order by n) into reordered from jsonb_array_elements_text(proposal.data->'suggestedOrder') with ordinality x(id,n),jsonb_array_elements(content->'checkpoints') c where c->>'id'=x.id;
  content=jsonb_set(content,'{checkpoints}',reordered);
 end if;
 perform private.set_tour_content(p_id,content);
 bundle=private.authoring_bundle(p_id,auth.uid());
 insert into private.tour_ai_apply_receipts(apply_operation_id,owner_id,tour_id,proposal_id,apply_fingerprint,applied_revision,applied_context_revision)
 values(p_operation_id,auth.uid(),p_id,proposal.id,fingerprint,(bundle#>>'{draft,revision}')::bigint,(bundle->>'contextRevision')::bigint);
 update private.tour_ai_requests set status='applied' where id=proposal.request_id;
 delete from private.tour_ai_proposals where tour_id=p_id;
 return jsonb_build_object('bundle',bundle,'operationId',p_operation_id,'appliedRevision',bundle#>'{draft,revision}');
end $$;
create function public.dismiss_ai_proposal(p_id uuid,p_proposal_id uuid,p_expected_version bigint)
returns void language plpgsql security definer set search_path='' as $$
declare proposal private.tour_ai_proposals;
begin
 perform 1 from public.tours where id=p_id and owner_id=auth.uid() for update;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 select * into proposal from private.tour_ai_proposals where tour_id=p_id;
 if proposal.id is null or p_proposal_id is null or p_expected_version is null or proposal.id is distinct from p_proposal_id or proposal.version is distinct from p_expected_version then raise exception 'proposal_conflict' using errcode='PT409'; end if;
 update private.tour_ai_requests set status='dismissed' where id=proposal.request_id;
 delete from private.tour_ai_proposals where tour_id=p_id;
end $$;
-- Exact preparation replay is checked before reading a possibly newer source bundle.
create function public._find_ai_preparation(p_owner_id uuid,p_tour_id uuid,p_expected_revision bigint,p_expected_context_revision bigint,p_expected_proposal_id uuid,p_expected_proposal_version bigint,p_scope jsonb,p_preparation_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r private.tour_ai_requests;
begin
 select * into r from private.tour_ai_requests where owner_id=p_owner_id and preparation_id=p_preparation_id;
 if not found then return null; end if;
 if r.tour_id<>p_tour_id or r.draft_revision is distinct from p_expected_revision or r.context_revision is distinct from p_expected_context_revision or r.expected_proposal_id is distinct from p_expected_proposal_id or r.expected_proposal_version is distinct from p_expected_proposal_version or r.scope is distinct from p_scope then raise exception 'request_input_changed' using errcode='PT409'; end if;
 if r.expires_at<=clock_timestamp() then raise exception 'request_expired' using errcode='PT409'; end if;
 if not exists(select 1 from public.tours where id=r.tour_id and owner_id=p_owner_id) then return null; end if;
 return jsonb_build_object('requestId',r.id,'expiresAt',r.expires_at);
end $$;
revoke all on function public._find_ai_preparation(uuid,uuid,bigint,bigint,uuid,bigint,jsonb,uuid) from public,anon,authenticated;
grant execute on function public._find_ai_preparation(uuid,uuid,bigint,bigint,uuid,bigint,jsonb,uuid) to service_role;
revoke all on all functions in schema private from public,anon,authenticated,service_role;
revoke all on function public._prepare_ai_request(uuid,uuid,bigint,bigint,uuid,bigint,jsonb,text,uuid,jsonb),public._claim_ai_request(uuid,uuid),public._fail_ai_request(uuid,uuid,text),public._finish_ai_request(uuid,uuid,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public._prepare_ai_request(uuid,uuid,bigint,bigint,uuid,bigint,jsonb,text,uuid,jsonb),public._claim_ai_request(uuid,uuid),public._fail_ai_request(uuid,uuid,text),public._finish_ai_request(uuid,uuid,jsonb,jsonb) to service_role;
revoke all on function public.apply_ai_proposal(uuid,uuid,bigint,bigint,bigint,uuid,jsonb),public.dismiss_ai_proposal(uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.apply_ai_proposal(uuid,uuid,bigint,bigint,bigint,uuid,jsonb),public.dismiss_ai_proposal(uuid,uuid,bigint) to authenticated;
commit;