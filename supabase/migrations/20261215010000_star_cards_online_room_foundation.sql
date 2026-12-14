-- Star Cards online multiplayer foundation
-- Auth profile bootstrap plus atomic room creation, joining, and dealing.

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  chosen_name text;
begin
  chosen_name := nullif(trim(new.raw_user_meta_data ->> 'username'), '');
  if chosen_name is null then
    chosen_name := nullif(split_part(coalesce(new.email, ''), '@', 1), '');
  end if;
  insert into public.profiles (id, username)
  values (new.id, coalesce(chosen_name, 'Player'))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_star_cards on auth.users;
create trigger on_auth_user_created_star_cards
  after insert on auth.users
  for each row execute function private.handle_new_user();

create or replace function public.create_game_room()
returns table(room_id uuid, room_code text)
language plpgsql
security definer
set search_path = pg_catalog, public, private, extensions
as $
declare
  v_user uuid := auth.uid();
  v_room_id uuid;
  v_code text;
begin
  if v_user is null then
    raise exception 'Please sign in before creating a room.';
  end if;
  insert into public.profiles (id, username)
  values (v_user, 'Player')
  on conflict (id) do nothing;
  loop
    v_code := upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 6));
    begin
      insert into public.game_rooms (room_code, host_id, status)
      values (v_code, v_user, 'waiting')
      returning id into v_room_id;
      exit;
    exception when unique_violation then
      -- Retry a rare room-code collision.
    end;
  end loop;
  insert into public.room_players (room_id, player_id, seat_number, is_ready)
  values (v_room_id, v_user, 1, true);
  return query select v_room_id, v_code;
end;
$$;

create or replace function public.join_game_room(p_room_code text)
returns table(room_id uuid, room_code text)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_user uuid := auth.uid();
  v_room public.game_rooms%rowtype;
  v_count integer;
begin
  if v_user is null then
    raise exception 'Please sign in before joining a room.';
  end if;
  if nullif(trim(p_room_code), '') is null then
    raise exception 'Enter a room code.';
  end if;
  select * into v_room from public.game_rooms
  where game_rooms.room_code = upper(trim(p_room_code)) for update;
  if not found then raise exception 'Room not found. Check the code and try again.'; end if;
  if v_room.status <> 'waiting' then raise exception 'This room has already started.'; end if;
  if exists (select 1 from public.room_players rp where rp.room_id=v_room.id and rp.player_id=v_user) then
    return query select v_room.id, v_room.room_code; return;
  end if;
  select count(*) into v_count from public.room_players rp where rp.room_id=v_room.id;
  if v_count >= 2 then raise exception 'This room is full.'; end if;
  insert into public.profiles (id, username) values (v_user, 'Player') on conflict (id) do nothing;
  insert into public.room_players (room_id, player_id, seat_number, is_ready)
  values (v_room.id, v_user, 2, true);
  return query select v_room.id, v_room.room_code;
end;
$$;

create or replace function public.start_game_room(p_room_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $$
declare
  v_user uuid := auth.uid();
  v_host uuid;
  v_status text;
  v_players uuid[];
  v_game_id uuid;
  v_card_count integer;
begin
  if v_user is null then raise exception 'Please sign in before starting a game.'; end if;
  select gr.host_id, gr.status into v_host, v_status
  from public.game_rooms gr where gr.id=p_room_id for update;
  if not found then raise exception 'Room not found.'; end if;
  if v_host <> v_user then raise exception 'Only the room host can start the game.'; end if;
  if v_status <> 'waiting' then raise exception 'This room has already started.'; end if;
  select array_agg(rp.player_id order by rp.seat_number) into v_players
  from public.room_players rp where rp.room_id=p_room_id;
  if coalesce(array_length(v_players,1),0) <> 2 then
    raise exception 'A second player must join before the game can start.';
  end if;
  select count(*) into v_card_count from public.celebrities;
  if v_card_count <> 52 then raise exception 'The deck must contain exactly 52 cards before starting.'; end if;
  insert into public.games (room_id,status,current_turn,round_number)
  values (p_room_id,'active',v_players[1],1) returning id into v_game_id;
  insert into public.player_hands (game_id,player_id,celebrity_id,card_position)
  select v_game_id, v_players[case when dealt.rn % 2 = 1 then 1 else 2 end],
    dealt.id, ((dealt.rn + 1) / 2)::integer
  from (select c.id,row_number() over(order by gen_random_uuid()) as rn from public.celebrities c) dealt;
  update public.game_rooms set status='playing' where id=p_room_id;
  return v_game_id;
end;
$$;

revoke all on function public.create_game_room() from public, anon;
revoke all on function public.join_game_room(text) from public, anon;
revoke all on function public.start_game_room(uuid) from public, anon;
grant execute on function public.create_game_room() to authenticated;
grant execute on function public.join_game_room(text) to authenticated;
grant execute on function public.start_game_room(uuid) to authenticated;
