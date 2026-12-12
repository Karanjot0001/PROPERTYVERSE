const PLAYER_ID_KEY = "propertyverse_player_id";
const ROOM_SESSION_KEY = "propertyverse_room_session";

function generateUuid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `player_${crypto.randomUUID()}`;
  }
  return `player_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getPlayerId() {
  let id = sessionStorage.getItem(PLAYER_ID_KEY);
  if (!id) {
    id = generateUuid();
    sessionStorage.setItem(PLAYER_ID_KEY, id);
  }
  return id;
}

export function setPlayerId(id) {
  if (id) {
    sessionStorage.setItem(PLAYER_ID_KEY, id);
  }
}

export function saveRoomSession(session) {
  if (!session?.roomCode) return;
  sessionStorage.setItem(
    ROOM_SESSION_KEY,
    JSON.stringify({
      roomCode: String(session.roomCode).toUpperCase(),
      playerName: session.playerName || "",
      playerId: getPlayerId(),
    })
  );
}

export function getRoomSession() {
  try {
    const raw = sessionStorage.getItem(ROOM_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearRoomSession() {
  sessionStorage.removeItem(ROOM_SESSION_KEY);
}
