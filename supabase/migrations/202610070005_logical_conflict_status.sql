-- Logical conflicts must not trigger PostgREST serialization retries.
-- https://supabase.com/docs/guides/troubleshooting/high-cpu-and-infinite-transaction-retries-when-using-custom-error-codes-in-rpc-functions-77326b
-- Preserve messages, ownership locks, grants and rollback behaviour; return HTTP409.
begin;
create or replace function public._finish_media(p_id uuid,p_attempt_id uuid,p_bytes integer,p_width integer,p_height integer)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_bytes is null or p_width is null or p_height is null or p_bytes not between 1 and 2000000 or p_width not between 1 and 1600 or p_height not between 1 and 1600 then raise exception 'invalid_image' using errcode='22023'; end if;
 update public.media_assets set status='ready',byte_size=p_bytes,width=p_width,height=p_height,updated_at=now()
 where id=p_id and attempt_id=p_attempt_id and status='pending';
 if not found then raise exception 'claim_lost' using errcode='PT409'; end if;
end $$;

create or replace function public._authorize_media(p_request jsonb,p_owner_id uuid)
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
  if not found then raise exception 'publication_changed' using errcode='PT409'; end if;
  target=p.tour_id; snapshot=p.content;
  if exists(select 1 from unnest(assets) a where not exists(select 1 from jsonb_array_elements(snapshot->'checkpoints') c, jsonb_array_elements(c->'photos') photo where (photo->>'assetId')::uuid=a)) then raise exception 'forbidden' using errcode='42501'; end if;
 else raise exception 'invalid_request' using errcode='22023'; end if;
 if exists(select 1 from unnest(assets) a where not exists(select 1 from public.media_assets m where m.id=a and m.tour_id=target and m.status='ready')) then raise exception 'forbidden' using errcode='42501'; end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('assetId',m.id,'objectKey',m.object_key) order by m.id),'[]'::jsonb) from public.media_assets m where m.id=any(assets));
end $$;

create or replace function public.save_tour(p_id uuid,p_expected_revision bigint,p_content jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.tours; c jsonb; pos integer=0;
begin
 select * into t from public.tours where id=p_id and owner_id=auth.uid() for update;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 if p_expected_revision is distinct from t.revision then raise exception 'revision_conflict' using errcode='PT409'; end if;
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
 if p_expected_revision is distinct from t.revision then raise exception 'revision_conflict' using errcode='PT409'; end if;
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
