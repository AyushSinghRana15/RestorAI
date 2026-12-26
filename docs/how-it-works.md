# How it works

```
Browser (React)  ->  API (FastAPI)  ->  Queue  ->  Worker, one photo at a time
                          |                          repair -> colour -> faces -> enlarge
                          v                             |
                     SQLite database  <-----------------+  timings, logs, machine health
                          |
                     Admin dashboard
```

One worker is deliberate: each AI model uses a lot of memory, and running two photos at once would be slower.

## Where things are

| Path | Contents |
|---|---|
| `backend/pipelines/cracks.py` | Finding and filling cracks |
| `backend/pipelines/colour.py` | Restoring colour |
| `backend/pipelines/enhance.py` | Faces and enlarging |
| `backend/pipelines/worker.py` | The queue |
| `backend/models/` | Model list, loading, and the colour network |
| `backend/monitoring/` | Database, logs, timings, machine readings |
| `backend/api/routes.py`, `admin.py` | Public and admin API |
| `frontend/src/pages/` | Website pages: Home, How it works, About, Help, Privacy, and the restore and admin pages |
| `frontend/src/components/Site.jsx` | Shared page frame, footer and headings |
| `frontend/public/photos/` | Public-domain vintage photos on the home page. Sources are listed in `Timeline.jsx` |
| `frontend/src/studio/` | Crack, restore and colour screens |
| `frontend/src/lib/colour.js` | Colour editor maths |
| `frontend/src/admin/` | Admin screens and charts |

## The steps

**Finding cracks.** Microsoft's scratch detector, trained on real old photos, looks at the photo at two sizes: one for
hairlines, one for wide cracks. It only learned pale scratches, so it also looks at a negative, where dark cracks turn
pale. Whiskers, wires and lattice towers can still fool it, which is why people check the result.

**Filling cracks.** LaMa redraws the marked areas plus a thin margin. The margin matters: scanning and JPEG leave a
faint halo beside each crack, and without the margin LaMa turns that halo into a dark line.

**Restoring colour.**

1. Measure how much real colour is left. Sepia is a single tint that follows brightness, so it counts as none. So do
   tintypes, which are dark all over with a brown varnish.
2. Undo fading by stretching red, green and blue back to their full range. This removes the yellow cast.
3. Strengthen the surviving colours, and give them to the SIGGRAPH17 network as hints.
4. Use the network's colours mostly where none survived. Brightness always comes from the photo.

**Faces.** GFPGAN redraws each face, and 70% of its detail is blended in. Only brightness is taken, so skin keeps its
restored colour.

**Editing.** Runs in the browser. Colours are converted to OKLab, which separates lightness from colour, so an area
can change colour while its shadows stay. Download applies the same edits at full size.

If a model is missing, repair and colour fall back to simpler methods, faces and enlarging are skipped, and the
person is told. Crack finding falls back to simple rules that make more mistakes; this shows in the admin Logs.

## AI models

| Model | Job | Project licence |
|---|---|---|
| [Scratch detector](https://github.com/microsoft/Bringing-Old-Photos-Back-to-Life) | Find cracks | MIT |
| [LaMa](https://github.com/advimman/lama) | Fill cracks | Apache 2.0 |
| [SIGGRAPH17](https://github.com/richzhang/colorization) | Restore colour | BSD 2-Clause |
| [GFPGAN](https://github.com/TencentARC/GFPGAN) | Sharpen faces | Apache 2.0, with parts under other terms |
| [facexlib](https://github.com/xinntao/facexlib) | Find faces | MIT |
| [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) | Enlarge | BSD 3-Clause |

Check each project's current terms before commercial use, GFPGAN's most carefully: some of its parts and training
data have non-commercial terms.

PyTorch is held at 2.9.1 because newer releases removed a function needed to load LaMa.

## API

| Request | Does |
|---|---|
| `POST /api/jobs` | Upload a photo (form field `file`) and find cracks |
| `GET /api/jobs/{id}` | Status, progress, warnings and image links |
| `POST /api/jobs/{id}/detect` | Find cracks again: `{"sensitivity": 40}` |
| `PUT /api/jobs/{id}/mask` | Replace the crack marks with a black and white PNG |
| `POST /api/jobs/{id}/restore` | Start restoring |
| `GET /api/jobs/{id}/images/{name}` | `original`, `mask`, `repaired`, `coloured` or `final` |
| `DELETE /api/jobs/{id}` | Delete the photo and its results |

Restore options, with their defaults:

```json
{"repair": true, "colour": true, "colour_mode": "auto", "colour_strength": 80, "faces": false, "upscale": false}
```

Admin requests are under `/api/admin` and need the header `Authorization: Bearer <token>`. While the backend is
running, <http://localhost:8000/docs> lists every request and lets you try it.

## Known limits

- Colour that has gone completely can only be guessed.
- Large missing areas, such as a torn-off corner, are filled with plausible but invented detail.
- Colour edits are not saved on the server.
- There are no user accounts.
