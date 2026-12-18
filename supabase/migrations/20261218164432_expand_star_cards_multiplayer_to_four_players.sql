-- Expand Star Cards rooms to 2-4 players.
-- Private hands remain protected by the existing player_hands RLS policy.
-- Every round is resolved atomically by the database; only round results are shared.

alter table public.game_rounds
  add column if not exists round_results jsonb not null default '[]'::jsonb;

create or replace function public.join_game_room(p_room_code text)
returns table(room_id uuid, room_code text)
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_user uuid := auth.uid();
  v_room public.game_rooms%rowtype;
  v_count integer;
  v_next_seat integer;
begin
  if v_user is null then
    raise exception 'Please sign in before joining a room.';
  end if;
  if nullif(trim(p_room_code), '') is null then
    raise exception 'Enter a room code.';
  end if;

  select * into v_room
  from public.game_rooms
  where game_rooms.room_code = upper(trim(p_room_code))
  for update;

  if not found then
    raise exception 'Room not found. Check the code and try again.';
  end if;
  if v_room.status <> 'waiting' then
    raise exception 'This room has already started.';
  end if;

  if exists (
    select 1 from public.room_players rp
    where rp.room_id = v_room.id and rp.player_id = v_user
  ) then
    return query select v_room.id, v_room.room_code;
    return;
  end if;

  select count(*), coalesce(max(seat_number), 0) + 1
    into v_count, v_next_seat
  from public.room_players
  where room_players.room_id = v_room.id;

  if v_count >= 4 then
    raise exception 'This room is full. Star Cards supports up to four players.';
  end if;

  insert into public.profiles (id, username)
  values (v_user, 'Player')
  on conflict (id) do nothing;

  insert into public.room_players (room_id, player_id, seat_number, is_ready)
  values (v_room.id, v_user, v_next_seat, true);

  return query select v_room.id, v_room.room_code;
end;
$function$;

