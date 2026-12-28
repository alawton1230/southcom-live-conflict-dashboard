# SOUTHCOM Conflict Monitor, self-hosted

It checks the news every 10 minutes by itself. It needs no Claude, no accounts and no keys.
It runs on one computer that stays on, and Tailscale gives friends a link to it.

## 1. Start it
1. Install Node.js (the LTS version) from https://nodejs.org.
2. On this GitHub page choose Code, then Download ZIP, and unzip it somewhere permanent.
3. Windows: double-click `start-windows.bat`. Mac: open Terminal, type `bash ` (with a space), drag `start-mac-linux.command` into the window and press Return. Linux: run `./start-mac-linux.command`.
4. Open http://localhost:8080 on that computer. The first news check takes about 30 seconds.

Phones can view the page but can't run it. On a phone, open your link and use Share > Add to Home Screen to get an icon.

Leave the window open and stop the computer from sleeping. If either stops, the site goes down.

## 2. Share it with Tailscale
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
- After a restart, Tailscale resumes the link by itself, but you must start the monitor again.
- Visitors can only view. The server gives out only the files in `public`, the event list and aircraft positions.
- Category, place and severity come from headline rules in `server.js`, and are sometimes wrong. The outlets and searches are lists at the top of that file.
- The casualties, posture, airspace-notice and oil panels are a snapshot from 28 December 2026. They don't update.
- News comes from Google News feeds, aircraft from adsb.lol. Both are free services that can change or limit access. Keep this personal and non-commercial.

## What's in here
- `server.js`: the web server and news updater. Settings are at the top.
- `public/`: the page that phones and browsers load.
- `events.json`: collected reports. The server creates it, and it isn't saved to GitHub.
- `claude-version/`: the separate version that runs as a Claude artifact and updates by asking Claude to search. The self-hosted version doesn't use it.
