import { useState } from "react";
import { Building2, Hammer, Landmark, X } from "lucide-react";
import { formatMoney, getBoardConfig, getTileColor } from "../data/board";
import { socket } from "../socket";
import CountryFlag from "./CountryFlag";

export default function PropertyManagerModal({
  roomCode,
  mapSize,
  allowMortgage = true,
  me,
  propertyStates,
  onClose,
}) {
  const [feedback, setFeedback] = useState("");
  const spaces = getBoardConfig(mapSize).spaces;

  if (!me) return null;

  const ownedIndices = (me.properties || []).slice().sort((a, b) => a - b);

  const runAction = (eventName, propertyIndex) => {
    setFeedback("");
    socket.emit(eventName, { roomCode, propertyIndex }, (res) => {
      if (!res?.success) {
        setFeedback(res?.message || "Action could not be completed.");
      }
    });
  };

  return (
    <div className="property-modal-overlay">
      <div className="property-modal manager-modal">
        <div className="manager-header">
          <div>
            <span className="modal-eyebrow">PORTFOLIO MANAGEMENT</span>
            <h2>Build &amp; Mortgage</h2>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close property manager"
          >
            <X size={18} />
          </button>
        </div>

        <div className="manager-balance">
          Available Cash: <strong>{formatMoney(me.money)}</strong>
          {!allowMortgage && (
            <span className="mortgaged-pill" style={{ marginLeft: 8 }}>
              MORTGAGES OFF
            </span>
          )}
        </div>

        {feedback && <p className="auction-error">{feedback}</p>}

        {ownedIndices.length === 0 ? (
          <div className="property-empty">
            <Building2 size={28} />
            <span>You do not own any properties yet.</span>
          </div>
        ) : (
          <div className="manager-list">
            {ownedIndices.map((idx) => {
              const space = spaces[idx];
              const state = propertyStates?.[idx] || { houses: 0, mortgaged: false };
              const houses = state.houses || 0;
              const mortgageVal = Math.floor((space?.price || 0) / 2);
              const unmortgageCost = Math.ceil(mortgageVal * 1.1);

              return (
                <div className="manager-item" key={idx}>
                  <div
                    className="manager-color-bar"
                    style={{ background: getTileColor(space) }}
                  />
                  <div className="manager-info">
                    <strong>
                      {space?.countryCode && (
                        <CountryFlag
                          code={space.countryCode}
                          className="inline-flag"
                        />
                      )}
                      {space?.name}
                      {state.mortgaged && (
                        <span className="mortgaged-pill">MORTGAGED</span>
                      )}
                    </strong>
                    <span>
                      {space?.type === "property"
                        ? houses === 5
                          ? "Hotel Built"
                          : `${houses} House${houses === 1 ? "" : "s"} · Build: ${formatMoney(space.houseCost)}`
                        : space?.type === "airport"
                          ? "Airport Hub"
                          : "Utility"}
                    </span>
                  </div>

                  <div className="manager-actions">
                    {space?.type === "property" && (
                      <>
                        <button
                          type="button"
                          className="mgr-btn mgr-build"
                          disabled={state.mortgaged || houses >= 5}
                          onClick={() => runAction("build-house", idx)}
                          title={`Build (${formatMoney(space.houseCost)})`}
                        >
                          <Hammer size={13} />
                          {houses >= 4 ? "Hotel" : "+House"}
                        </button>
                        <button
                          type="button"
                          className="mgr-btn mgr-sell"
                          disabled={houses <= 0}
                          onClick={() => runAction("sell-house", idx)}
                          title={`Sell (+${formatMoney(Math.floor(space.houseCost / 2))})`}
                        >
                          -Sell
                        </button>
                      </>
                    )}

                    {state.mortgaged ? (
                      <button
                        type="button"
                        className="mgr-btn mgr-unmortgage"
                        disabled={(me.money ?? 0) < unmortgageCost}
                        onClick={() => runAction("unmortgage-property", idx)}
                      >
                        <Landmark size={13} /> Unmortgage ({formatMoney(unmortgageCost)})
                      </button>
                    ) : (
                      <>
                        {allowMortgage && (
                          <button
                            type="button"
                            className="mgr-btn mgr-mortgage"
                            disabled={houses > 0}
                            onClick={() => runAction("mortgage-property", idx)}
                          >
                            <Landmark size={13} /> Mortgage (+{formatMoney(mortgageVal)})
                          </button>
                        )}
                        <button
                          type="button"
                          className="mgr-btn mgr-sell"
                          disabled={houses > 0}
                          onClick={() => runAction("sell-property", idx)}
                          title="Sell property back to the bank for 50% value"
                        >
                          Sell (+{formatMoney(mortgageVal)})
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
