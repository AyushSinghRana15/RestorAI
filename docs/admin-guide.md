# Admin guide

## Sign in

Open `/admin` (also linked at the bottom of every website page) and enter the admin token. RestorAI creates one in `backend/data/admin_token` the first time it
starts. To choose your own, set `RESTORAI_ADMIN_TOKEN` in a `.env` file (copy `.env.example`) and restart.

The browser forgets the token when you close the tab. Photos are never shown in the admin dashboard.

## What each tab shows

| Tab | Use it to |
|---|---|
| Overview | See alerts, totals, success rate, and how long each step takes |
| Jobs | Follow one photo: its timeline, warnings and logs. Run it again or delete it |
| Logs | Search messages by text, level or job number |
| Models | Check that each AI model is present and working |
| System | Watch processor, memory, disk space and the queue |

"Typical time" is the median. "Slowest 5%" is the 95th percentile: 95 of 100 were at least this fast.

## Alerts

| Alert | What to do |
|---|---|
| A model is not available | Run `python scripts/download_models.py`, then restart |
| Restorations failed in the last hour (20% or more) | Open Jobs, filter by Failed, and read the logs |
| Server errors | Search Logs for errors |
| Less than 5 GB of disk space | Delete old jobs |
| Memory over 92% full | Close other programs |
| A photo has waited over 5 minutes | Check whether a large job is running |
| Machine readings have stopped | Restart the backend |

Alerts appear on this page only. RestorAI does not send email or messages.

## What is kept

- **Photos and jobs** stay until they are deleted.
- **Logs, timings and machine readings** are deleted after 14 days (`RESTORAI_TELEMETRY_DAYS`).
- Everything is in `backend/data`. Back up that folder to keep it.

## Before putting RestorAI on the internet

This version is made for one computer or a trusted network. First:

1. Put it behind HTTPS, so the admin token and photos are encrypted.
2. Add user accounts or a rate limit. At present anyone who can reach the site can upload photos.
3. Decide how long to keep photos, and delete old ones.
4. Run one backend process only. The queue lives inside it.

## Problems

| Problem | Fix |
|---|---|
| "The RestorAI server is not responding" | Start the backend: `python -m backend.run` |
| Many wrong crack marks, or "Used the basic crack finder" in Logs | The scratch detector file is missing: run the download script |
| "Used the basic crack filler instead of LaMa" | The LaMa file is missing: run the download script |
| Port 8000 or 3000 is in use | Stop the other program. If you change the backend port, also change it in `frontend/vite.config.js` |
| Dark lines where cracks were | Paint a little wider than the crack and restore again |
