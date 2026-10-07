-- Private processed photos. Only verified Edge Functions may claim, write or sign assets.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('tour-photos','tour-photos',false,2000000,array['image/jpeg']);
create table public.media_assets(
 id uuid primary key, owner_id uuid not null references auth.users(id),
 tour_id uuid not null references public.tours(id), attempt_id uuid not null,
 object_key text not null unique, status text not null check(status in ('pending','ready','failed')),
 byte_size integer, width integer,height integer,updated_at timestamptz not null default now(),
 constraint ready_metadata check(status<>'ready' or (byte_size between 1 and 2000000 and width between 1 and 1600 and height between 1 and 1600))
);
create index media_by_tour on public.media_assets(tour_id);
alter table public.media_assets enable row level security;
revoke all on public.media_assets from public,anon,authenticated,service_role;
grant select on public.media_assets to service_role;

create function public._claim_media(p_id uuid,p_tour_id uuid,p_owner_id uuid,p_attempt_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.media_assets;
begin
 if not exists(select 1 from public.tours where id=p_tour_id and owner_id=p_owner_id) then raise exception 'forbidden' using errcode='42501'; end if;
 insert into public.media_assets(id,owner_id,tour_id,attempt_id,object_key,status)
 values(p_id,p_owner_id,p_tour_id,p_attempt_id,p_id::text||'/'||p_attempt_id::text||'.jpg','pending') on conflict(id) do nothing;
 select * into m from public.media_assets where id=p_id for update;
 if m.owner_id<>p_owner_id or m.tour_id<>p_tour_id then raise exception 'forbidden' using errcode='42501'; end if;
 if m.status='ready' then return jsonb_build_object('status','ready','assetId',m.id); end if;
 if m.status='pending' and m.attempt_id<>p_attempt_id and m.updated_at>now()-interval '10 minutes' then
  return jsonb_build_object('status','in_progress');
 end if;
 if m.attempt_id<>p_attempt_id or m.status='failed' then
  update public.media_assets set attempt_id=p_attempt_id,object_key=p_id::text||'/'||p_attempt_id::text||'.jpg',status='pending',updated_at=now() where id=p_id returning * into m;
 end if;
 return jsonb_build_object('status','pending','objectKey',m.object_key);
end $$;
create function public._finish_media(p_id uuid,p_attempt_id uuid,p_bytes integer,p_width integer,p_height integer)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_bytes is null or p_width is null or p_height is null or p_bytes not between 1 and 2000000 or p_width not between 1 and 1600 or p_height not between 1 and 1600 then raise exception 'invalid_image' using errcode='22023'; end if;
 update public.media_assets set status='ready',byte_size=p_bytes,width=p_width,height=p_height,updated_at=now()
 where id=p_id and attempt_id=p_attempt_id and status='pending';
 if not found then raise exception 'claim_lost' using errcode='40001'; end if;
end $$;
create function public._fail_media(p_id uuid,p_attempt_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 update public.media_assets set status='failed',updated_at=now() where id=p_id and attempt_id=p_attempt_id and status='pending';
 return found;
end $$;

alter function public._validate_tour_content(jsonb,boolean) rename to _validate_text_content;
create function public._validate_tour_content(p_content jsonb,p_publish boolean default false)
returns void language plpgsql set search_path='' as $$
declare c jsonb; photo jsonb; clean jsonb; checkpoints jsonb='[]'; ids uuid[]; asset uuid;
begin
 if jsonb_typeof(p_content->'checkpoints') is distinct from 'array' then raise exception 'invalid_content' using errcode='22023'; end if;
 for c in select value from jsonb_array_elements(p_content->'checkpoints') loop
  if jsonb_typeof(c->'photos') is distinct from 'array' or jsonb_array_length(c->'photos')>5 then raise exception 'invalid_content' using errcode='22023'; end if;
  ids='{}';
  for photo in select value from jsonb_array_elements(c->'photos') loop
   if jsonb_typeof(photo) is distinct from 'object' or not(photo ?& array['assetId','role','description']) or photo-array['assetId','role','description']<>'{}'::jsonb or
    jsonb_typeof(photo->'assetId') is distinct from 'string' or jsonb_typeof(photo->'role') is distinct from 'string' or photo->>'role' not in ('location','illustration') or
    jsonb_typeof(photo->'description') is distinct from 'string' or char_length(photo->>'description')>500 then raise exception 'invalid_content' using errcode='22023'; end if;
   asset=(photo->>'assetId')::uuid;
   if asset=any(ids) then raise exception 'duplicate_photo' using errcode='22023'; end if;
   ids=array_append(ids,asset);
  end loop;
  checkpoints=checkpoints||jsonb_build_array(jsonb_set(c,'{photos}','[]'::jsonb));
 end loop;
 clean=jsonb_set(p_content,'{checkpoints}',checkpoints);
 perform public._validate_text_content(clean,p_publish);
end $$;
create function public._validate_media_references(p_id uuid,p_content jsonb)
returns void language plpgsql set search_path='' as $$
begin
 if exists(select 1 from jsonb_array_elements(p_content->'checkpoints') c, jsonb_array_elements(c->'photos') photo
  where not exists(select 1 from public.media_assets m where m.id=(photo->>'assetId')::uuid and m.tour_id=p_id and m.owner_id=auth.uid() and m.status='ready')) then
  raise exception 'media_not_ready' using errcode='22023';
 end if;
end $$;

create function public._authorize_media(p_request jsonb,p_owner_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare target uuid; snapshot jsonb; mode text; assets uuid[]; p public.publications;
begin
 mode=p_request->>'mode';
 if jsonb_typeof(p_request) is distinct from 'object' or jsonb_typeof(p_request->'assetIds') is distinct from 'array' or jsonb_array_length(p_request->'assetIds')>500 then raise exception 'invalid_request' using errcode='22023'; end if;
 if exists(select 1 from jsonb_array_elements(p_request->'assetIds') a where jsonb_typeof(a)<>'string') then raise exception 'invalid_request' using errcode='22023'; end if;
 select coalesce(array_agg(value::uuid),'{}') into assets from jsonb_array_elements_text(p_request->'assetIds');
 if cardinality(assets)<>(select count(distinct a) from unnest(assets) a) then raise exception 'invalid_request' using errcode='22023'; end if;
 if mode='author' then
  if p_request-array['mode','tourId','assetIds']<>'{}'::jsonb or jsonb_typeof(p_request->'tourId') is distinct from 'string' then raise exception 'invalid_request' using errcode='22023'; end if;
  target=(p_request->>'tourId')::uuid;
  if p_owner_id is null or not exists(select 1 from public.tours where id=target and owner_id=p_owner_id) then raise exception 'forbidden' using errcode='42501'; end if;
 elsif mode='public' then
  if p_request-array['mode','shareId','revision','assetIds']<>'{}'::jsonb or jsonb_typeof(p_request->'shareId') is distinct from 'string' or jsonb_typeof(p_request->'revision') is distinct from 'number' or (p_request->>'revision')!~'^[1-9][0-9]*$' then raise exception 'invalid_request' using errcode='22023'; end if;
  select * into p from public.publications where share_id=(p_request->>'shareId')::uuid and is_published and revision=(p_request->>'revision')::bigint;
  if not found then raise exception 'publication_changed' using errcode='40001'; end if;
  target=p.tour_id; snapshot=p.content;
  if exists(select 1 from unnest(assets) a where not exists(select 1 from jsonb_array_elements(snapshot->'checkpoints') c, jsonb_array_elements(c->'photos') photo where (photo->>'assetId')::uuid=a)) then raise exception 'forbidden' using errcode='42501'; end if;
 else raise exception 'invalid_request' using errcode='22023'; end if;
 if exists(select 1 from unnest(assets) a where not exists(select 1 from public.media_assets m where m.id=a and m.tour_id=target and m.status='ready')) then raise exception 'forbidden' using errcode='42501'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('assetId',m.id,'objectKey',m.object_key) order by m.id),'[]'::jsonb) from public.media_assets m where m.id=any(assets));
