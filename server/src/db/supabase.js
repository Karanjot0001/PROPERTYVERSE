let createClient = null;
try {
  ({ createClient } = require("@supabase/supabase-js"));
} catch {
  createClient = null;
}

const SUPABASE_URL = process.env.SUPABASE_URL?.trim();
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

const supabase =
  createClient && SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false },
      })
    : null;

if (!supabase) {
  console.log(
    "Supabase not configured (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing). Running with in-memory persistence fallback."
  );
} else {
  console.log("Supabase persistence connected.");
}

// Local in-memory fallback stats for current server lifetime when Supabase is unconfigured
const localProfiles = new Map();
const localResults = [];

function isSupabaseEnabled() {
  return Boolean(supabase);
}

async function upsertProfile(playerId, displayName) {
  if (!playerId || !displayName) return null;

  if (!supabase) {
    const existing = localProfiles.get(playerId) || {
      player_id: playerId,
      display_name: displayName,
      games_played: 0,
      games_won: 0,
      total_earnings: 0,
      highest_net_worth: 0,
      updated_at: new Date().toISOString(),
    };
    existing.display_name = displayName;
    existing.updated_at = new Date().toISOString();
    localProfiles.set(playerId, existing);
    return existing;
  }

  const { data, error } = await supabase
    .from("player_profiles")
    .upsert(
      {
        player_id: playerId,
        display_name: displayName,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "player_id" }
    )
    .select()
    .single();

  if (error) {
    console.error("Supabase upsertProfile error:", error.message);
    return null;
  }
  return data;
}

async function saveRoomSnapshot(roomSnapshot) {
  if (!supabase || !roomSnapshot?.code) return;
  const { error } = await supabase.from("game_rooms").upsert(
    {
      room_code: roomSnapshot.code,
      status: roomSnapshot.status,
      host_id: roomSnapshot.hostId,
      state_json: roomSnapshot,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "room_code" }
  );
  if (error) {
    console.error("Supabase saveRoomSnapshot error:", error.message);
  }
}

async function loadRoomSnapshot(roomCode) {
  if (!supabase || !roomCode) return null;
  const { data, error } = await supabase
    .from("game_rooms")
    .select("state_json")
    .eq("room_code", roomCode)
    .single();

  if (error || !data?.state_json) return null;
  return data.state_json;
}

async function deleteRoomSnapshot(roomCode) {
  if (!supabase || !roomCode) return;
  await supabase.from("game_rooms").delete().eq("room_code", roomCode);
}

async function recordCompletedGame(room, winnerSummary) {
  if (!room || !winnerSummary) return;

  const rankings = winnerSummary.rankings || [];
  localResults.unshift({
    room_code: room.code,
    winner_player_id: winnerSummary.playerId,
    winner_name: winnerSummary.playerName,
    turns_played: room.game?.turnNumber || 1,
    players_json: rankings,
    finished_at: new Date().toISOString(),
  });
  if (localResults.length > 50) localResults.length = 50;

  for (const r of rankings) {
    const won = r.playerId === winnerSummary.playerId;
    const prev = localProfiles.get(r.playerId) || {
      player_id: r.playerId,
      display_name: r.name,
      games_played: 0,
      games_won: 0,
      total_earnings: 0,
      highest_net_worth: 0,
    };
    prev.display_name = r.name;
    prev.games_played += 1;
    if (won) prev.games_won += 1;
    prev.total_earnings += Math.max(0, Number(r.netWorth || 0));
    prev.highest_net_worth = Math.max(
      prev.highest_net_worth,
      Number(r.netWorth || 0)
    );
    prev.updated_at = new Date().toISOString();
    localProfiles.set(r.playerId, prev);
  }

  if (!supabase) return;

  const { error: resultErr } = await supabase.from("game_results").insert({
    room_code: room.code,
    winner_player_id: winnerSummary.playerId,
    winner_name: winnerSummary.playerName,
    turns_played: room.game?.turnNumber || 1,
    players_json: rankings,
    finished_at: new Date().toISOString(),
  });
  if (resultErr) {
    console.error("Supabase recordCompletedGame error:", resultErr.message);
  }

  for (const r of rankings) {
    const won = r.playerId === winnerSummary.playerId;
    const { data: existing } = await supabase
      .from("player_profiles")
      .select("*")
      .eq("player_id", r.playerId)
      .maybeSingle();

    const gamesPlayed = (existing?.games_played || 0) + 1;
    const gamesWon = (existing?.games_won || 0) + (won ? 1 : 0);
    const totalEarnings =
      Number(existing?.total_earnings || 0) + Math.max(0, Number(r.netWorth || 0));
    const highestNetWorth = Math.max(
      Number(existing?.highest_net_worth || 0),
      Number(r.netWorth || 0)
    );

    await supabase.from("player_profiles").upsert(
      {
        player_id: r.playerId,
        display_name: r.name,
        games_played: gamesPlayed,
        games_won: gamesWon,
        total_earnings: totalEarnings,
        highest_net_worth: highestNetWorth,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "player_id" }
    );
  }
}

async function getLeaderboard(limit = 20) {
  if (!supabase) {
    return Array.from(localProfiles.values())
      .sort((a, b) => b.games_won - a.games_won || b.total_earnings - a.total_earnings)
      .slice(0, limit);
  }

  const { data, error } = await supabase
    .from("player_profiles")
    .select("*")
    .order("games_won", { ascending: false })
    .order("total_earnings", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Supabase getLeaderboard error:", error.message);
    return [];
  }
  return data || [];
}

async function getProfile(playerId) {
  if (!playerId) return null;
  if (!supabase) {
    return localProfiles.get(playerId) || null;
  }

  const { data, error } = await supabase
    .from("player_profiles")
    .select("*")
    .eq("player_id", playerId)
    .maybeSingle();

  if (error) return null;
  return data;
}

async function getRecentGames(limit = 10) {
  if (!supabase) {
    return localResults.slice(0, limit);
  }

  const { data, error } = await supabase
    .from("game_results")
    .select("*")
    .order("finished_at", { ascending: false })
    .limit(limit);

  if (error) return [];
  return data || [];
}

module.exports = {
  isSupabaseEnabled,
  upsertProfile,
  saveRoomSnapshot,
  loadRoomSnapshot,
  deleteRoomSnapshot,
  recordCompletedGame,
  getLeaderboard,
  getProfile,
  getRecentGames,
};
