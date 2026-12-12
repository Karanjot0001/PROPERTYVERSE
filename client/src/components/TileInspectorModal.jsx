import { Building2, X } from "lucide-react";
import { formatMoney, getTileColor } from "../data/board";
import CountryFlag from "./CountryFlag";

export default function TileInspectorModal({
  space,
  propertyState,
  owner,
  jackpotPool,
  vacationJackpotEnabled,
  onClose,
}) {
  if (!space) return null;

  const tileColor = getTileColor(space);
  const houses = propertyState?.houses || 0;
  const mortgaged = Boolean(propertyState?.mortgaged);
  const mortgageValue = space.price ? Math.floor(space.price / 2) : 0;

  return (
    <div className="property-modal-overlay" onClick={onClose}>
      <div
        className="property-modal manager-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="manager-header">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {space.countryCode ? (
              <CountryFlag
                code={space.countryCode}
                className="modal-country-flag"
              />
            ) : (
              <Building2 size={26} color={tileColor} />
            )}
            <div>
              <span className="modal-eyebrow" style={{ marginBottom: 2 }}>
                {space.group ? `${space.group.toUpperCase()} GROUP` : space.type.toUpperCase()}
              </span>
              <h2 style={{ margin: 0 }}>{space.name}</h2>
            </div>
          </div>
          <button
            type="button"
            className="modal-close-btn"
            onClick={onClose}
            aria-label="Close tile inspector"
          >
            <X size={18} />
          </button>
        </div>

        {(space.type === "property" ||
          space.type === "airport" ||
          space.type === "utility") && (
          <>
            <div className="inspector-meta-row">
              <span>
                Price: <strong>{formatMoney(space.price)}</strong>
              </span>
              <span>
                Mortgage: <strong>{formatMoney(mortgageValue)}</strong>
              </span>
              {space.houseCost && (
                <span>
                  Build: <strong>{formatMoney(space.houseCost)}</strong>
                </span>
              )}
            </div>

            <div className="inspector-owner-bar">
              <span>Owner</span>
              {owner ? (
                <strong style={{ color: owner.color }}>
                  {owner.name}
                  {mortgaged ? " (Mortgaged — $0 Rent)" : ""}
                </strong>
              ) : (
                <span style={{ color: "#aaa7c5" }}>Unowned</span>
              )}
            </div>
          </>
        )}

        {space.type === "property" && Array.isArray(space.rent) && (
          <div className="rent-table">
            <div className="rent-row">
              <span>Base Rent</span>
              <strong>{formatMoney(space.rent[0])}</strong>
            </div>
            <div className="rent-row">
              <span>Full Color Group (2×)</span>
              <strong>{formatMoney(space.rent[0] * 2)}</strong>
            </div>
            {[1, 2, 3, 4].map((count) => (
              <div
                className={`rent-row ${houses === count ? "rent-row-active" : ""}`}
                key={count}
              >
                <span>
                  {count} House{count > 1 ? "s" : ""}
                </span>
                <strong>{formatMoney(space.rent[count])}</strong>
              </div>
            ))}
            <div className={`rent-row ${houses === 5 ? "rent-row-active" : ""}`}>
              <span>Hotel</span>
              <strong>{formatMoney(space.rent[5])}</strong>
            </div>
          </div>
        )}

        {space.type === "airport" && Array.isArray(space.rent) && (
          <div className="rent-table">
            {space.rent.map((amount, idx) => (
              <div className="rent-row" key={idx}>
                <span>
                  {idx + 1} Hub{idx > 0 ? "s" : ""} Owned
                </span>
                <strong>{formatMoney(amount)}</strong>
              </div>
            ))}
          </div>
        )}

        {space.type === "utility" && (
          <div className="rent-table">
            <div className="rent-row">
              <span>1 Utility Owned</span>
              <strong>4 × Dice Roll</strong>
            </div>
            <div className="rent-row">
              <span>2 Utilities Owned</span>
              <strong>10 × Dice Roll</strong>
            </div>
          </div>
        )}

        {space.type === "tax" && (
          <div className="rule-block">
            <p>
              Landing here deducts{" "}
              <strong>{formatMoney(space.taxAmount || 100)}</strong>.
              {vacationJackpotEnabled
                ? " Tax payments go into the Vacation Jackpot pool!"
                : ""}
            </p>
          </div>
        )}

        {space.type === "corner" && (
          <div className="rule-block">
            {space.id === "start" && (
              <p>Passing or landing on Start awards $200.</p>
            )}
            {space.id === "jail" && (
              <p>
                Just visiting unless sent here! Prisoners pay $50 bail, roll
                doubles, or serve up to 3 turns.
              </p>
            )}
            {space.id === "vacation" && (
              <p>
                Safe rest space.
                {vacationJackpotEnabled
                  ? ` Current Tax Jackpot Pool: ${formatMoney(jackpotPool)}.`
                  : ""}
              </p>
            )}
            {space.id === "go-to-jail" && (
              <p>Move directly to Jail without collecting $200 for Start.</p>
            )}
          </div>
        )}

        {(space.type === "surprise" || space.type === "treasure") && (
          <div className="rule-block">
            <p>
              Draws a random {space.name} card with cash rewards, fines, or
              board movement.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
