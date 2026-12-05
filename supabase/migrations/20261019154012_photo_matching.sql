-- Compatible photo metadata; deploy both readers before applying this writer normalization.
begin;
alter function public._validate_tour_content(jsonb,boolean) rename to _validate_photo_content_v1;
create function public._validate_tour_content(p_content jsonb,p_publish boolean default false)
returns void language plpgsql set search_path='' as $$
declare c jsonb; photo jsonb; photos jsonb; checkpoints jsonb='[]'; clean jsonb;
begin
 if jsonb_typeof(p_content->'checkpoints') is distinct from 'array' then raise exception 'invalid_content' using errcode='22023'; end if;
 for c in select value from jsonb_array_elements(p_content->'checkpoints') loop
  if jsonb_typeof(c->'photos') is distinct from 'array' then raise exception 'invalid_content' using errcode='22023'; end if;
  photos='[]';
  for photo in select value from jsonb_array_elements(c->'photos') loop
   if jsonb_typeof(photo) is distinct from 'object' or photo-array['assetId','role','description','useForMatching']<>'{}'::jsonb or
    (photo ? 'useForMatching' and jsonb_typeof(photo->'useForMatching') is distinct from 'boolean') or
    (photo->'useForMatching'='true'::jsonb and photo->>'role' is distinct from 'location') then raise exception 'invalid_content' using errcode='22023'; end if;
   photos=photos||jsonb_build_array(photo-'useForMatching');
  end loop;
  checkpoints=checkpoints||jsonb_build_array(jsonb_set(c,'{photos}',photos));
 end loop;
 clean=jsonb_set(p_content,'{checkpoints}',checkpoints);
 perform public._validate_photo_content_v1(clean,p_publish);
end $$;
create function private.canonical_matching_content(p_id uuid,p_content jsonb)
returns jsonb language plpgsql set search_path='' as $$
declare c jsonb; photo jsonb; previous jsonb; flag boolean; photos jsonb; checkpoints jsonb='[]'; current_content jsonb=public._tour_content(p_id);
begin
 for c in select value from jsonb_array_elements(p_content->'checkpoints') loop
  photos='[]';
  for photo in select value from jsonb_array_elements(c->'photos') loop
   if photo ? 'useForMatching' then flag=(photo->>'useForMatching')::boolean;
   elsif photo->>'role'='location' then
    select old_photo into previous from jsonb_array_elements(current_content->'checkpoints') old_checkpoint,
      jsonb_array_elements(old_checkpoint->'photos') old_photo where old_checkpoint->>'id'=c->>'id' and old_photo->>'assetId'=photo->>'assetId' and old_photo->>'role'='location';
    flag=coalesce((previous->>'useForMatching')::boolean,false);
   else flag=false;
   end if;
   photos=photos||jsonb_build_array(photo||jsonb_build_object('useForMatching',flag));
  end loop;
  checkpoints=checkpoints||jsonb_build_array(jsonb_set(c,'{photos}',photos));
 end loop;
 return jsonb_set(p_content,'{checkpoints}',checkpoints);
end $$;
create or replace function private.set_tour_content(p_id uuid,p_content jsonb)
returns void language plpgsql set search_path='' as $$
declare c jsonb; pos integer=0;
begin
 perform public._validate_tour_content(p_content,false);
 p_content=private.canonical_matching_content(p_id,p_content);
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
revoke all on function public._validate_tour_content(jsonb,boolean),public._validate_photo_content_v1(jsonb,boolean) from public,anon,authenticated,service_role;
revoke all on function private.canonical_matching_content(uuid,jsonb),private.set_tour_content(uuid,jsonb) from public,anon,authenticated,service_role;
commit;