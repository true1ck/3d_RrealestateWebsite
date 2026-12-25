# Meridian Residences: a PandaPath 3D real estate demo

A scroll-driven tour of a fictional 32-level tower, rendered live with Three.js.

- Tour: skyline, arrival, lobby, architecture, sky residence, rooftop, availability
- Morning / noon / sunset / night, and three facade finishes
- Free-orbit "Explore in 3D", hotspot labels, floor picker
- Residences, EMI calculator, enquiry form, PandaPath contact links
- Path-traced stills per stop (Blender Cycles), with a switch back to live 3D
- Drop-in filmed or AI-generated footage per stop (see [MEDIA.md](MEDIA.md))

```bash
npm install
npm run dev            # local preview
npm run build          # static site in dist/
npm run build:single   # one self-contained HTML in dist-single/ (3D only)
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
