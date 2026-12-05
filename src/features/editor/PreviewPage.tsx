import { eligibleMatchingPhotos } from "../matching/types";
import { readConfig } from "../../lib/config";
import { lazy, Suspense, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useDraft } from "./useDraft";
import { TourView } from "../viewer/TourView";
import { CheckpointMap } from "../maps/CheckpointMap";
import { PhotoGallery } from "../media/PhotoGallery";
const DraftPhotoMatchPanel = lazy(() =>
  import("../matching/PhotoMatchPanel").then((module) => ({
    default: module.DraftPhotoMatchPanel,
  })),
);
export function PreviewPage() {
  const { tourId = "" } = useParams();
  return <Preview key={tourId} tourId={tourId} />;
}
function Preview({ tourId }: { tourId: string }) {
  const draft = useDraft(tourId),
    [selected, setSelected] = useState("");
  return (
    <>
      <div className="page preview-bar">
        <Link to={"/author/tours/" + tourId}>← Return to editing</Link>
        <p>Private preview. This does not publish your tour.</p>
      </div>
      {draft.content ? (
        <TourView
          content={draft.content}
          selectedCheckpointId={
            selected || draft.content.checkpoints[0]?.id || ""
          }
          onSelect={setSelected}
          map={
            <CheckpointMap
              checkpoints={draft.content.checkpoints}
              selectedCheckpointId={
                selected || draft.content.checkpoints[0]?.id || ""
              }
              mode="viewer"
              onSelect={setSelected}
            />
          }
          renderMatching={
            readConfig().enablePhotoMatching
              ? (checkpoint, onMatched) =>
                  eligibleMatchingPhotos(checkpoint).length ? (
                    <Suspense
                      fallback={
                        <p role="status">Loading optional photo comparison…</p>
                      }
                    >
                      <DraftPhotoMatchPanel
                        draft={draft}
                        checkpoint={checkpoint}
                        onMatched={onMatched}
                      />
                    </Suspense>
                  ) : null
              : undefined
          }
          renderPhotos={(_, photos) => (
            <PhotoGallery photos={photos} scope={{ mode: "author", tourId }} />
          )}
        />
      ) : (
        <p role="status">{draft.message || "Loading preview…"}</p>
      )}
    </>
  );
}
