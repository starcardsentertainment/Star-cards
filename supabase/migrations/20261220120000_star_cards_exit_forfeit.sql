-- Star Cards: exiting an active match is a forfeit.
-- In a two-player match, the remaining player wins immediately.
-- In a 3-4 player match, the exiting player is removed and remaining players continue.

create or replace function public.exit_game_room(p_game_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, private
as $function$
declare
  v_user uuid := auth.uid();
  v_game public.games%rowtype;
  v_winner uuid;
  v_remaining_count integer;
  v_next_turn uuid;
begin
  if v_user is null then
    raise exception 'Sign in before leaving a game.';
  end if;

  select * into v_game
  from public.games
  where id = p_game_id
  for update;

  if not found then
    raise exception 'Game not found.';
  end if;

  if not private.is_room_member(v_game.room_id) then
    raise exception 'You are not a player in this room.';
  end if;

  -- An already completed match remains unchanged.
  if v_game.status <> 'active' then
    return jsonb_build_object(
      'finished', true,
      'winner_id', v_game.winner_id,
      'already_finished', true
    );
  end if;

  -- Remove only the exiting player's remaining cards; do not affect opponents.
  delete from public.player_hands
  where game_id = p_game_id
    and player_id = v_user;

  select count(distinct player_id)
    into v_remaining_count
  from public.player_hands
  where game_id = p_game_id;

  if v_remaining_count = 1 then
    select player_id into v_winner
    from public.player_hands
    where game_id = p_game_id
    group by player_id
    limit 1;

    update public.games
    set status = 'finished',
        winner_id = v_winner,
        current_turn = v_winner,
        finished_at = now()
    where id = p_game_id;

    update public.game_rooms
    set status = 'finished'
    where id = v_game.room_id;

    return jsonb_build_object(
      'finished', true,
      'winner_id', v_winner,
      'forfeited_player_id', v_user
    );
  elsif v_remaining_count > 1 then
    if v_game.current_turn = v_user then
      select rp.player_id into v_next_turn
      from public.room_players rp
      join public.player_hands ph
        on ph.player_id = rp.player_id
       and ph.game_id = p_game_id
      group by rp.player_id, rp.seat_number
      order by rp.seat_number
      limit 1;
    else
      v_next_turn := v_game.current_turn;
    end if;

    update public.games
    set current_turn = v_next_turn
    where id = p_game_id;

    return jsonb_build_object(
      'finished', false,
      'winner_id', null,
      'forfeited_player_id', v_user,
      'remaining_players', v_remaining_count
    );
  else
    update public.games
    set status = 'finished',
        winner_id = null,
        finished_at = now()
    where id = p_game_id;

    update public.game_rooms
    set status = 'finished'
    where id = v_game.room_id;

    return jsonb_build_object(
      'finished', true,
      'winner_id', null,
      'forfeited_player_id', v_user
    );
  end if;
end;
$function$;

revoke all on function public.exit_game_room(uuid) from public, anon;
grant execute on function public.exit_game_room(uuid) to authenticated;
