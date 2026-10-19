export type NativeAllocation = { delete(): void };
export type CvMat = NativeAllocation & {
  rows: number;
  cols: number;
  data: Uint8Array;
  data32F: Float32Array;
  data64F: Float64Array;
  empty(): boolean;
};
export type KeyPoint = { pt: { x: number; y: number } };
export type KeyPoints = NativeAllocation & {
  size(): number;
  get(index: number): KeyPoint;
};
export type Match = { queryIdx: number; trainIdx: number; distance: number };
export type MatchRow = NativeAllocation & {
  size(): number;
  get(index: number): Match;
};
export type MatchRows = NativeAllocation & {
  size(): number;
  get(index: number): MatchRow;
};
export type Orb = NativeAllocation & {
  setMaxFeatures(count: number): void;
  detectAndCompute(
    image: CvMat,
    mask: CvMat,
    points: KeyPoints,
    descriptors: CvMat,
    useProvidedKeypoints: boolean,
  ): void;
};
export type Cv = {
  Mat: { new (rows?: number, cols?: number, type?: number): CvMat };
  ORB: { new (): Orb };
  BFMatcher: {
    new (
      norm: number,
      crossCheck: boolean,
    ): NativeAllocation & {
      knnMatch(
        query: CvMat,
        reference: CvMat,
        matches: MatchRows,
        k: number,
      ): void;
    };
  };
  KeyPointVector: { new (): KeyPoints };
  DMatchVectorVector: { new (): MatchRows };
  matFromImageData(image: ImageData): CvMat;
  matFromArray(rows: number, cols: number, type: number, data: number[]): CvMat;
  cvtColor(source: CvMat, target: CvMat, conversion: number): void;
  findHomography(
    source: CvMat,
    target: CvMat,
    method: number,
    threshold: number,
    mask: CvMat,
    iterations: number,
    confidence: number,
  ): CvMat;
  CV_32FC2: number;
  CV_8U: number;
  COLOR_RGBA2GRAY: number;
  NORM_HAMMING: number;
  RANSAC: number;
};
