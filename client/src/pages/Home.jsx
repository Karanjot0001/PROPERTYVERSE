
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Crown,
  Users,
  Gamepad2,
  ArrowRight,
  Sparkles,
  ShieldCheck,
  Globe2,
} from "lucide-react";

import { socket } from "../socket";
import { DEFAULT_MAP_SIZE, MAP_LABELS, VALID_MAP_SIZES } from "../data/board";
import { getPlayerId, saveRoomSession, setPlayerId } from "../utils/session";
import "./Home.css";

export default function Home() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const inviteCode = searchParams.get("room")?.trim().toUpperCase().slice(0, 6) || "";

  const [mode, setMode] = useState(() => (inviteCode ? "join" : ""));
  const [playerName, setPlayerName] = useState("");
  const [roomCode, setRoomCode] = useState(() => inviteCode);
  const [mapSize, setMapSize] = useState(DEFAULT_MAP_SIZE);
  const [allowMortgage, setAllowMortgage] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleContinue = (e) => {
    e.preventDefault();
    setError("");

    const name = playerName.trim();
    const code = roomCode.trim().toUpperCase();

    if (!name) {
      setError("Please enter your player name.");
      return;
    }

    if (name.length > 18) {
      setError("Name must be 18 characters or less.");
      return;
    }

    if (mode === "join" && !code) {
      setError("Please enter a room code.");
      return;
    }

    setLoading(true);

    const sendRequest = () => {
      socket.off("connect_error", handleConnectionError);

      const eventName =
        mode === "create" ? "create-room" : "join-room";
      const playerId = getPlayerId();

      const data =
        mode === "create"
          ? {
              playerName: name,
              playerId,
              mapSize,
              settings: { allowMortgage },
            }
          : { playerName: name, roomCode: code, playerId };

      socket.emit(eventName, data, (response) => {
        setLoading(false);

        if (!response?.success) {
          setError(response?.message || "Something went wrong.");
          return;
        }

        if (response.playerId) {
          setPlayerId(response.playerId);
        }
        saveRoomSession({
          roomCode: response.room.code,
          playerName: name,
        });

        const destination =
          response.room.status === "playing"
            ? `/game?room=${response.room.code}`
            : `/lobby?room=${response.room.code}`;

        navigate(destination, {
          state: {
            playerName: name,
            room: response.room,
            roomCode: response.room.code,
            action: mode,
          },
        });
      });
    };

    function handleConnectionError() {
      socket.off("connect", sendRequest);
      setLoading(false);
      setError("Cannot connect to the game server. Please try again.");
    }

    socket.once("connect_error", handleConnectionError);

    if (socket.connected) {
      sendRequest();
    } else {
      socket.once("connect", sendRequest);
      socket.connect();
    }
  };

  return (
    <main className="home-page">
      <nav className="home-navbar">
        <div className="home-brand">
          <div className="brand-icon">
            <Crown size={22} />
          </div>
          <span>
            PROPERTY<span>VERSE</span>
          </span>
        </div>

        <div className="nav-status">
          <span className="status-dot"></span>
          MULTIPLAYER WORLD
        </div>
      </nav>

      <section className="home-content">
        <div className="hero-section">
          <div className="hero-tag">
            <Sparkles size={14} />
            THE ULTIMATE PROPERTY TRADING GAME
          </div>

          <h1>
            BUILD YOUR
            <br />
            <span>EMPIRE.</span>
          </h1>

          <p className="hero-description">
            Buy properties. Make smart deals. Outsmart your friends.
            Become the ultimate real estate tycoon.
          </p>

          <div className="hero-features">
            <div>
              <Users size={17} /> 2–6 Players
            </div>
            <div>
              <Globe2 size={17} /> Online Multiplayer
            </div>
            <div>
              <ShieldCheck size={17} /> Private Rooms
            </div>
          </div>
        </div>

        <div className="entry-card">
          <div className="card-heading">
            <Gamepad2 size={22} />
            <div>
              <h2>Enter the Game</h2>
              <p>Choose how you want to play</p>
            </div>
          </div>

          {!mode ? (
            <div className="mode-options">
              <button
                className="mode-card create-card"
                onClick={() => {
                  setMode("create");
                  setError("");
                }}
              >
                <div className="mode-icon gold-icon">
                  <Crown size={25} />
                </div>

                <div className="mode-text">
                  <h3>Create a Room</h3>
                  <p>Host a new game and invite friends</p>
                </div>

                <ArrowRight size={20} />
              </button>

              <button
                className="mode-card"
                onClick={() => {
                  setMode("join");
                  setError("");
                }}
              >
                <div className="mode-icon cyan-icon">
                  <Users size={25} />
                </div>

                <div className="mode-text">
                  <h3>Join a Room</h3>
                  <p>Enter a room code to join friends</p>
                </div>

                <ArrowRight size={20} />
              </button>
            </div>
          ) : (
            <form className="entry-form" onSubmit={handleContinue}>
              <button
                type="button"
                className="back-button"
                onClick={() => {
                  setMode("");
                  setError("");
                }}
                disabled={loading}
              >
                ← Back
              </button>

              <h3>
                {mode === "create"
                  ? "Create your empire"
                  : "Join your friends"}
              </h3>

              <label>YOUR PLAYER NAME</label>

              <input
                type="text"
                placeholder="Enter your name"
                value={playerName}
                maxLength={18}
                onChange={(e) => setPlayerName(e.target.value)}
                autoFocus
                disabled={loading}
              />

              {mode === "create" && (
                <>
                  <label>MAP SIZE (COUNTRIES &amp; SPACES)</label>
                  <div className="map-size-grid">
                    {VALID_MAP_SIZES.map((size) => (
                      <button
                        type="button"
                        key={size}
                        className={`map-size-option ${
                          mapSize === size ? "selected" : ""
                        }`}
                        onClick={() => setMapSize(size)}
                        disabled={loading}
                      >
                        <strong>{size}</strong>
                        <span>{MAP_LABELS[size].subtitle}</span>
                      </button>
                    ))}
                  </div>

                  <label>ALLOW PROPERTY MORTGAGES?</label>
                  <div className="map-size-grid map-size-grid-2">
                    {[
                      { label: "ON", desc: "Mortgages allowed", val: true },
                      { label: "OFF", desc: "No mortgages", val: false },
                    ].map((opt) => (
                      <button
                        type="button"
                        key={opt.label}
                        className={`map-size-option ${
                          allowMortgage === opt.val ? "selected" : ""
                        }`}
                        onClick={() => setAllowMortgage(opt.val)}
                        disabled={loading}
                      >
                        <strong>{opt.label}</strong>
                        <span>{opt.desc}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {mode === "join" && (
                <>
                  <label>ROOM CODE</label>

                  <input
                    type="text"
                    placeholder="e.g. PV8942"
                    value={roomCode}
                    maxLength={10}
                    onChange={(e) =>
                      setRoomCode(e.target.value.toUpperCase())
                    }
                    disabled={loading}
                  />
                </>
              )}

              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}

              <button
                className="continue-button"
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Connecting..."
                  : mode === "create"
                    ? "Create Room"
                    : "Join Room"}

                {!loading && <ArrowRight size={18} />}
              </button>
            </form>
          )}

          <div className="card-footer">
            <span>PROPERTYVERSE</span>
            <span>YOUR MOVE. YOUR EMPIRE.</span>
          </div>
        </div>
      </section>

      <footer className="home-footer">
        <span>© 2026 PROPERTYVERSE</span>
        <span>STRATEGY · WEALTH · FRIENDSHIP</span>
      </footer>
    </main>
  );
}
