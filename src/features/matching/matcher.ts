import type { Cv, CvMat, NativeAllocation, Orb } from "./opencv-types";
export const MATCHER_VERSION = "orb-v1";
export const PREPROCESS_VERSION = "jpeg1024-v1";
export const MATCH_THRESHOLDS = {
  features: 1000,
  ratio: 0.75,
  candidates: 12,
  inliers: 10,
  inlierFraction: 0.5,
  coverage: 0.1,
  reprojection: 3,
} as const;
type Point = { x: number; y: number };
type Size = { width: number; height: number };
export type MatchDiagnostics = {
  candidateCount: number;
  inlierCount: number;
  inlierFraction: number;
  coverageX: number;
  coverageY: number;
};
export type GeometryEvidence = {
  candidateCount: number;
  querySize: Size;
  referenceSize: Size;
  queryInliers: Point[];
  referenceInliers: Point[];
  homography: number[] | null;
};
const emptyDiagnostics = (): MatchDiagnostics => ({
  candidateCount: 0,
  inlierCount: 0,
  inlierFraction: 0,
  coverageX: 0,
  coverageY: 0,
});
function validSize(size: Size) {
  return (
    Number.isFinite(size.width) &&
    Number.isFinite(size.height) &&
    size.width > 0 &&
    size.height > 0
  );
}
export function validHomography(matrix: number[] | null, size: Size): boolean {
  if (
    !matrix ||
    matrix.length !== 9 ||
    !matrix.every(Number.isFinite) ||
    !validSize(size)
  )
    return false;
  const scale = Math.max(...matrix.map(Math.abs));
  if (!scale) return false;
  const h = matrix.map((value) => value / scale);
  const determinant =
    h[0] * (h[4] * h[8] - h[5] * h[7]) -
    h[1] * (h[3] * h[8] - h[5] * h[6]) +
    h[2] * (h[3] * h[7] - h[4] * h[6]);
  if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-12)
    return false;
  const corners = [
    [0, 0],
    [size.width, 0],
    [size.width, size.height],
    [0, size.height],
  ];
  const denominators = corners.map(([x, y]) => h[6] * x + h[7] * y + h[8]);
  if (
    denominators.some((value) => Math.abs(value) < 1e-10) ||
    !denominators.every(
      (value) => Math.sign(value) === Math.sign(denominators[0]),
    )
  )
    return false;
  const projected = corners.map(([x, y], i) => ({
    x: (h[0] * x + h[1] * y + h[2]) / denominators[i],
    y: (h[3] * x + h[4] * y + h[5]) / denominators[i],
  }));
  if (
    projected.some(
      (point) => !Number.isFinite(point.x) || !Number.isFinite(point.y),
    )
  )
    return false;
  const crosses = projected.map((a, i) => {
    const b = projected[(i + 1) % 4],
      c = projected[(i + 2) % 4];
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);
  });
  return crosses.every(
    (value) =>
      Math.abs(value) > 1e-8 && Math.sign(value) === Math.sign(crosses[0]),
  );
}
function pointSetValid(points: Point[], size: Size) {
  if (
    points.some(
      (p) =>
        !Number.isFinite(p.x) ||
        !Number.isFinite(p.y) ||
        p.x < 0 ||
        p.y < 0 ||
        p.x > size.width ||
        p.y > size.height,
    )
  )
    return false;
  if (
    new Set(points.map((p) => p.x + ":" + p.y)).size < MATCH_THRESHOLDS.inliers
  )
    return false;
  const first = points[0],
    second = points.find((p) => p.x !== first.x || p.y !== first.y);
  return Boolean(
    second &&
    points.some(
      (p) =>
        Math.abs(
          (second.x - first.x) * (p.y - first.y) -
            (second.y - first.y) * (p.x - first.x),
        ) > 1e-5,
    ),
  );
}
function coverage(points: Point[], axis: "x" | "y", length: number) {
  return points.length && length > 0
    ? (Math.max(...points.map((p) => p[axis])) -
        Math.min(...points.map((p) => p[axis]))) /
        length
    : 0;
}
export function decideMatch(input: GeometryEvidence): {
  status: "similarities" | "unconfirmed";
  diagnostics: MatchDiagnostics;
} {
  const diagnostics = emptyDiagnostics();
  if (
    !Number.isSafeInteger(input.candidateCount) ||
    input.candidateCount < 0 ||
    !validSize(input.querySize) ||
    !validSize(input.referenceSize) ||
    input.queryInliers.length !== input.referenceInliers.length ||
    input.queryInliers.length > input.candidateCount ||
    !pointSetValid(input.queryInliers, input.querySize) ||
    !pointSetValid(input.referenceInliers, input.referenceSize)
  )
    return { status: "unconfirmed", diagnostics };
  diagnostics.candidateCount = input.candidateCount;
  diagnostics.inlierCount = input.queryInliers.length;
  diagnostics.inlierFraction = input.candidateCount
    ? diagnostics.inlierCount / input.candidateCount
    : 0;
  diagnostics.coverageX = Math.min(
    coverage(input.queryInliers, "x", input.querySize.width),
    coverage(input.referenceInliers, "x", input.referenceSize.width),
  );
  diagnostics.coverageY = Math.min(
    coverage(input.queryInliers, "y", input.querySize.height),
    coverage(input.referenceInliers, "y", input.referenceSize.height),
  );
  const accepted =
    diagnostics.candidateCount >= MATCH_THRESHOLDS.candidates &&
    diagnostics.inlierCount >= MATCH_THRESHOLDS.inliers &&
    diagnostics.inlierFraction >= MATCH_THRESHOLDS.inlierFraction &&
    diagnostics.coverageX >= MATCH_THRESHOLDS.coverage &&
    diagnostics.coverageY >= MATCH_THRESHOLDS.coverage &&
    validHomography(input.homography, input.querySize);
  return { status: accepted ? "similarities" : "unconfirmed", diagnostics };
}
type Features = { descriptors: CvMat; points: Point[] };
function features(image: ImageData, cv: Cv, orb: Orb): Features {
  const owned: NativeAllocation[] = [];
  let descriptors: CvMat | null = null,
    success = false;
  try {
    const rgba = cv.matFromImageData(image);
    owned.push(rgba);
    const gray = new cv.Mat();
    owned.push(gray);
    cv.cvtColor(rgba, gray, cv.COLOR_RGBA2GRAY);
    const mask = new cv.Mat();
    owned.push(mask);
    const keypoints = new cv.KeyPointVector();
    owned.push(keypoints);
    descriptors = new cv.Mat();
    orb.detectAndCompute(gray, mask, keypoints, descriptors, false);
    const points = Array.from(
      { length: keypoints.size() },
      (_, i) => keypoints.get(i).pt,
    );
    success = true;
    return { descriptors, points };
  } finally {
    owned.reverse().forEach((value) => value.delete());
    if (!success) descriptors?.delete();
  }
}
function comparePair(
  query: Features,
  reference: Features,
  querySize: Size,
  referenceSize: Size,
  cv: Cv,
) {
  const fallback = {
    status: "unconfirmed" as const,
    diagnostics: emptyDiagnostics(),
  };
  if (
    query.descriptors.empty() ||
    reference.descriptors.empty() ||
    reference.descriptors.rows < 2
  )
    return fallback;
  const owned: NativeAllocation[] = [];
  try {
    const matcher = new cv.BFMatcher(cv.NORM_HAMMING, false);
    owned.push(matcher);
    const rows = new cv.DMatchVectorVector();
    owned.push(rows);
    matcher.knnMatch(query.descriptors, reference.descriptors, rows, 2);
    const chosen = new Map<
      number,
      { queryIdx: number; trainIdx: number; distance: number }
    >();
    for (let i = 0; i < rows.size(); i++) {
      const row = rows.get(i);
      try {
        if (row.size() !== 2) continue;
        const best = row.get(0),
          other = row.get(1);
        if (
          best.distance < MATCH_THRESHOLDS.ratio * other.distance &&
          query.points[best.queryIdx] &&
          reference.points[best.trainIdx] &&
          (!chosen.has(best.trainIdx) ||
            chosen.get(best.trainIdx)!.distance > best.distance)
        )
          chosen.set(best.trainIdx, best);
      } finally {
        row.delete();
      }
    }
    const matches = [...chosen.values()];
    if (matches.length < MATCH_THRESHOLDS.candidates)
      return {
        ...fallback,
        diagnostics: {
          ...fallback.diagnostics,
          candidateCount: matches.length,
        },
      };
    const from = matches.map((match) => query.points[match.queryIdx]),
      to = matches.map((match) => reference.points[match.trainIdx]);
    const a = cv.matFromArray(
      matches.length,
      1,
      cv.CV_32FC2,
      from.flatMap((p) => [p.x, p.y]),
    );
    owned.push(a);
    const b = cv.matFromArray(
      matches.length,
      1,
      cv.CV_32FC2,
      to.flatMap((p) => [p.x, p.y]),
    );
    owned.push(b);
    const mask = new cv.Mat();
    owned.push(mask);
    const homography = cv.findHomography(
      a,
      b,
      cv.RANSAC,
      MATCH_THRESHOLDS.reprojection,
      mask,
      2000,
      0.995,
    );
    owned.push(homography);
    if (homography.empty()) return fallback;
    return decideMatch({
      candidateCount: matches.length,
      querySize,
      referenceSize,
      queryInliers: from.filter((_, i) => mask.data[i] === 1),
      referenceInliers: to.filter((_, i) => mask.data[i] === 1),
      homography: Array.from(homography.data64F),
    });
  } finally {
    owned.reverse().forEach((value) => value.delete());
  }
}
export async function compareReferences(
  query: ImageData,
  references: AsyncIterable<{ assetId: string; pixels: ImageData }>,
  cv: Cv,
): Promise<{
  status: "similarities" | "unconfirmed";
  diagnostics: MatchDiagnostics;
}> {
  const orb = new cv.ORB();
  let queryFeatures: Features | null = null;
  let best: {
    status: "similarities" | "unconfirmed";
    diagnostics: MatchDiagnostics;
  } = { status: "unconfirmed", diagnostics: emptyDiagnostics() };
  try {
    orb.setMaxFeatures(MATCH_THRESHOLDS.features);
    queryFeatures = features(query, cv, orb);
    if (queryFeatures.descriptors.empty()) return best;
    for await (const reference of references) {
      const referenceFeatures = features(reference.pixels, cv, orb);
      try {
        const result = comparePair(
          queryFeatures,
          referenceFeatures,
          { width: query.width, height: query.height },
          { width: reference.pixels.width, height: reference.pixels.height },
          cv,
        );
        if (result.status === "similarities") return result;
        if (
          result.diagnostics.inlierCount > best.diagnostics.inlierCount ||
          result.diagnostics.candidateCount > best.diagnostics.candidateCount
        )
          best = result;
      } finally {
        referenceFeatures.descriptors.delete();
      }
    }
    return best;
  } finally {
    queryFeatures?.descriptors.delete();
    orb.delete();
  }
}
