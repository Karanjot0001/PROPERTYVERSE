import { useEffect, useState } from "react";
import { BookOpen, Crown, Trophy, User, X } from "lucide-react";
import { formatMoney, getBoardConfig } from "../data/board";
import { getServerUrl } from "../socket";

export function RulesModal({ onClose }) {
  return (
    <div className="property-modal-overlay">
      <div className="property-modal manager-modal">
        <div className="manager-header">
          <div>
            <span className="modal-eyebrow">OFFICIAL GAMEPLAY</span>
            <h2>
              <BookOpen size={20} style={{ verticalAlign: "middle", marginRight: 6 }} />
              PROPERTYVERSE Rules
            </h2>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="info-scroll">
          <div className="rule-block">
            <h3>1. Movement &amp; Start</h3>
            <p>
              Roll 2 six-sided dice on your turn. Passing or landing on{" "}
              <strong>Start</strong> awards <strong>$200</strong>. Rolling doubles
              gives an extra roll (3 consecutive doubles send you to Jail).
            </p>
          </div>
          <div className="rule-block">
            <h3>2. Buying &amp; Auctions</h3>
            <p>
              When you land on an unowned property, Airport, or Utility, buy it at
              listed price or start a live room auction where all solvent players
              can bid (+$5, +$10, +$100).
            </p>
          </div>
          <div className="rule-block">
            <h3>3. Rent &amp; Monopolies</h3>
            <p>
              Owning all cities in a color group doubles unbuilt rent and unlocks
              building up to 4 houses and 1 hotel (evenly across the group).
              Airports pay $25 / $50 / $100 / $200 based on count owned; Utilities
              pay 4× or 10× the dice roll.
            </p>
          </div>
          <div className="rule-block">
            <h3>4. Mortgages &amp; Trades</h3>
            <p>
              Mortgage unbuilt properties for 50% of purchase price (collects $0
              rent while mortgaged; unmortgage for +10% interest). Propose cash and
              unbuilt property trades in the Trade Center.
            </p>
          </div>
          <div className="rule-block">
            <h3>5. Jail &amp; Winning</h3>
            <p>
              Escape Jail by paying $50 bail before rolling, rolling doubles, or
              automatically after 3 turns. Eliminate opponents via rent and taxes
              until only one solvent empire remains!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LeaderboardModal({ mapSize, players, propertyStates, onClose }) {
  const spaces = getBoardConfig(mapSize).spaces;
  const [globalLeaders, setGlobalLeaders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch(`${getServerUrl()}/api/leaderboard`)
      .then((r) => r.json())
      .then((data) => {
        if (active && Array.isArray(data?.leaders)) {
          setGlobalLeaders(data.leaders);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const roomStandings = [...players]
    .map((p) => {
      let worth = p.bankrupt ? 0 : Number(p.money || 0);
      for (const idx of p.properties || []) {
        const sp = spaces[idx];
        const st = propertyStates?.[idx];
        if (!sp) continue;
        worth += st?.mortgaged ? Math.floor(sp.price / 2) : sp.price;
        if (sp.houseCost && st?.houses) worth += st.houses * sp.houseCost;
      }
      return { ...p, netWorth: worth };
    })
    .sort((a, b) => b.netWorth - a.netWorth);

  return (
    <div className="property-modal-overlay">
      <div className="property-modal manager-modal">
        <div className="manager-header">
          <div>
            <span className="modal-eyebrow">STANDINGS &amp; RANKINGS</span>
            <h2>
              <Trophy size={20} style={{ verticalAlign: "middle", marginRight: 6 }} />
              Leaderboard
            </h2>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="info-scroll">
          <h3 className="section-subhead">Current Room Net Worth</h3>
          <div className="manager-list">
            {roomStandings.map((p, i) => (
              <div className="manager-item" key={p.id}>
                <div
                  className="manager-color-bar"
                  style={{ background: p.color }}
                />
                <div className="manager-info">
                  <strong>
                    #{i + 1} {p.name}
                    {p.bankrupt && <span className="mortgaged-pill">BANKRUPT</span>}
                  </strong>
                  <span>
                    Cash: {formatMoney(p.money)} · Properties: {p.properties?.length || 0}
                  </span>
                </div>
                <strong style={{ color: "#00e69a", fontSize: 13 }}>
                  {formatMoney(p.netWorth)}
                </strong>
              </div>
            ))}
          </div>

          <h3 className="section-subhead" style={{ marginTop: 14 }}>
            Global Tycoon Rankings
          </h3>
          {loading ? (
            <p>Loading global leaderboard...</p>
          ) : globalLeaders.length === 0 ? (
            <p>Complete a match to record global rankings.</p>
          ) : (
            <div className="manager-list">
              {globalLeaders.map((entry, idx) => (
                <div className="manager-item" key={entry.player_id}>
                  <div className="manager-info">
                    <strong>
                      #{idx + 1} {entry.display_name}
                    </strong>
                    <span>
                      Wins: {entry.games_won} / {entry.games_played} games
                    </span>
                  </div>
                  <strong style={{ color: "#ffc83d", fontSize: 12 }}>
                    {formatMoney(entry.total_earnings)}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ProfileModal({ me, playerId, onClose }) {
  const [profile, setProfile] = useState(null);
  const [displayName, setDisplayName] = useState(me?.name || "");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`${getServerUrl()}/api/profile/${encodeURIComponent(playerId)}`)
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.profile) {
          setProfile(data.profile);
          setDisplayName(data.profile.display_name || me?.name || "");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [playerId, me?.name]);

  const saveProfile = async (e) => {
    e.preventDefault();
    setStatusMsg("");
    try {
      const res = await fetch(`${getServerUrl()}/api/profile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId, displayName: displayName.trim() }),
      });
      const data = await res.json();
      if (data?.ok) {
        setProfile(data.profile);
        setStatusMsg("Profile saved.");
      } else {
        setStatusMsg(data?.message || "Could not save profile.");
      }
    } catch {
      setStatusMsg("Server unreachable.");
    }
  };

  return (
    <div className="property-modal-overlay">
      <div className="property-modal manager-modal">
        <div className="manager-header">
          <div>
            <span className="modal-eyebrow">PLAYER IDENTITY</span>
            <h2>
              <User size={20} style={{ verticalAlign: "middle", marginRight: 6 }} />
              Profile
            </h2>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="info-scroll">
          <div className="rule-block">
            <p>
              Session ID: <code>{playerId}</code>
            </p>
            <p>
              Current Room Balance: <strong>{formatMoney(me?.money ?? 0)}</strong> ·{" "}
              Properties: <strong>{me?.properties?.length ?? 0}</strong>
            </p>
            {profile && (
              <p>
                Lifetime Record: <strong>{profile.games_won} wins</strong> in{" "}
                <strong>{profile.games_played} games</strong> · Best Net Worth:{" "}
                <strong>{formatMoney(profile.highest_net_worth)}</strong>
              </p>
            )}
          </div>

          <form className="trade-form" onSubmit={saveProfile}>
            <label className="trade-label">
              Saved Display Name
              <input
                value={displayName}
                maxLength={18}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </label>
            <button type="submit" className="trade-submit-btn">
              Update Saved Profile
            </button>
            {statusMsg && <p style={{ color: "#00e69a", margin: 0 }}>{statusMsg}</p>}
          </form>
        </div>
      </div>
    </div>
  );
}

export function VictoryModal({ winner, isHost, onRematch, onLeave }) {
  if (!winner) return null;

  return (
    <div className="property-modal-overlay">
      <div className="property-modal manager-modal">
        <span className="modal-eyebrow">GAME COMPLETE</span>
        <div style={{ textAlign: "center" }}>
          <Crown size={44} color="#ffc83d" />
          <h2>{winner.playerName} Wins!</h2>
          <p>
            Winning Empire Net Worth:{" "}
            <strong style={{ color: "#00e69a" }}>
              {formatMoney(winner.netWorth)}
            </strong>
          </p>
        </div>

        <div className="manager-list" style={{ marginBottom: 14 }}>
          {(winner.rankings || []).map((r, i) => (
            <div className="manager-item" key={r.playerId}>
              <div
                className="manager-color-bar"
                style={{ background: r.color }}
              />
              <div className="manager-info">
                <strong>
                  #{i + 1} {r.name}
                  {r.bankrupt && <span className="mortgaged-pill">ELIMINATED</span>}
                </strong>
                <span>Properties: {r.propertiesCount}</span>
              </div>
              <strong style={{ color: "#ffc83d" }}>
                {formatMoney(r.netWorth)}
              </strong>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          {isHost && (
            <button
              type="button"
              className="buy-property-modal"
              onClick={onRematch}
            >
              Play Rematch
            </button>
          )}
          <button
            type="button"
            className="start-auction-modal"
            onClick={onLeave}
          >
            Back to Home
          </button>
        </div>
      </div>
    </div>
  );
}
