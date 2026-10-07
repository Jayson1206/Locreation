export const fixture = () => ({
  title: "Demonstration tour",
  introduction: "Fictional content for development checks.",
  checkpoints: [1, 2, 3].map((n) => ({
    id: "00000000-0000-4000-8000-00000000000" + n,
    title: "Checkpoint " + n,
    coordinates: { lat: 0, lng: 0 },
    locationDescription: "Use the written location guidance.",
    explanation: "Explanation for checkpoint " + n,
    activityPrompt: n === 1 ? "Observe two features." : "",
    photos: [],
  })),
});
