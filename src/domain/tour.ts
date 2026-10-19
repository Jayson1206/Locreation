export type Coordinates = { lat: number; lng: number };
export type PhotoRef = {
  assetId: string;
  role: "location" | "illustration";
  description: string;
  useForMatching?: boolean;
};
export type Checkpoint = {
  id: string;
  title: string;
  coordinates: Coordinates | null;
  locationDescription: string;
  explanation: string;
  activityPrompt: string;
  photos: PhotoRef[];
};
export type TourContent = {
  title: string;
  introduction: string;
  checkpoints: Checkpoint[];
};
export type TourDraft = {
  id: string;
  revision: number;
  content: TourContent;
  updatedAt: string;
};
export type Publication = {
  shareId: string;
  revision: number;
  publishedAt: string;
  content: TourContent;
};
export type TourSummary = {
  id: string;
  title: string;
  revision: number;
  updatedAt: string;
  shareId: string | null;
  publishedDraftRevision: number | null;
  isPublished: boolean;
};
export type SignedMedia = { assetId: string; url: string; expiresAt: string };
export function newCheckpoint(): Checkpoint {
  return {
    id: crypto.randomUUID(),
    title: "",
    coordinates: null,
    locationDescription: "",
    explanation: "",
    activityPrompt: "",
    photos: [],
  };
}
export function checkpointLabel(index: number, count: number) {
  return count === 1
    ? "Start · Finish"
    : index === 0
      ? "Start"
      : index === count - 1
        ? "Finish"
        : null;
}
