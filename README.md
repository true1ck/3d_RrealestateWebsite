# Meridian Residences: a PandaPath real estate demo

A scroll-driven video tour of a fictional 32-level tower.

- Tour: skyline, arrival, lobby, architecture, sky residence, rooftop, availability
- AI-generated clips that play as you scroll (see [MEDIA.md](MEDIA.md))
- Floor picker on a still of the tower
- "Rotate the tower": drag to look round, shown once an `Orbit` clip is added
- Residences, EMI calculator, enquiry form, PandaPath contact links

```bash
npm install
npm run dev            # local preview
npm run build          # static site in dist/
```

The project, prices, sizes and availability are illustrative. The enquiry form sends nothing;
connect it to your backend before using it for leads.

## Re-rendering the stills

```bash
pip install bpy
python3 render/fetch_assets.py
python3 render/render.py                 # all scenes, slow on CPU
python3 render/render.py lobby --preview # quick check
```
