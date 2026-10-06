-- Keep the returned revision and checkpoint rows consistent during concurrent saves.
begin;
create or replace function public.get_draft(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.tours;
begin
 select * into t from public.tours where id=p_id and owner_id=auth.uid() for share;
 if not found then raise exception 'not_found' using errcode='P0002'; end if;
 return jsonb_build_object('id',t.id,'revision',t.revision,'updated_at',t.updated_at,'content',public._tour_content(t.id));
end $$;
revoke all on function public.get_draft(uuid) from public,anon;
grant execute on function public.get_draft(uuid) to authenticated;
commit;
