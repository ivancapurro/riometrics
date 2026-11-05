import {
  SATELLITE_ALL_ERROR_TEXT,
  SATELLITE_IMAGE_HEIGHT,
  SATELLITE_IMAGE_WIDTH,
  SATELLITE_SPLIT_MAX_PERCENT,
  SATELLITE_SPLIT_MIN_PERCENT,
} from "../lib/constants";
import type { SatelliteImageView, SatelliteMarker, SatelliteView } from "../lib/satellite";
import { useSatelliteSplit } from "./use-satellite-split";

export type SatelliteSide = "latest" | "normal";

export type SatelliteFailures = Readonly<Record<SatelliteSide, boolean>>;

export type SatelliteCompareProps = {
  view: SatelliteView;
  failures: SatelliteFailures;
  onImageError: (side: SatelliteSide) => void;
};

const PERCENT_UNIT = "%";

export function SatelliteCompare({ view, failures, onImageError }: SatelliteCompareProps) {
  const control = useSatelliteSplit();
  const hasVisibleImage =
    (view.latest !== null && !failures.latest) || (view.normal !== null && !failures.normal);
  const canCompare =
    view.latest !== null && view.normal !== null && !failures.latest && !failures.normal;
  if (!hasVisibleImage) {
    return (
      <div className="satellite-frame" ref={control.frameRef}>
        <div className="satellite-plot">
          <p className="satellite-error">{SATELLITE_ALL_ERROR_TEXT}</p>
        </div>
      </div>
    );
  }
  return (
    <div className="satellite-frame" ref={control.frameRef}>
      <div className="satellite-plot">
        <SatelliteLayer
          side="normal"
          image={view.normal}
          failed={failures.normal}
          onError={() => onImageError("normal")}
        />
        <SatelliteLayer
          side="latest"
          image={view.latest}
          failed={failures.latest}
          onError={() => onImageError("latest")}
        />
        {view.pins.map((pin) => (
          <MapPin key={pin.name} marker={pin} />
        ))}
        <RiverName marker={view.riverLabel} />
        {canCompare ? (
          <div
            className="satellite-bar"
            role="slider"
            tabIndex={0}
            aria-label={view.compareLabel}
            aria-valuemin={SATELLITE_SPLIT_MIN_PERCENT}
            aria-valuemax={SATELLITE_SPLIT_MAX_PERCENT}
            aria-valuenow={control.split}
            aria-valuetext={`${control.split}\u00A0%`}
            onPointerDown={control.onPointerDown}
            onPointerMove={control.onPointerMove}
            onPointerUp={control.onPointerEnd}
            onPointerCancel={control.onPointerEnd}
            onKeyDown={control.onKeyDown}
          />
        ) : null}
      </div>
    </div>
  );
}

function MapPin({ marker }: { marker: SatelliteMarker }) {
  return (
    <span className="satellite-marker satellite-pin" aria-hidden="true" ref={placeMarker(marker)}>
      <span className="satellite-pin-name">{marker.name}</span>
    </span>
  );
}

function RiverName({ marker }: { marker: SatelliteMarker }) {
  return (
    <span className="satellite-marker satellite-river" aria-hidden="true" ref={placeMarker(marker)}>
      <span className="satellite-river-name">{marker.name}</span>
    </span>
  );
}

/** Set through CSSOM, not through a style attribute, so the CSP keeps working. */
function placeMarker(marker: SatelliteMarker): (element: HTMLElement | null) => void {
  return (element) => {
    if (element === null) {
      return;
    }
    element.style.setProperty("left", `${marker.x}${PERCENT_UNIT}`);
    element.style.setProperty("top", `${marker.y}${PERCENT_UNIT}`);
    element.style.setProperty("visibility", "visible");
  };
}

type SatelliteLayerProps = {
  side: SatelliteSide;
  image: SatelliteImageView | null;
  failed: boolean;
  onError: () => void;
};

function SatelliteLayer({ side, image, failed, onError }: SatelliteLayerProps) {
  return (
    <div className={`satellite-layer satellite-layer-${side}`}>
      {image === null || failed ? (
        <p className="satellite-error" data-testid={`satellite-error-${side}`}>
          {SATELLITE_ALL_ERROR_TEXT}
        </p>
      ) : (
        image !== null && (
          // The static export serves these sized images from public; next/image would add nothing.
          // biome-ignore lint/performance/noImgElement: static export, the images are already sized
          <img
            className="satellite-image"
            src={image.imagePath}
            alt={image.alt}
            width={SATELLITE_IMAGE_WIDTH}
            height={SATELLITE_IMAGE_HEIGHT}
            loading="lazy"
            decoding="async"
            onError={onError}
          />
        )
      )}
    </div>
  );
}
