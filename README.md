# Maze Echo

Open `index.html` in a modern browser to play. Static hosting, including GitHub Pages, saves ranked times and replays in that browser's local storage. Clearing site data clears those records.

## Shared races and leaderboard

Run `python3 server.py` with Python 3.10+ and open `http://127.0.0.1:8000/`. For a trusted LAN, set `HOST` to the computer's LAN address and have players open that address on port 8000. Configure `PORT` and `MAZE_DB` to change the port and SQLite path. The default database is `scores.sqlite3` beside the server.

Choose **New game → Ranked**. Enter a nickname and use the same size and maze code as your friends. Today's maze uses the UTC date. Each player starts their own stopwatch. Active rivals see each other's wall counts every two seconds. The clock runs through drawing, menus and submission confirmation. The server measures elapsed time from start request to submission receipt and verifies the submitted walls. Network delays can slightly affect the official time.

One board lists every perfect ranked finish across sizes, fastest first. Puzzle tags include size and code. Scores and speed bonuses do not determine placement. After submission, choose **Ranked times → Watch route** for runs on the same puzzle. Replay shows cell visits in order, accelerated for long runs. Saved routes include up to 3,000 visits.

Shared and local games use separate storage. The server shares nicknames, tags, times and routes with its users. It is intended for friendly competition with trusted players. Names are unverified, routes are client-reported and the browser knows the solution. It has no account system or anti-cheat. A server restart or an hour without a heartbeat invalidates unfinished server runs. Completed times persist in SQLite.

## Controls and other modes

- Move with WASD. Drag to turn or use the arrow keys. L locks the mouse and Escape releases it. Release and press movement keys again after changing views.
- M switches views. Click or drag to draw walls. Start on a marked edge or right-click to erase.
- Practice offers a trail (T), compass and optional checks. Memory gives you up to three minutes to study before switching permanently to drawing.
- In Treasure Hunt, walk through three floating gold diamonds and use **Mark treasure** to pin their cells. Click a pin to remove it. Colored outlines on walls are landmarks.
- Non-ranked games can use the Loops and rooms layout. Sound is optional.

## Browser tests

Install Playwright and Chromium with `python3 -m pip install playwright` and `python3 -m playwright install chromium`. Run each script in `tests/` with Python. The shared test starts a temporary server with its own database.

## 3D mazes

In **New game**, choose **3D · Three floors** under **Dimension**. All four modes support both dimensions. 3D uses WebGL and needs no external assets. The default 2D game remains available without WebGL.

- Start on Floor 1. Move forward one cell to the teal stairs and press **E** to ascend. Move north another cell to the ramp and press **E** again. **Q** descends. Alternate ladders connect the floors near the far end of the maze. On touch screens use the E and Q buttons.
- Drag or lock the mouse to look around, including directly up and down. Arrow keys rotate horizontally and Page Up / Page Down tilt the view. Movement follows your horizontal heading. Vertical travel is restricted to the marked connections.
- Use the floor selector above the map to review and draw each floor. Arrows show the fixed connections. Practice and Treasure Hunt follow your floor on arrival. Ranked and Memory leave the drawing floor under your control.
- One submission covers every floor. Treasure Hunt places one relic per floor. In the shared leaderboard a tag such as 8×8×3 identifies a three-floor game. Race with the same code, size and dimension.