end $$;
revoke all on function public._claim_media(uuid,uuid,uuid,uuid),public._finish_media(uuid,uuid,integer,integer,integer),public._fail_media(uuid,uuid),public._authorize_media(jsonb,uuid),public._validate_tour_content(jsonb,boolean),public._validate_media_references(uuid,jsonb) from public,anon,authenticated;
grant execute on function public._claim_media(uuid,uuid,uuid,uuid),public._finish_media(uuid,uuid,integer,integer,integer),public._fail_media(uuid,uuid),public._authorize_media(jsonb,uuid) to service_role;

create or replace function public.save_tour(p_id uuid,p_expected_revision bigint,p_content jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.tours; c jsonb; pos integer=0;
begin
 select * into t from public.tours where id=p_id and owner_id=auth.uid() for update;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 if p_expected_revision is distinct from t.revision then raise exception 'revision_conflict' using errcode='40001'; end if;
 perform public._validate_tour_content(p_content,false);
 perform public._validate_media_references(p_id,p_content);
 delete from public.checkpoints where tour_id=p_id;
 for c in select value from jsonb_array_elements(p_content->'checkpoints') loop
  insert into public.checkpoints(id,tour_id,position,title,latitude,longitude,location_description,explanation,activity_prompt,photos)
  values((c->>'id')::uuid,p_id,pos,c->>'title',(c#>>'{coordinates,lat}')::double precision,(c#>>'{coordinates,lng}')::double precision,
  c->>'locationDescription',c->>'explanation',c->>'activityPrompt',c->'photos');
  pos=pos+1;
 end loop;
 update public.tours set title=p_content->>'title',introduction=p_content->>'introduction',revision=revision+1,updated_at=now() where id=p_id;
 return public.get_draft(p_id);
end $$;

create or replace function public.publish_tour(p_id uuid,p_expected_revision bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.tours; p public.publications; content_snapshot jsonb;
begin
 select * into t from public.tours where id=p_id and owner_id=auth.uid() for update;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 if p_expected_revision is distinct from t.revision then raise exception 'revision_conflict' using errcode='40001'; end if;
 content_snapshot=public._tour_content(p_id);
 perform public._validate_tour_content(content_snapshot,true);
 perform public._validate_media_references(p_id,content_snapshot);
 select * into p from public.publications where tour_id=p_id;
 if not found then
  insert into public.publications(tour_id,revision,draft_revision,content) values(p_id,1,t.revision,content_snapshot) returning * into p;
 elsif not p.is_published or p.draft_revision<>t.revision then
  update public.publications set revision=revision+1,draft_revision=t.revision,content=content_snapshot,is_published=true,published_at=now()
  where tour_id=p_id returning * into p;
 end if;
 return jsonb_build_object('share_id',p.share_id,'revision',p.revision,'published_at',p.published_at,'content',p.content);
end $$;
commit;
