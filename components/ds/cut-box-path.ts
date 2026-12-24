export type Corner = "tl" | "tr" | "br" | "bl";

const ROUND = 5;

/** Outline of a box with some corners cut and the others slightly rounded. */
export function cutBoxPath(width: number, height: number, cut: number, corners: readonly Corner[], inset = 0): string {
  const left = inset;
  const top = inset;
  const right = width - inset;
  const bottom = height - inset;
  const limit = Math.max(0, Math.min(right - left, bottom - top) / 2);
  const reach = (corner: Corner) => Math.min(corners.includes(corner) ? cut : ROUND, limit);
  const join = (corner: Corner, cornerX: number, cornerY: number, toX: number, toY: number) =>
    corners.includes(corner) ? `L${toX} ${toY}` : `Q${cornerX} ${cornerY} ${toX} ${toY}`;
  const [tl, tr, br, bl] = [reach("tl"), reach("tr"), reach("br"), reach("bl")];
  return [
    `M${left + tl} ${top}`,
    `L${right - tr} ${top}`,
    join("tr", right, top, right, top + tr),
    `L${right} ${bottom - br}`,
    join("br", right, bottom, right - br, bottom),
    `L${left + bl} ${bottom}`,
    join("bl", left, bottom, left, bottom - bl),
    `L${left} ${top + tl}`,
    join("tl", left, top, left + tl, top),
    "Z",
  ].join(" ");
}
