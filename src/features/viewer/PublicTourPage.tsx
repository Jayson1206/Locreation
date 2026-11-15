import { eligibleMatchingPhotos } from "../matching/types";
import { readConfig } from "../../lib/config";
import { lazy, Suspense, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import type { Publication } from "../../domain/tour";
import { getPublicTour } from "../tours/api";
import { TourView } from "./TourView";
import { CheckpointMap } from "../maps/CheckpointMap";
import { PhotoGallery } from "../media/PhotoGallery";
const PhotoMatchPanel = lazy(() =>
  import("../matching/PhotoMatchPanel").then((module) => ({
    default: module.PhotoMatchPanel,
  })),
);
export function PublicTourPage() {
  const { shareId = "" } = useParams();
  return <PublicTour key={shareId} shareId={shareId} />;
}
function PublicTour({ shareId }: { shareId: string }) {
  const [publication, setPublication] = useState<Publication | null>(null),
    [state, setState] = useState<"loading" | "ready" | "missing" | "error">(
      "loading",
    ),
    [selected, setSelected] = useState(""),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    getPublicTour(shareId, controller.signal)
      .then((p) => {
        if (!active) return;
        setPublication(p);
        setSelected(p?.content.checkpoints[0]?.id ?? "");
        setState(p ? "ready" : "missing");
      })
      .catch(() => {
        if (active) setState("error");
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [shareId, attempt]);
  if (state === "loading")
    return (
      <section className="page" role="status">
        Loading this tour…
      </section>
    );
  if (state === "missing")
    return (
      <section className="page narrow">
        <h1>This tour is not available</h1>
        <p>The link may be incorrect, or the author may have unpublished it.</p>
      </section>
    );
  if (state === "error")
    return (
      <section className="page narrow">
        <h1>The tour could not load</h1>
        <p role="alert">
          Check your connection and try again. This does not mean the tour has
          been removed.
        </p>
        <button
          onClick={() => {
            setState("loading");
            setAttempt((a) => a + 1);
          }}
        >
          Try again
        </button>
      </section>
    );
  return (
    publication && (
      <TourView
        visitKey={"public:" + publication.shareId + ":" + publication.revision}
        content={publication.content}
        selectedCheckpointId={selected}
        onSelect={setSelected}
        map={
          <CheckpointMap
            checkpoints={publication.content.checkpoints}
            selectedCheckpointId={selected}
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
                    <PhotoMatchPanel
                      checkpoint={checkpoint}
                      onMatched={onMatched}
                      identity={{
                        mode: "public",
                        shareId: publication.shareId,
                        revision: publication.revision,
                        checkpointId: checkpoint.id,
                        assetIds: eligibleMatchingPhotos(checkpoint).map(
                          (photo) => photo.assetId,
                        ),
                      }}
                      scope={{
                        mode: "public",
                        shareId: publication.shareId,
                        revision: publication.revision,
                      }}
                    />
                  </Suspense>
                ) : null
            : undefined
        }
        renderPhotos={(_, photos) => (
          <PhotoGallery
            photos={photos}
            scope={{
              mode: "public",
              shareId: publication.shareId,
              revision: publication.revision,
            }}
          />
        )}
      />
    )
  );
}