create or replace function public.start_game_room(p_room_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_user uuid := auth.uid();
  v_host uuid;
  v_status text;
  v_players uuid[];
  v_player_count integer;
  v_game_id uuid;
  v_card_count integer;
  v_dealt record;
  v_player_index integer;
  v_card_position integer;
begin
  if v_user is null then
    raise exception 'Please sign in before starting a game.';
  end if;

  select gr.host_id, gr.status
    into v_host, v_status
  from public.game_rooms gr
  where gr.id = p_room_id
  for update;

  if not found then
    raise exception 'Room not found.';
  end if;
  if v_host <> v_user then
    raise exception 'Only the room host can start the game.';
  end if;
  if v_status <> 'waiting' then
    raise exception 'This room has already started.';
  end if;

  select array_agg(rp.player_id order by rp.seat_number)
    into v_players
  from public.room_players rp
  where rp.room_id = p_room_id;

  v_player_count := coalesce(array_length(v_players, 1), 0);
  if v_player_count < 2 or v_player_count > 4 then
    raise exception 'A game needs between two and four players.';
  end if;

  select count(*) into v_card_count from public.celebrities;
  if v_card_count <> 52 then
    raise exception 'The deck must contain exactly 52 cards before starting.';
  end if;

  insert into public.games (room_id, status, current_turn, round_number)
  values (p_room_id, 'active', v_players[1], 1)
  returning id into v_game_id;

  for v_dealt in
    select c.id, row_number() over (order by gen_random_uuid()) as rn
    from public.celebrities c
  loop
    v_player_index := ((v_dealt.rn - 1) % v_player_count) + 1;
    v_card_position := ((v_dealt.rn - 1) / v_player_count)::integer + 1;

    insert into public.player_hands (game_id, player_id, celebrity_id, card_position)
    values (v_game_id, v_players[v_player_index], v_dealt.id, v_card_position);
  end loop;

  update public.game_rooms set status = 'playing' where id = p_room_id;
  return v_game_id;
end;
$function$;

create or replace function public.play_game_round(p_game_id uuid, p_selected_stat text)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_user uuid := auth.uid();
  v_game public.games%rowtype;
  v_player record;
  v_card record;
  v_player_ids uuid[] := array[]::uuid[];
  v_hand_ids uuid[] := array[]::uuid[];
  v_celebrity_ids uuid[] := array[]::uuid[];
  v_values numeric[] := array[]::numeric[];
  v_best_players uuid[] := array[]::uuid[];
  v_round_results jsonb := '[]'::jsonb;
  v_value numeric;
  v_best numeric;
  v_winner uuid;
  v_match_winner uuid;
  v_stat_label text;
  v_next_position integer;
  v_active_count integer;
  v_winner_card_count integer;
  v_finished boolean := false;
  i integer;
begin
  if v_user is null then
    raise exception 'Sign in to play.';
  end if;
  if p_selected_stat not in ('age','experience_years','total_movies','highest_movie_collection','total_collection') then
    raise exception 'Invalid statistic.';
  end if;

  select * into v_game
  from public.games
  where id = p_game_id
  for update;

  if not found then
    raise exception 'Game not found.';
  end if;
  if v_game.status <> 'active' then
    raise exception 'This game has finished.';
  end if;
  if v_game.current_turn <> v_user then
    raise exception 'It is not your turn.';
  end if;
  if not private.is_room_member(v_game.room_id) then
    raise exception 'You are not a player in this room.';
  end if;

  for v_player in
    select rp.player_id, rp.seat_number
    from public.room_players rp
    where rp.room_id = v_game.room_id
      and exists (
        select 1 from public.player_hands ph
        where ph.game_id = p_game_id and ph.player_id = rp.player_id
      )
    order by rp.seat_number
  loop
    select ph.id, ph.celebrity_id, c.name, c.age, c.experience_years,
           c.total_movies, c.total_collection, c.highest_movie_collection
      into v_card
    from public.player_hands ph
    join public.celebrities c on c.id = ph.celebrity_id
    where ph.game_id = p_game_id
      and ph.player_id = v_player.player_id
    order by ph.card_position
    limit 1
    for update of ph;

    if not found then
      raise exception 'A participating player has no remaining card.';
    end if;

    v_value := case p_selected_stat
      when 'age' then v_card.age::numeric
      when 'experience_years' then v_card.experience_years::numeric
      when 'total_movies' then v_card.total_movies::numeric
      when 'highest_movie_collection' then v_card.highest_movie_collection
      when 'total_collection' then v_card.total_collection
    end;

    if v_value is null then
      raise exception 'A card is missing the selected statistic.';
    end if;

    v_player_ids := array_append(v_player_ids, v_player.player_id);
    v_hand_ids := array_append(v_hand_ids, v_card.id);
    v_celebrity_ids := array_append(v_celebrity_ids, v_card.celebrity_id);
    v_values := array_append(v_values, v_value);

    v_round_results := v_round_results || jsonb_build_array(
      jsonb_build_object(
        'player_id', v_player.player_id,
        'seat_number', v_player.seat_number,
        'celebrity_id', v_card.celebrity_id,
        'card_name', v_card.name,
        'value', v_value
      )
    );

    if v_best is null
       or (p_selected_stat = 'age' and v_value < v_best)
       or (p_selected_stat <> 'age' and v_value > v_best) then
      v_best := v_value;
      v_best_players := array[v_player.player_id];
    elsif v_value = v_best then
      v_best_players := array_append(v_best_players, v_player.player_id);
    end if;
  end loop;

  if coalesce(array_length(v_player_ids, 1), 0) < 2 then
    raise exception 'At least two players must still have cards to continue.';
  end if;

  -- A top-value tie goes to the selecting player if they are tied;
  -- otherwise the earliest tied seat wins.
  v_winner := v_best_players[1];
  if v_user = any(v_best_players) then
    v_winner := v_user;
  end if;

  v_stat_label := case p_selected_stat
    when 'age' then 'Age'
    when 'experience_years' then 'Experience'
    when 'total_movies' then 'Movies'
    when 'highest_movie_collection' then 'Highest grossing film'
    else 'Total collection'
  end;

  delete from public.player_hands
  where id = any(v_hand_ids);

  for i in 1..array_length(v_celebrity_ids, 1) loop
    select coalesce(max(card_position), 0) + 1
      into v_next_position
    from public.player_hands
    where game_id = p_game_id and player_id = v_winner;

    insert into public.player_hands (game_id, player_id, celebrity_id, card_position)
    values (p_game_id, v_winner, v_celebrity_ids[i], v_next_position);
  end loop;

  insert into public.game_rounds (
    game_id, round_number, selected_stat, player_one, player_two,
    player_one_value, player_two_value, winner_id, round_results
  )
  values (
    p_game_id, v_game.round_number, p_selected_stat, v_player_ids[1], v_player_ids[2],
    v_values[1], v_values[2], v_winner, v_round_results
  );

  select count(*) into v_winner_card_count
  from public.player_hands
  where game_id = p_game_id and player_id = v_winner;

  select count(distinct player_id) into v_active_count
  from public.player_hands
  where game_id = p_game_id;

  if v_active_count = 1 then
    select player_id into v_match_winner
    from public.player_hands
    where game_id = p_game_id
    group by player_id
    limit 1;

    v_finished := true;
    update public.games
    set status = 'finished', winner_id = v_match_winner, current_turn = v_match_winner, finished_at = now()
    where id = p_game_id;
    update public.game_rooms set status = 'finished' where id = v_game.room_id;
  else
    update public.games
    set current_turn = v_winner, round_number = round_number + 1
    where id = p_game_id;
  end if;

  return jsonb_build_object(
    'round_number', v_game.round_number,
    'selected_stat', p_selected_stat,
    'stat_label', v_stat_label,
    'round_results', v_round_results,
    'winner_id', v_winner,
    'match_winner_id', v_match_winner,
    'winner_cards', v_winner_card_count,
    'active_players', v_active_count,
    'finished', v_finished
  );
end;
$function$;

revoke all on function public.join_game_room(text) from public, anon;
revoke all on function public.start_game_room(uuid) from public, anon;
revoke all on function public.play_game_round(uuid, text) from public, anon;
grant execute on function public.join_game_room(text) to authenticated;
grant execute on function public.start_game_room(uuid) to authenticated;
grant execute on function public.play_game_round(uuid, text) to authenticated;
