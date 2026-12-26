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

Veo's video is only 720p, but the still it was made from is much sharper. Pass it as a third
argument, `scripts/add-media.sh "<Stop>" <video> <still>`, and the site shows it while the clip is
at its first frame, where the card is read. It only works when the clip still starts on that view:
trimming the opening of a clip breaks the match (Architecture has no still for that reason).

The script saves 1080p WebP frames. It needs `cwebp` (`brew install webp`; without it the frames are
JPEG), and on macOS 26 or later it sharpens 720p clips with the system's super resolution.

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
| Availability | Uses the Orbit frames: the visitor turns the tower and picks a floor. Re-measure the tower edges in `src/tower.js` if you replace them | |
| Orbit | The Skyline still | A full circle round the tower in four clips, each starting on the last frame of the one before. The fourth is also given the first view as a second image, so it ends there and the frames loop (`"loop": true` in the manifest). Veo cannot turn one clip's city into the other's by moving the camera, so near the end (about frames 162 to 170) it fades between them |

## Second shots

Skyline to Rooftop each play two shots: the clip above, then a second one. For each, make a new still
with a frame of the first clip attached as the reference, animate it, cut off anything that jumps or
morphs, join the two with a 0.6 s crossfade and add the joined file.

```bash
ffmpeg -i first.mp4 -i second.mp4 -filter_complex "[0:v]fps=24,settb=AVTB[a];[1:v]fps=24,settb=AVTB[b];[a][b]xfade=duration=0.6:offset=<first clip's length - 0.6>" -an -crf 12 joined.mp4
```

| Stop | Second still | Camera move |
|---|---|---|
| Skyline | Closer view of the bronze crown and top floors | Smooth arc around the crown |
| Arrival | At the entrance doors, looking into the lobby | Walk in through the doors |
| Lobby | From beside the concierge desk toward the windows and lounge | Slow sideways glide |
| Architecture | Close to one rounded corner, balconies and fins | Rise past the balconies |
| Sky home | From the dining table toward the open balcony door | Walk out toward the view |
| Rooftop | Low at the near end of the pool, looking along the water | Glide forward along the pool |

A card rests near the start of a two-shot stop (`.shot.long` in `src/style.css`). Keep the crossfade,
and any change of shot, well after that point.

## Before showing customers

Say that the visuals are concept renders. In India, advertising a real project also needs its RERA
registration number, and visuals should match the sanctioned plans.
