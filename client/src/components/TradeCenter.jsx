import { useState } from "react";
import { Check, Clock, Handshake, Shield, X } from "lucide-react";
import { formatMoney, getBoardConfig } from "../data/board";
import { socket } from "../socket";

export default function TradeCenter({ roomCode, mapSize, players, me, trades }) {
  const spaces = getBoardConfig(mapSize).spaces;
  const partners = players.filter((p) => p.id !== me?.id && !p.bankrupt);

  const [partnerId, setPartnerId] = useState("");
  const [offerCash, setOfferCash] = useState(0);
  const [requestCash, setRequestCash] = useState(0);
  const [offerProps, setOfferProps] = useState([]);
  const [requestProps, setRequestProps] = useState([]);
  const [tradeError, setTradeError] = useState("");

  const activePartnerId =
    partners.some((p) => p.id === partnerId) ? partnerId : partners[0]?.id || "";
  const partner = partners.find((p) => p.id === activePartnerId) || null;

  const toggleItem = (list, setter, value) => {
    setter(
      list.includes(value) ? list.filter((item) => item !== value) : [...list, value]
    );
  };

  const handlePropose = (event) => {
    event.preventDefault();
    if (!partner || !me) return;
    setTradeError("");

    socket.emit(
      "propose-trade",
      {
        roomCode,
        toPlayerId: partner.id,
        offerCash: Number(offerCash || 0),
        offerProperties: offerProps,
        requestCash: Number(requestCash || 0),
        requestProperties: requestProps,
      },
      (res) => {
        if (!res?.success) {
          setTradeError(res?.message || "Could not send trade offer.");
          return;
        }
        setOfferCash(0);
        setRequestCash(0);
        setOfferProps([]);
        setRequestProps([]);
      }
    );
  };

  const respondTrade = (tradeId, accept) => {
    setTradeError("");
    socket.emit("respond-trade", { roomCode, tradeId, accept }, (res) => {
      if (!res?.success) {
        setTradeError(res?.message || "Could not respond to trade.");
      }
    });
  };

  const cancelTrade = (tradeId) => {
    setTradeError("");
    socket.emit("cancel-trade", { roomCode, tradeId }, (res) => {
      if (!res?.success) {
        setTradeError(res?.message || "Could not cancel trade.");
      }
    });
  };

  const pendingTrades = (trades || []).filter((t) => t.status === "pending");

  return (
    <div className="trade-content">
      <div className="trade-heading">
        <Handshake size={20} />
        <div>
          <h3>Trade Center</h3>
          <p>Propose cash &amp; property deals.</p>
        </div>
      </div>

      {tradeError && <p className="auction-error">{tradeError}</p>}

      {partners.length > 0 && me && !me.bankrupt && (
        <form className="trade-form" onSubmit={handlePropose}>
          <label className="trade-label">
            Trade With
            <select
              value={activePartnerId}
              onChange={(e) => {
                setPartnerId(e.target.value);
                setRequestProps([]);
              }}
            >
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatMoney(p.money)})
                </option>
              ))}
            </select>
          </label>

          <div className="trade-cash-row">
            <label className="trade-label">
              Offer Cash
              <input
                type="number"
                min={0}
                max={me.money}
                value={offerCash}
                onChange={(e) => setOfferCash(e.target.value)}
              />
            </label>
            <label className="trade-label">
              Request Cash
              <input
                type="number"
                min={0}
                max={partner?.money ?? 0}
                value={requestCash}
                onChange={(e) => setRequestCash(e.target.value)}
              />
            </label>
          </div>

          {me.properties?.length > 0 && (
            <div className="trade-prop-box">
              <span>Your Properties:</span>
              <div className="trade-prop-chips">
                {me.properties.map((idx) => (
                  <button
                    type="button"
                    key={idx}
                    className={`trade-chip ${offerProps.includes(idx) ? "selected" : ""}`}
                    onClick={() => toggleItem(offerProps, setOfferProps, idx)}
                  >
                    {spaces[idx]?.flag ? `${spaces[idx].flag} ` : ""}
                    {spaces[idx]?.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {partner?.properties?.length > 0 && (
            <div className="trade-prop-box">
              <span>{partner.name}&apos;s Properties:</span>
              <div className="trade-prop-chips">
                {partner.properties.map((idx) => (
                  <button
                    type="button"
                    key={idx}
                    className={`trade-chip ${requestProps.includes(idx) ? "selected" : ""}`}
                    onClick={() => toggleItem(requestProps, setRequestProps, idx)}
                  >
                    {spaces[idx]?.flag ? `${spaces[idx].flag} ` : ""}
                    {spaces[idx]?.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button type="submit" className="trade-submit-btn">
            Send Trade Offer
          </button>
        </form>
      )}

      {pendingTrades.length === 0 ? (
        <div className="trade-empty">
          <Clock size={22} />
          <strong>No active trade offers</strong>
        </div>
      ) : (
        <div className="trade-list">
          {pendingTrades.map((trade) => {
            const from = players.find((p) => p.id === trade.fromPlayerId);
            const to = players.find((p) => p.id === trade.toPlayerId);
            const isIncoming = me?.id === trade.toPlayerId;
            const isOutgoing = me?.id === trade.fromPlayerId;

            return (
              <div className="trade-offer-card" key={trade.id}>
                <div className="trade-offer-title">
                  <strong>{from?.name || "Player"}</strong> →{" "}
                  <strong>{to?.name || "Player"}</strong>
                </div>
                <div className="trade-offer-details">
                  <div>
                    Offers:{" "}
                    {trade.offerCash > 0 ? formatMoney(trade.offerCash) : "$0"}
                    {trade.offerProperties.length > 0 &&
                      ` + ${trade.offerProperties
                        .map((i) => spaces[i]?.name)
                        .join(", ")}`}
                  </div>
                  <div>
                    Requests:{" "}
                    {trade.requestCash > 0 ? formatMoney(trade.requestCash) : "$0"}
                    {trade.requestProperties.length > 0 &&
                      ` + ${trade.requestProperties
                        .map((i) => spaces[i]?.name)
                        .join(", ")}`}
                  </div>
                </div>

                {isIncoming && (
                  <div className="trade-offer-actions">
                    <button
                      type="button"
                      className="mgr-btn mgr-build"
                      onClick={() => respondTrade(trade.id, true)}
                    >
                      <Check size={13} /> Accept
                    </button>
                    <button
                      type="button"
                      className="mgr-btn mgr-sell"
                      onClick={() => respondTrade(trade.id, false)}
                    >
                      <X size={13} /> Decline
                    </button>
                  </div>
                )}

                {isOutgoing && (
                  <div className="trade-offer-actions">
                    <button
                      type="button"
                      className="mgr-btn mgr-sell"
                      onClick={() => cancelTrade(trade.id)}
                    >
                      Cancel Offer
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="trade-note">
        <Shield size={14} />
        Server-validated atomic trades
      </div>
    </div>
  );
}
