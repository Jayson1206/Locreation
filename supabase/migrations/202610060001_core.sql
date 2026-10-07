-- Owned drafts. All writes go through the revision-checked functions below.
begin;
create table public.tours (
 id uuid primary key, owner_id uuid not null references auth.users(id),
 title text not null default '' check (char_length(title)<=160),
 introduction text not null default '' check (char_length(introduction)<=2000),
 revision bigint not null default 1 check(revision>0),
 updated_at timestamptz not null default now()
);
create table public.checkpoints (
 id uuid primary key, tour_id uuid not null references public.tours(id) on delete cascade,
 position integer not null check(position between 0 and 99),
 title text not null check(char_length(title)<=160),
 latitude double precision, longitude double precision,
 location_description text not null check(char_length(location_description)<=2000),
 explanation text not null check(char_length(explanation)<=6000),
 activity_prompt text not null check(char_length(activity_prompt)<=2000),
 photos jsonb not null default '[]'::jsonb check(jsonb_typeof(photos)='array' and jsonb_array_length(photos)<=5),
 constraint checkpoint_position unique(tour_id,position) deferrable initially deferred,
 constraint checkpoint_coordinates check ((latitude is null and longitude is null) or
 (latitude is not null and longitude is not null and latitude between -90 and 90 and longitude between -180 and 180))
);
create index tours_owner on public.tours(owner_id);
alter table public.tours enable row level security;
alter table public.checkpoints enable row level security;
create policy owner_reads_tours on public.tours for select to authenticated using(owner_id=(select auth.uid()));
create policy owner_reads_checkpoints on public.checkpoints for select to authenticated using(exists(select 1 from public.tours t where t.id=tour_id and t.owner_id=(select auth.uid())));
revoke all on public.tours,public.checkpoints from public,anon,authenticated;
grant select on public.tours,public.checkpoints to authenticated;

create function public._validate_tour_content(p_content jsonb,p_publish boolean default false)
returns void language plpgsql set search_path='' as $$
declare c jsonb; k text; maximum integer; ids uuid[]='{}'; checkpoint_id uuid;
begin
 if jsonb_typeof(p_content) is distinct from 'object' or
    not(p_content ?& array['title','introduction','checkpoints']) or
    p_content-array['title','introduction','checkpoints'] <> '{}'::jsonb then
  raise exception 'invalid_content' using errcode='22023';
 end if;
 if jsonb_typeof(p_content->'title') is distinct from 'string' or char_length(p_content->>'title')>160 or
    jsonb_typeof(p_content->'introduction') is distinct from 'string' or char_length(p_content->>'introduction')>2000 or
    jsonb_typeof(p_content->'checkpoints') is distinct from 'array' then raise exception 'invalid_content' using errcode='22023'; end if;
 if jsonb_array_length(p_content->'checkpoints')>100 then raise exception 'invalid_content' using errcode='22023'; end if;
 if p_publish and (btrim(p_content->>'title')='' or btrim(p_content->>'introduction')='' or jsonb_array_length(p_content->'checkpoints')=0) then raise exception 'invalid_content' using errcode='22023'; end if;
 for c in select value from jsonb_array_elements(p_content->'checkpoints') loop
  if jsonb_typeof(c) is distinct from 'object' or
     not(c ?& array['id','title','coordinates','locationDescription','explanation','activityPrompt','photos']) or
     c-array['id','title','coordinates','locationDescription','explanation','activityPrompt','photos'] <> '{}'::jsonb then raise exception 'invalid_content' using errcode='22023'; end if;
  if jsonb_typeof(c->'id') is distinct from 'string' then raise exception 'invalid_content' using errcode='22023'; end if;
  checkpoint_id=(c->>'id')::uuid;
  if checkpoint_id=any(ids) then raise exception 'duplicate_checkpoint' using errcode='22023'; end if;
  ids=array_append(ids,checkpoint_id);
  foreach k in array array['title','locationDescription','explanation','activityPrompt'] loop
   maximum=case k when 'title' then 160 when 'explanation' then 6000 else 2000 end;
   if jsonb_typeof(c->k) is distinct from 'string' or char_length(c->>k)>maximum then raise exception 'invalid_content' using errcode='22023'; end if;
   if p_publish and k<>'activityPrompt' and btrim(c->>k)='' then raise exception 'invalid_content' using errcode='22023'; end if;
  end loop;
  if c->'coordinates'<>'null'::jsonb then
   if jsonb_typeof(c->'coordinates') is distinct from 'object' or
      (c->'coordinates')-array['lat','lng']<>'{}'::jsonb or
      jsonb_typeof(c#>'{coordinates,lat}') is distinct from 'number' or
      jsonb_typeof(c#>'{coordinates,lng}') is distinct from 'number' then raise exception 'invalid_content' using errcode='22023'; end if;
   if not((c#>>'{coordinates,lat}')::numeric between -90 and 90) or
      not((c#>>'{coordinates,lng}')::numeric between -180 and 180) then raise exception 'invalid_content' using errcode='22023'; end if;
  elsif p_publish then raise exception 'invalid_content' using errcode='22023';
  end if;
  if jsonb_typeof(c->'photos') is distinct from 'array' or jsonb_array_length(c->'photos')<>0 then
   raise exception 'photos_not_ready' using errcode='22023';
  end if;
 end loop;
end $$;

create function public._tour_content(p_id uuid) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('title',t.title,'introduction',t.introduction,'checkpoints',
 coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'title',c.title,
 'coordinates',case when c.latitude is null then 'null'::jsonb else jsonb_build_object('lat',c.latitude,'lng',c.longitude) end,
 'locationDescription',c.location_description,'explanation',c.explanation,'activityPrompt',c.activity_prompt,'photos',c.photos) order by c.position)
 from public.checkpoints c where c.tour_id=t.id),'[]'::jsonb))
 from public.tours t where t.id=p_id
$$;

create function public.get_draft(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.tours;
begin
 select * into t from public.tours where id=p_id and owner_id=auth.uid();
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 return jsonb_build_object('id',t.id,'revision',t.revision,'updated_at',t.updated_at,'content',public._tour_content(t.id));
end $$;

create function public.create_tour(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'sign_in_required' using errcode='28000'; end if;
 insert into public.tours(id,owner_id) values(p_id,auth.uid()) on conflict(id) do nothing;
 return public.get_draft(p_id);
end $$;

create function public.save_tour(p_id uuid,p_expected_revision bigint,p_content jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.tours; c jsonb; pos integer=0;
begin
 select * into t from public.tours where id=p_id and owner_id=auth.uid() for update;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 if p_expected_revision is distinct from t.revision then raise exception 'revision_conflict' using errcode='40001'; end if;
 perform public._validate_tour_content(p_content,false);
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

revoke all on function public._validate_tour_content(jsonb,boolean),public._tour_content(uuid),public.get_draft(uuid),public.create_tour(uuid),public.save_tour(uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.get_draft(uuid),public.create_tour(uuid),public.save_tour(uuid,bigint,jsonb) to authenticated;
commit;
