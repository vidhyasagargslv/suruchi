import "./golden-countryside.css";

export function GoldenCountryside() {
  return (
    <div className="countryside" aria-hidden="true">
      <div className="countryside-scene">
        <div className="countryside-night">
          <span className="firefly" />
          <span className="firefly" />
          <span className="firefly" />
        </div>
        <div className="countryside-day" />
      </div>
    </div>
  );
}
