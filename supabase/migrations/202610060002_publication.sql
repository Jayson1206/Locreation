-- A publication is an immutable content snapshot, replaced atomically on publish.
begin;
create table public.publications(
 tour_id uuid primary key references public.tours(id) on delete cascade,
 share_id uuid not null unique default gen_random_uuid(),
 revision bigint not null check(revision>0),draft_revision bigint not null,
 content jsonb not null,is_published boolean not null default true,
 published_at timestamptz not null default now()
);
alter table public.publications enable row level security;
create policy owner_reads_publication on public.publications for select to authenticated using(exists(select 1 from public.tours t where t.id=tour_id and t.owner_id=(select auth.uid())));
revoke all on public.publications from public,anon,authenticated;
grant select on public.publications to authenticated;

create function public.list_tours() returns jsonb language sql security definer stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,'revision',t.revision,'updated_at',t.updated_at,
 'share_id',p.share_id,'published_draft_revision',p.draft_revision,'is_published',coalesce(p.is_published,false)) order by t.updated_at desc),'[]'::jsonb)
 from public.tours t left join public.publications p on p.tour_id=t.id where t.owner_id=auth.uid()
$$;
create function public.publish_tour(p_id uuid,p_expected_revision bigint) returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.tours; p public.publications; content_snapshot jsonb;
begin
 select * into t from public.tours where id=p_id and owner_id=auth.uid() for update;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 if p_expected_revision is distinct from t.revision then raise exception 'revision_conflict' using errcode='40001'; end if;
 content_snapshot=public._tour_content(p_id);
 perform public._validate_tour_content(content_snapshot,true);
 select * into p from public.publications where tour_id=p_id;
 if not found then
  insert into public.publications(tour_id,revision,draft_revision,content) values(p_id,1,t.revision,content_snapshot) returning * into p;
 elsif not p.is_published or p.draft_revision<>t.revision then
  update public.publications set revision=revision+1,draft_revision=t.revision,content=content_snapshot,is_published=true,published_at=now()
  where tour_id=p_id returning * into p;
 end if;
 return jsonb_build_object('share_id',p.share_id,'revision',p.revision,'published_at',p.published_at,'content',p.content);
end $$;
create function public.unpublish_tour(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 perform 1 from public.tours where id=p_id and owner_id=auth.uid() for update;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 update public.publications set is_published=false where tour_id=p_id;
end $$;
create function public.get_public_tour(p_share_id uuid) returns jsonb language sql security definer stable set search_path='' as $$
 select jsonb_build_object('share_id',p.share_id,'revision',p.revision,'published_at',p.published_at,'content',p.content)
 from public.publications p where p.share_id=p_share_id and p.is_published
$$;
revoke all on function public.list_tours(),public.publish_tour(uuid,bigint),public.unpublish_tour(uuid),public.get_public_tour(uuid) from public,anon,authenticated;
grant execute on function public.list_tours(),public.publish_tour(uuid,bigint),public.unpublish_tour(uuid) to authenticated;
grant execute on function public.get_public_tour(uuid) to anon,authenticated;
commit;
