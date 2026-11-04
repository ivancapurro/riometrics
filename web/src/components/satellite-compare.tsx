import {
  SATELLITE_IMAGE_ERROR_LEAD,
  SATELLITE_IMAGE_HEIGHT,
  SATELLITE_IMAGE_WIDTH,
  SATELLITE_SPLIT_MAX_PERCENT,
  SATELLITE_SPLIT_MIN_PERCENT,
} from "../lib/constants";
import type { SatelliteImageView, SatelliteView } from "../lib/satellite";
import { useSatelliteSplit } from "./use-satellite-split";

export type SatelliteSide = "dry" | "flood";

export type SatelliteFailures = Readonly<Record<SatelliteSide, boolean>>;

export type SatelliteCompareProps = {
  view: SatelliteView;
  failures: SatelliteFailures;
  onImageError: (side: SatelliteSide) => void;
};

export function SatelliteCompare({ view, failures, onImageError }: SatelliteCompareProps) {
  const control = useSatelliteSplit();
  return (
    <div className="satellite-frame" ref={control.frameRef}>
      <SatelliteLayer
        side="flood"
        image={view.flood}
        failed={failures.flood}
        onError={() => onImageError("flood")}
      />
      <SatelliteLayer
        side="dry"
        image={view.dry}
        failed={failures.dry}
        onError={() => onImageError("dry")}
      />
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
    </div>
  );
}

type SatelliteLayerProps = {
  side: SatelliteSide;
  image: SatelliteImageView;
  failed: boolean;
  onError: () => void;
};

function SatelliteLayer({ side, image, failed, onError }: SatelliteLayerProps) {
  return (
    <div className={`satellite-layer satellite-layer-${side}`}>
      {failed ? (
        <p className="satellite-error" data-testid={`satellite-error-${side}`}>
          {`${SATELLITE_IMAGE_ERROR_LEAD} ${image.date}.`}
        </p>
      ) : (
        // The static export serves these sized JPEGs from public; next/image would add nothing.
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
      )}
    </div>
  );
}
