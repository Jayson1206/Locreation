# Design

The user approved the clean green workspace across the dashboard, editor and learner view. This is a working interface, implemented directly in the existing manual prototype.

Use a quiet, daylight-readable workspace with dark green primary actions, numbered checkpoint lists and comfortable reading width. Use one sans-serif family: Public Sans when available, then Segoe UI and system fallbacks. No external font service is required. Numbers convey suggested order, and Start/Finish labels describe the actual route. Every learner checkpoint remains freely accessible.

Tokens: ink #23312c, muted #59675f, canvas #f5f6f1, paper #ffffff, surface #edf1ea, line #d7dfd5, action #285747, hover #1e4538, active wash #e9f1e8, error #9c332b. Content panel radius 12px, controls 8px. Controls use at least 44px height and visible keyboard focus. Primary actions are filled green; secondary actions are outlined; removal actions use restrained red.

Dashboard rows show real private-draft, published or unpublished-change states alongside the saved time. Create a tour takes visual priority. Titles remain usable links.

The editor groups overview, checkpoint details, location guidance, learning content and photos. The map sits beside its guidance fields and coordinates in source order. Each photo preview stays with its purpose and description. Save status remains visible. Long titles sit outside the compact sticky action bar, preventing overlap with checkpoint controls. Below 960px, authoring uses the full content width and a bounded checkpoint list. Phone controls remain in normal document flow.

Desktop learners see the checkpoint list and map beside their reading panel. At tablet and phone widths, a native checkpoint chooser precedes the reading panel, with the map afterwards. Start/Finish and the selected checkpoint number are visible; Previous/Next remains optional guidance. Permission and map/photo failures never gate text or checkpoint selection.

No decorative stock photos, fake maps, invented claims or arbitrary progress scores. Preserve map attribution and the provider logo. AI assistance and image matching remain outside this interface.

The shared header shows "Signed in as" and the current session email. It updates with auth events and disappears when signed out. The phone header puts the full email on its own row and wraps long addresses.
