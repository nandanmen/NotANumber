export const NODE_WIDTH = 360;

type Point = { x: number; y: number };
export type Box = Point & { height: number };

// How far apart the two transitions between a pair of states run.
const SEPARATION = 90;

const centerOf = (box: Box) => ({
  x: box.x + NODE_WIDTH / 2,
  y: box.y + box.height / 2,
});

/** Where the line from a box's center toward `to` leaves the box. */
function borderPoint(box: Box, to: Point): Point {
  const from = centerOf(box);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const toSide = NODE_WIDTH / 2 / Math.abs(dx || 1e-9);
  const toEnd = box.height / 2 / Math.abs(dy || 1e-9);
  const t = Math.min(toSide, toEnd);
  return { x: from.x + dx * t, y: from.y + dy * t };
}

/** The curve of a transition, and where its label goes. */
export function edgePath(
  from: Box,
  to: Box,
  {
    loop,
    paired,
    side = "top",
  }: { loop: boolean; paired: boolean; side?: "top" | "bottom" },
) {
  const a = centerOf(from);
  const b = centerOf(to);
  // A loop out of one side of the node and back in.
  if (loop) {
    const out = side === "top" ? -1 : 1;
    const edge = side === "top" ? from.y : from.y + from.height;
    const reach = edge + out * 150;
    return {
      d: `M ${a.x - 60} ${edge} C ${a.x - 130} ${reach}, ${a.x + 130} ${reach}, ${a.x + 60} ${edge}`,
      label: { x: a.x, y: edge + out * 112 },
    };
  }
  // Offset to the left of the direction of travel, so the way there and the
  // way back run side by side.
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const offset = paired ? SEPARATION : 0;
  const shift = {
    x: ((b.y - a.y) / length) * offset,
    y: (-(b.x - a.x) / length) * offset,
  };
  const moved = (point: Point) => ({
    x: point.x + shift.x,
    y: point.y + shift.y,
  });
  const start = moved(borderPoint(from, b));
  const end = moved(borderPoint(to, a));
  return {
    d: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
    label: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
  };
}
