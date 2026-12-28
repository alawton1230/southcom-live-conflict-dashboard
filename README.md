# SOUTHCOM Conflict Monitor

A phone-friendly dashboard of news, aircraft and merchant shipping in the U.S. Southern Command region. Unofficial.

## Run it on GitHub (no computer needed)
1. **Make the repository public:** Settings, General, Danger Zone, Change visibility. Free GitHub Pages needs this. Everyone will be able to see the code, its history and your username.
2. **Turn on the page:** Settings, Pages, and under Source choose **GitHub Actions**.
3. **Publish now:** Actions, Update dashboard, Run workflow. After a few minutes the page is at https://alawton1230.github.io/southcom-live-conflict-dashboard/

It then updates about every 30 minutes. GitHub sometimes runs late, and may pause the schedule after 60 days without repository activity. If it does, turn it back on under Actions.

### Turn on live ship positions (optional)
1. Sign in at https://aisstream.io with your GitHub account and create a free API key.
2. In this repository: Settings, Secrets and variables, Actions, New repository secret. Name it `AISSTREAM_KEY` and paste the key as the value. Never put the key in a file here.

## Or run it at home with Tailscale
Use this for a private link or 10-minute updates. It needs a computer that stays on. For live ships, put your AISStream key in a file named `aisstream-key.txt` beside `server.js`.

### Start it
1. Install Node.js (the LTS version) from https://nodejs.org.
2. On this GitHub page choose Code, then Download ZIP, and unzip it somewhere permanent.
3. Windows: double-click `start-windows.bat`. Mac: open Terminal, type `bash ` (with a space), drag `start-mac-linux.command` into the window and press Return. Linux: run `./start-mac-linux.command`.
4. Open http://localhost:8080 on that computer. The first check takes about 30 seconds, or a few minutes with live ships on.

Phones can view the page but can't run it. On a phone, open your link and use Share > Add to Home Screen to get an icon.

Leave the window open and stop the computer from sleeping. If either stops, the site goes down.

### Share it with Tailscale
Install Tailscale on the same computer and sign in. Then open a second terminal (on Windows, as Administrator) and choose one.

**Anyone with the link, no Tailscale needed:**

    tailscale funnel --bg 8080

The first time, it may give you a link to approve HTTPS and Funnel. Then it prints your address, which ends in `.ts.net`. This is public: anyone who has or finds the address can view the page.

**Only people on your Tailscale network, or people you share the computer with:**

    tailscale serve --bg 8080

To let a friend in, open the Tailscale admin page, go to Machines, open the menu beside this computer and choose Share. They need a free Tailscale account. Sharing covers the whole computer, not just this page, so Funnel exposes less for a page like this.

If `tailscale` isn't found on a Mac, use `/Applications/Tailscale.app/Contents/MacOS/Tailscale` in its place. On Linux, put `sudo` first.

**Stop sharing:** `tailscale funnel reset` or `tailscale serve reset`.

## Good to know
- The analysis comes from fixed rules in `collect.js`, not from Claude. "Usual" is the median for the same time of day, and needs 5 days of data first.
- Category, place and severity come from headline rules in the same file, and are sometimes wrong. The outlets and searches are lists at the top.
- The casualties, posture, airspace-notice and oil panels are a snapshot from 28 December 2026. They don't update.
- Aircraft and ship feeds miss a lot, especially far from shore and when transmitters are off. Don't use any of this for navigation or safety.
- Sources: Google News feeds, adsb.lol (ODbL) with airplanes.live and adsb.fi as backups, AISStream, and IMF PortWatch. They're free services that can change or limit access. Keep this personal and non-commercial.

## What's in here
- `collect.js`: collects everything and works out the analysis.
- `.github/workflows/update.yml`: runs it on GitHub every 30 minutes.
- `public/`: the page.
- `server.js` and the `start-` files: for running it at home instead.
- `claude-version/`: a separate earlier version that runs as a Claude artifact. Nothing else uses it.
- The `data` branch: the latest collected data, replaced on every run. `last-run.txt` there is the log.
