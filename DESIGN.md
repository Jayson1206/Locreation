# Design: Locreation

Brand: Locreation, combining location and creation. Tagline: Turn places into experiences. The shared header, home page, sign-in page and browser tab use this name; the route symbol is also the favicon. Branding covers location experiences broadly while the current authoring fields and FYP evaluation remain focused on educational tours.

The user requested more character and colours beyond green. The existing manual authoring and learner workflows retain their structure, while the palette and typography are broadened across the working website.

Use a warm, daylight-readable interface: ivory canvas, navy structure, coral primary actions, blue location guidance, amber learning content and restrained mint publication states. Colour has a stable role and accompanies real text labels. No arbitrary coloured tour categories, fake maps, stock-image placeholders or invented statistics.

Typography: self-hosted Manrope Variable from @fontsource-variable/manrope 5.3.0, with Segoe UI and system fallbacks. The normal variable face covers weights 200 to 800. Headlines use stronger weight and scale, while body text and native controls stay readable. Fontsource's official installation guidance: https://fontsource.org/docs/getting-started/variable. The original OFL license is retained in public/licenses/Manrope-OFL.txt. Font files are served by this website, with no external runtime font service.

Tokens: ink #25334b, muted #596579, canvas #f7f4ee, paper #ffffff, surface #eeeae3, line #dad8d2, primary #b54a32, primary hover #943a26, navy #223252, blue #315799, blue surface #eaf1fb, amber text #75501a, amber surface #fff1ce, coral surface #fff0e9, mint surface #e4f2e9, selection #e3ecfa, error #9c332b and control border #78879b. Panel radius 14px, larger section radius 16px and control radius 8px. Controls remain at least 44px high and have visible keyboard focus.

The shared navy header keeps the route mark, My tours link and the current signed-in email visible. The phone header gives the email its own wrapping row. Account identity follows auth events and clears when signed out.

Dashboard: an amber introduction area anchors the Create a tour action. Tour rows retain real private-draft, published or unpublished-change labels and saved timestamps. Editing links use blue. Publication states remain distinct from selection and primary actions.

Editor: overview, checkpoint details, location guidance, learning content and photos remain grouped. Location fields use a blue section band, learning fields an amber band, and photo controls a coral tint. Photos remain paired with their purpose and description. The published-link section uses mint. The compact sticky action bar excludes the full tour title, avoiding long-title overlap. Below 960px, authoring uses the full content width with a bounded checkpoint list; phone controls remain in normal flow.

Learners: a blue introduction section leads into the route and white reading panel. Start/Finish labels and checkpoint numbers retain their actual meaning. Desktop route and map sit beside content; tablet and phone use the native chooser with content before map. Current pins use coral, other pins navy. Activity prompts use amber. Every checkpoint remains freely accessible regardless of order or GPS, including map/photo/permission failure. Keep all map attribution and the provider logo.

The landing page uses the same typography and a blue introduction area with a coral emphasis and action. The20 October extension adds private brief controls, a field-by-field AI review and optional blue photo comparison panels. Existing typography/palette remain. Matching feedback uses mint for similarities and amber for unconfirmed results, with readable text and unrestricted navigation.
