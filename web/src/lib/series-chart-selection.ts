const NEWER_STEP = 1;
const OLDER_STEP = -1;

export type DateKeyInput = {
  key: string;
  selectedDate: string | null;
  dates: readonly string[];
};

type PlacedX = {
  date: string;
  x: number;
};

type Nearest = {
  date: string;
  distance: number;
};

export function dateAfterKey(input: DateKeyInput): string | null {
  switch (input.key) {
    case "ArrowRight":
    case "ArrowUp":
      return stepDate(input, NEWER_STEP);
    case "ArrowLeft":
    case "ArrowDown":
      return stepDate(input, OLDER_STEP);
    case "Home":
      return input.dates[0] ?? null;
    case "End":
      return lastDate(input.dates);
    case "Enter":
    case " ":
      return input.selectedDate ?? input.dates[0] ?? null;
    default:
      return null;
  }
}

export function dateNearestX(points: readonly PlacedX[], x: number): string | null {
  let best: Nearest | null = null;
  for (const point of points) {
    best = nearer(best, point, x);
  }
  return best?.date ?? null;
}

function stepDate(input: DateKeyInput, delta: 1 | -1): string | null {
  if (input.dates.length === 0) {
    return null;
  }
  const index = selectedIndex(input);
  if (index === -1) {
    return delta > 0 ? (input.dates[0] ?? null) : lastDate(input.dates);
  }
  return input.dates[clampIndex(index + delta, input.dates.length)] ?? null;
}

function selectedIndex(input: DateKeyInput): number {
  if (input.selectedDate === null) {
    return -1;
  }
  return input.dates.indexOf(input.selectedDate);
}

function clampIndex(index: number, length: number): number {
  if (index < 0) {
    return 0;
  }
  if (index >= length) {
    return length - 1;
  }
  return index;
}

function lastDate(dates: readonly string[]): string | null {
  return dates[dates.length - 1] ?? null;
}

function nearer(best: Nearest | null, point: PlacedX, x: number): Nearest {
  const distance = Math.abs(point.x - x);
  if (best === null || distance < best.distance) {
    return { date: point.date, distance };
  }
  return best;
}
