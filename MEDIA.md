# Making the tour photoreal

Each tour stop plays a clip generated from a still. Generate them and drop them in.

## Run this on your Mac

Open Claude Code in this repo and paste:

> Use the imagegen skill. For each stop in MEDIA.md, make the still with Nano Banana, then animate
> it with Veo (landscape 16:9) using that still as the reference. Add each result with
> `scripts/add-media.sh "<Stop>" <file>` (videos are cut into frames that play on scroll),
> then run `npm run dev` and check the scroll.
> Stop when the Veo allowance runs out and tell me what is left.

One Gemini Pro window gives roughly 4 Veo clips, so do Skyline, Lobby, Sky home and Rooftop first.
A still alone also works (the site adds a slow zoom).

## Keep the shots consistent

Make the Skyline still first and attach it as a reference for every other image.

Style suffix for every prompt: *photorealistic architectural photography, blue hour just after sunset,
warm interior light, 24mm lens, straight verticals, no people, no text, no logos, 16:9.*

Clip rules: one continuous slow camera move, no cuts, no morphing, building geometry unchanged.

| Stop | Still prompt | Camera move for Veo |
|---|---|---|
| Skyline | A slender 32-storey residential tower with rounded floor plates, wraparound glass balconies lit by thin warm strips, full-height bronze fins, open bronze crown, city skyline behind | Slow drone push-in, rising slightly |
| Arrival | Street-level entrance of the same tower: lit cantilevered canopy, double-height glass lobby, landscaped forecourt | Slow dolly forward through the entrance doors |
| Lobby | Double-height lobby: cream marble floor, timber concierge wall with vertical light lines, three suspended rings of light, low cream sofas | Slow glide toward the concierge desk |
| Architecture | Close view of the curved balconies and bronze fins of the same tower | Vertical rise from level 5 to level 25 |
| Sky home | Level-24 living and dining room with curved floor-to-ceiling glass, cream sofa, marble round table, city lights outside | Slow walk toward the glass |
| Rooftop | Rooftop infinity pool and sun deck under a bronze pergola, city below | Low glide across the water toward the skyline |
| Availability | A frame from the Skyline clip, saved as `public/media/availability.jpg`; re-measure the floor positions in `src/picker.js` if you replace it | |
| Orbit | The Skyline still | Slow drone arc round the front of the tower, left to right, tower kept centred and unchanged |

## Before showing customers

Say that the visuals are concept renders. In India, advertising a real project also needs its RERA
registration number, and visuals should match the sanctioned plans.
