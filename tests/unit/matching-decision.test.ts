import { expect, it } from "vitest";
import {
  decideMatch,
  validHomography,
  type GeometryEvidence,
} from "../../src/features/matching/matcher";
const H = [1, 0, 0, 0, 1, 0, 0, 0, 1];
function evidence(): GeometryEvidence {
  const points = Array.from({ length: 10 }, (_, i) => ({
    x: (i % 5) * 2.5,
    y: Math.floor(i / 5) * 10,
  }));
  return {
    candidateCount: 20,
    querySize: { width: 100, height: 100 },
    referenceSize: { width: 100, height: 100 },
    queryInliers: points,
    referenceInliers: points.map((point) => ({ ...point })),
    homography: H,
  };
}
it("accepts the exact provisional inlier, fraction and coverage boundaries", () => {
  expect(decideMatch(evidence()).status).toBe("similarities");
  expect(decideMatch({ ...evidence(), candidateCount: 21 }).status).toBe(
    "unconfirmed",
  );
  expect(decideMatch({ ...evidence(), candidateCount: 11 }).status).toBe(
    "unconfirmed",
  );
  const fewer = evidence();
  fewer.queryInliers.pop();
  fewer.referenceInliers.pop();
  expect(decideMatch(fewer).status).toBe("unconfirmed");
  const narrow = evidence();
  narrow.referenceInliers = narrow.referenceInliers.map((point) => ({
    ...point,
    x: point.x * 0.999,
  }));
  expect(decideMatch(narrow).status).toBe("unconfirmed");
});
it("rejects absent, non-finite, singular and folded homography projections", () => {
  for (const matrix of [
    null,
    [],
    [...H.slice(0, 8), NaN],
    [1, 0, 0, 0, 0, 0, 0, 0, 1],
    [1, 0, 0, 0, 1, 0, -0.02, 0, 1],
  ]) {
    expect(validHomography(matrix, { width: 100, height: 100 })).toBe(false);
    expect(decideMatch({ ...evidence(), homography: matrix }).status).toBe(
      "unconfirmed",
    );
  }
});
it("blank, repeated, collinear and invalid-sized evidence stays unconfirmed with finite diagnostics", () => {
  const base = evidence();
  for (const input of [
    { ...base, candidateCount: 0, queryInliers: [], referenceInliers: [] },
    { ...base, queryInliers: Array(10).fill({ x: 0, y: 0 }) },
    {
      ...base,
      queryInliers: Array.from({ length: 10 }, (_, i) => ({
        x: i * 10,
        y: i * 10,
      })),
    },
    { ...base, querySize: { width: 0, height: 0 } },
    {
      ...base,
      referenceInliers: [
        ...base.referenceInliers.slice(0, 9),
        { x: Infinity, y: 1 },
      ],
    },
  ]) {
    const result = decideMatch(input);
    expect(result.status).toBe("unconfirmed");
    expect(Object.values(result.diagnostics).every(Number.isFinite)).toBe(true);
  }
});
