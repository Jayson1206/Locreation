import type { Checkpoint, PhotoRef } from "../../domain/tour";
export function eligibleMatchingPhotos(checkpoint: Checkpoint): PhotoRef[] {
  return checkpoint.photos.filter(
    (photo) => photo.role === "location" && photo.useForMatching === true,
  );
}
export type MatchingIdentity =
  | {
      mode: "public";
      shareId: string;
      revision: number;
      checkpointId: string;
      assetIds: string[];
    }
  | {
      mode: "author";
      tourId: string;
      draftRevision: number;
      checkpointId: string;
      assetIds: string[];
    };
export type MatchResult = {
  operationId: string;
  identity: MatchingIdentity;
  status: "similarities" | "unconfirmed";
  methodVersion: string;
};
