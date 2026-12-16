import { io } from "socket.io-client";
import { getPlayerId } from "./utils/session";

const SERVER_URL =
  import.meta.env.VITE_SERVER_URL?.trim() ||
  `${window.location.protocol}//${window.location.hostname}:3000`;

export const socket = io(SERVER_URL, {
  autoConnect: false,
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 500,
  reconnectionDelayMax: 2500,
  timeout: 15000,
  transports: ["polling", "websocket"],
  auth: (cb) => {
    cb({ playerId: getPlayerId() });
  },
});

export function getServerUrl() {
  return SERVER_URL;
}
