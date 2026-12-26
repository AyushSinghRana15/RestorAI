# RestorAI

Repair cracked photos, bring back faded colour, and change any colour afterwards.

![A cracked, faded photo of a cat](frontend/public/samples/cat-damaged.jpg)
![The same photo after RestorAI](frontend/public/samples/cat-restored.jpg)

*Cracks and fading were added to this photo for the demo. The second picture is RestorAI's real output.*

## What it does

1. **Finds and repairs cracks.** You can correct the marks with a brush first.
2. **Restores colour** from the faded shades still in the photo. AI fills in what is missing.
3. **Lets you edit colours.** Click a shirt or a wall and pick a new colour.
4. **Shows admins what is happening:** jobs, errors, speed, AI models and machine health.

It can also sharpen faces and double the photo's size.

## Quick start

You need **Python 3.12**, **Node.js 20 or newer**, and about 3.5 GB of free disk space.

**1. Install the backend and download the AI models (about 1.4 GB)**

```bash
python3.12 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python scripts/download_models.py
```

On Windows, use `venv\Scripts\activate` instead of the second line.

**2. Start the backend**

```bash
python -m backend.run
```

**3. In a second terminal, start the website**

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:3000>. No photo handy? Choose **Try our sample**.

## Admin dashboard

Open <http://localhost:3000/admin>. To see your admin token:

```bash
cat backend/data/admin_token
```

## Documentation

| Guide | Read it to |
|---|---|
| [User guide](docs/user-guide.md) | Restore and recolour a photo |
| [Admin guide](docs/admin-guide.md) | Monitor RestorAI and fix problems |
| [How it works](docs/how-it-works.md) | Understand or change the code |

## Tests

```bash
pip install -r requirements-dev.txt
python -m pytest
```

## Licence

RestorAI's code is under the licence in [LICENSE](LICENSE). The AI models have their own licences: see
[How it works](docs/how-it-works.md#ai-models) before using RestorAI commercially.
