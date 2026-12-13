import { useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Clock,
  Handshake,
  Maximize2,
  Shield,
  X,
} from "lucide-react";
import { formatMoney, getBoardConfig } from "../data/board";
import { socket } from "../socket";
import CountryFlag from "./CountryFlag";

export default function TradeCenter({
  roomCode,
  mapSize,
  players,
  me,
  trades,
  onOpenModal,
  onCounterInModal,
  initialCounterTrade = null,
  isModal = false,
}) {
  const spaces = getBoardConfig(mapSize).spaces;
  const partners = players.filter((p) => p.id !== me?.id && !p.bankrupt);

  const [counteringTrade, setCounteringTrade] = useState(
    () => initialCounterTrade
  );
  const [partnerId, setPartnerId] = useState(
    () => initialCounterTrade?.fromPlayerId || ""
  );
  const [offerCash, setOfferCash] = useState(
    () => initialCounterTrade?.requestCash ?? 0
  );
  const [requestCash, setRequestCash] = useState(
    () => initialCounterTrade?.offerCash ?? 0
  );
  const [offerProps, setOfferProps] = useState(
    () => initialCounterTrade?.requestProperties || []
  );
  const [requestProps, setRequestProps] = useState(
    () => initialCounterTrade?.offerProperties || []
  );
  const [tradeError, setTradeError] = useState("");
  const [tradeSuccess, setTradeSuccess] = useState("");

  const activePartnerId = counteringTrade
    ? counteringTrade.fromPlayerId
    : partners.some((p) => p.id === partnerId)
      ? partnerId
      : partners[0]?.id || "";
  const partner = partners.find((p) => p.id === activePartnerId) || null;

  const toggleItem = (list, setter, value) => {
    setter(
      list.includes(value)
        ? list.filter((item) => item !== value)
        : [...list, value]
    );
  };

  const renderPropChipContent = (idx) => {
    const sp = spaces[idx];
    if (!sp) return `#${idx}`;
    return (
      <>
        {sp.countryCode && (
          <CountryFlag code={sp.countryCode} className="inline-flag" />
        )}{" "}
        {sp.name}
      </>
    );
  };

  const startCounterOffer = (trade) => {
    if (!isModal && onCounterInModal) {
      onCounterInModal(trade);
      return;
    }
    setTradeError("");
    setTradeSuccess("");
    setCounteringTrade(trade);
    setPartnerId(trade.fromPlayerId);
    setOfferCash(trade.requestCash ?? 0);
    setRequestCash(trade.offerCash ?? 0);
    setOfferProps([...(trade.requestProperties || [])]);
    setRequestProps([...(trade.offerProperties || [])]);
  };

  const cancelCounterMode = () => {
    setCounteringTrade(null);
    setOfferCash(0);
    setRequestCash(0);
    setOfferProps([]);
    setRequestProps([]);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!partner || !me) return;
    setTradeError("");
    setTradeSuccess("");

    const isCounter = Boolean(counteringTrade);
    const eventName = isCounter ? "counter-trade" : "propose-trade";
    const payload = isCounter
      ? {
          roomCode,
          tradeId: counteringTrade.id,
          offerCash: Number(offerCash || 0),
          offerProperties: offerProps,
          requestCash: Number(requestCash || 0),
          requestProperties: requestProps,
        }
      : {
          roomCode,
          toPlayerId: partner.id,
          offerCash: Number(offerCash || 0),
          offerProperties: offerProps,
          requestCash: Number(requestCash || 0),
          requestProperties: requestProps,
        };

    socket.emit(eventName, payload, (res) => {
      if (!res?.success) {
        setTradeError(res?.message || "Could not send trade offer.");
        return;
      }
      setCounteringTrade(null);
      setOfferCash(0);
      setRequestCash(0);
      setOfferProps([]);
      setRequestProps([]);
      setTradeSuccess(
        isCounter
          ? `Counter-offer sent to ${partner.name}!`
          : `Trade offer sent to ${partner.name}!`
      );
    });
  };

  const respondTrade = (tradeId, accept) => {
    setTradeError("");
    setTradeSuccess("");
    socket.emit("respond-trade", { roomCode, tradeId, accept }, (res) => {
      if (!res?.success) {
        setTradeError(res?.message || "Could not respond to trade.");
      }
    });
  };

  const cancelTrade = (tradeId) => {
    setTradeError("");
    setTradeSuccess("");
    socket.emit("cancel-trade", { roomCode, tradeId }, (res) => {
      if (!res?.success) {
        setTradeError(res?.message || "Could not cancel trade.");
      }
    });
  };

  const pendingTrades = (trades || []).filter((t) => t.status === "pending");

  return (
    <div className={`trade-content ${isModal ? "trade-modal-content" : ""}`}>
      {!isModal ? (
        <div className="trade-heading-row">
          <div className="trade-heading">
            <Handshake size={20} />
            <div>
              <h3>Trade Center</h3>
              <p>Trade cash, countries, or negotiate.</p>
            </div>
          </div>
          {onOpenModal && (
            <button
              type="button"
              className="mgr-btn mgr-unmortgage"
              onClick={onOpenModal}
              title="Open full Trade Center window"
            >
              <Maximize2 size={12} /> Expand
            </button>
          )}
        </div>
      ) : (
        <p className="trade-modal-subtitle">
          {counteringTrade
            ? `Negotiating counter-offer with ${partner?.name || "player"} — adjust cash or countries below.`
            : "Select cash and countries to offer, request, or negotiate."}
        </p>
      )}

      {tradeError && <p className="auction-error">{tradeError}</p>}
      {tradeSuccess && <p className="trade-success-msg">{tradeSuccess}</p>}

      {/* PENDING OFFERS ALWAYS SHOWN FIRST AT THE TOP */}
      {pendingTrades.length > 0 ? (
        <div className="trade-list">
          {pendingTrades.map((trade) => {
            const from = players.find((p) => p.id === trade.fromPlayerId);
            const to = players.find((p) => p.id === trade.toPlayerId);
            const isIncoming = me?.id === trade.toPlayerId;
            const isOutgoing = me?.id === trade.fromPlayerId;

            return (
              <div
                className={`trade-offer-card ${
                  isIncoming ? "trade-offer-incoming" : ""
                }`}
                key={trade.id}
              >
                <div className="trade-offer-title">
                  <span>
                    <strong style={{ color: from?.color }}>
                      {from?.name || "Player"}
                    </strong>
                    {" → "}
                    <strong style={{ color: to?.color }}>
                      {to?.name || "Player"}
                    </strong>
                  </span>
                  <span style={{ display: "flex", gap: 4 }}>
                    {(trade.negotiationRound || 1) > 1 && (
                      <span className="round-pill">
                        R{trade.negotiationRound}
                      </span>
                    )}
                    {isIncoming && <span className="incoming-pill">FOR YOU</span>}
                  </span>
                </div>

                <div className="trade-offer-details">
                  <div>
                    <strong>{isIncoming ? "You Receive:" : "Offers:"}</strong>{" "}
                    {trade.offerCash > 0 ? formatMoney(trade.offerCash) : ""}
                    {trade.offerCash > 0 && trade.offerProperties.length > 0
                      ? " + "
                      : ""}
                    {trade.offerProperties.length > 0
                      ? trade.offerProperties
                          .map((idx) => spaces[idx]?.name || `#${idx}`)
                          .join(", ")
                      : trade.offerCash === 0
                        ? "Nothing"
                        : ""}
                  </div>
                  <div>
                    <strong>{isIncoming ? "You Give:" : "Requests:"}</strong>{" "}
                    {trade.requestCash > 0 ? formatMoney(trade.requestCash) : ""}
                    {trade.requestCash > 0 && trade.requestProperties.length > 0
                      ? " + "
                      : ""}
                    {trade.requestProperties.length > 0
                      ? trade.requestProperties
                          .map((idx) => spaces[idx]?.name || `#${idx}`)
                          .join(", ")
                      : trade.requestCash === 0
                        ? "Nothing"
                        : ""}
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
                      className="mgr-btn mgr-unmortgage"
                      onClick={() => startCounterOffer(trade)}
                    >
                      <ArrowLeftRight size={13} /> Negotiate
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
      ) : (
        <div className="trade-empty">
          <Clock size={20} />
          <strong>No active trade offers</strong>
        </div>
      )}

      {partners.length > 0 && me && !me.bankrupt && (
        <form
          className={`trade-form ${counteringTrade ? "trade-form-counter" : ""}`}
          onSubmit={handleSubmit}
        >
          {counteringTrade && (
            <div className="counter-banner">
              <strong>Counter-Offer Mode (Round {(counteringTrade.negotiationRound || 1) + 1})</strong>
              <button
                type="button"
                className="counter-cancel-link"
                onClick={cancelCounterMode}
              >
                Cancel
              </button>
            </div>
          )}

          <label className="trade-label">
            Trade With
            <select
              value={activePartnerId}
              disabled={Boolean(counteringTrade)}
              onChange={(e) => {
                setPartnerId(e.target.value);
                setRequestProps([]);
              }}
            >
              {partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({formatMoney(p.money)} ·{" "}
                  {p.properties?.length || 0} props)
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

          <div className="trade-prop-box">
            <span>Offer Your Countries / Properties:</span>
            {me.properties?.length > 0 ? (
              <div className="trade-prop-chips">
                {me.properties.map((idx) => (
                  <button
                    type="button"
                    key={idx}
                    className={`trade-chip ${
                      offerProps.includes(idx) ? "selected" : ""
                    }`}
                    onClick={() => toggleItem(offerProps, setOfferProps, idx)}
                  >
                    {renderPropChipContent(idx)}
                  </button>
                ))}
              </div>
            ) : (
              <small className="trade-none-hint">
                You own no properties yet.
              </small>
            )}
          </div>

          <div className="trade-prop-box">
            <span>
              Request {partner?.name || "Player"}&apos;s Countries / Properties:
            </span>
            {partner?.properties?.length > 0 ? (
              <div className="trade-prop-chips">
                {partner.properties.map((idx) => (
                  <button
                    type="button"
                    key={idx}
                    className={`trade-chip ${
                      requestProps.includes(idx) ? "selected" : ""
                    }`}
                    onClick={() =>
                      toggleItem(requestProps, setRequestProps, idx)
                    }
                  >
                    {renderPropChipContent(idx)}
                  </button>
                ))}
              </div>
            ) : (
              <small className="trade-none-hint">
                {partner?.name || "Player"} owns no properties yet.
              </small>
            )}
          </div>

          <button type="submit" className="trade-submit-btn">
            {counteringTrade ? "Send Counter-Offer" : "Send Trade Offer"}
          </button>
        </form>
      )}

      <div className="trade-note">
        <Shield size={14} />
        Server-validated atomic trades
      </div>
    </div>
  );
}
