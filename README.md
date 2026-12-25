# Maze Echo

Serve this folder over HTTP or HTTPS and open `index.html` to select a game. For local play, run `python3 server.py` and visit `http://127.0.0.1:8000/`. Classic is now at `classic.html`. Existing multiplayer links redirect there.

## Ward 13

Open `hospital.html` on a desktop browser. If WebGL is unavailable, a simplified first-person view loads automatically. Audio is optional. Choose a 5, 8, 12 or 16 floor hospital, then **Play solo** or **Create room**. For co-op, give the room code to one guest. They select **Join** and the host selects **Enter ward**. Use HTTPS or localhost for room encryption. The host runs the simulation, so keep the host tab active. Closing the host tab ends the session. Ward 13 uses the public EMQX and HiveMQ relays over secure WebSockets. If the link drops, keep the host tab open. The run pauses after a few seconds and resumes when the guest reconnects. A guest who reloads can use the same code once the old connection times out.

- Set your character, name, shirt color, outfit and accessory in the lobby. Drag the 3D preview or focus it and use the arrow keys to rotate. Double-click to reset the view. Enter opens the read-only console in solo play. In co-op, Enter opens chat and sends a message or closes the log. Escape cancels. Guest movement runs locally and replays pending steps after host updates.
- Walk with WASD and hold Shift to run. Press C to toggle crouch. Press L to toggle mouse lock, drag to look around or use the arrow keys. Face a ladder and hold W or look 60° up or down against it. Release W before reversing direction. Press E to take visible items from shelves, wall racks or the floor. Look for melee weapons leaning against walls. Equip with 1–4, scroll or middle-click. Right-click to use. Press Q to drop the current item. Slots 1–3 accept any equipment in pickup order, including duplicate weapons. Bandages stack to three. Slot 4 is empty hands. Each revolver retains its own rounds when dropped. Ammo goes to the equipped gun or the first available gun. Quest items are shared separately. Left-click also works when locked. Escape releases the pointer.
- H opens field notes. B toggles sound. The upper-right minimap charts explored cells from the start. Until either player collects the hospital map, only walked cells reveal walls and ladders. The pickup reveals all floors and adds hints to field notes. The view button switches between 2D and 3D. Drag the stack to rotate it. Press M for the enlarged map. Use its arrows to inspect floors and click the floor number to resume following your position. Click a cell on the highlighted floor to toggle a shared flag, or press F to flag your current cell. Close with M or Escape to follow your floor. Resize the minimap with the + and − buttons or keys. Changing floors automatically resumes following your position. With radar, green diamonds mark pickups you walk past or detect with a pulse. They persist until collection. Dropped gear appears immediately. Neither overlay pauses combat.
- Power cuts out after 15 seconds. The flashlight switches on automatically. Some floors have a breaker at the north end of the central hall. Press E to open the cover and E again to toggle two or three lights on that floor. Watch for crawling patients, wheelchairs and occasional TV scares. Linger by a TV for four seconds to hear it buzz. Patients initially chase at 40% of walking speed. Step back during the bite wind-up or interrupt it with a melee hit. Bites cause bleeding for 1–3 HP every eight seconds and suspend recovery. Equip a bandage and use it to heal 50 HP and stop bleeding. Otherwise, after seven seconds without damage you heal 2 HP per second. The green first-aid station holds one bandage and restocks 90 seconds after collection. Each pair of floors has one patient, including the enhanced patient. The fifth floor in a five-floor game has its own patient. Expert adds one extra patient for nine total.
- Find the revolver above the first floor. Ammunition is finite. The pipe, IV stand and crowbar deal one damage per click with an 80 ms stun and a one-second cooldown. Taking the eye increases detection and reduces lighting. Find the chest key on any floor. Press E to unlock the chest, then E to take the crystal. Bring the eye, three books and the blood crystal to the Witch seated on a hospital bed. Downed patients get up after 45 seconds. The eye drops only once. Taking the exit key wakes the ward, speeds patients up by 50%, increases bite damage to 35–42 HP, cuts revival time to 20 seconds and activates red guide lights. Patients can follow you on ladders. Unlock the ground-floor exit behind the starting position. Health and equipment are personal. The map, radar, relics and escape are shared.
- E opens doors, windows and vent covers. Collect coils on the floor for your shared rope supply. Tie a rope with E at the upper window or vent. Walk into an open vent with WASD. Press E to climb a tied rope at a vent or window in either direction. The map and radar together show the Witch as a purple dot. Patients detect hits, close movement and nearby item impacts outside their view. Crouching reduces detection range. Press C to duck under a fallen cabinet. Walk into loose tools, downed patients and wheelchairs to push them. The full map labels doors (D), windows (W), shaft destinations (V), low clearances (LOW) and the station (AID).
- `ward/layout.js` builds the hospital wings, cross halls and ladder shafts. Classic retains its own layout in `maze.js`. `ward/config.js` holds the tuning constants. The renderer uses locally bundled Three.js r160, GLTFLoader and SkeletonUtils. See the [asset checklist](ward/assets/README.md) for replaceable GLBs, rig conventions and PBR maps. Its license is in `vendor/three-LICENSE.txt`.
- Run `node tests/ward.mjs` for generation, progression and combat checks and `python3 tests/hospital.py` for browser coverage. Add `--expert` to test sixteen floors, `--large` to test eight floors or `--basic` to disable WebGL and audio. Add `--relay` to the browser test to check two-player startup with a local MQTT WebSocket listener on port 18764. Add `--soak` with `--relay` to interrupt traffic, wait over a minute and rejoin after a guest refresh.

## Classic

Static hosting, including GitHub Pages, saves ranked times and replays in that browser's local storage. Clearing site data clears those records.

## Shared races and leaderboard

Run `python3 server.py` with Python 3.10+ and open `http://127.0.0.1:8000/`. For a trusted LAN, set `HOST` to the computer's LAN address and have players open that address on port 8000. Configure `PORT` and `MAZE_DB` to change the port and SQLite path. The default database is `scores.sqlite3` beside the server.

Choose **New game → Ranked**. Enter a nickname and use the same size and maze code as your friends. Today's maze uses the UTC date. Each player starts their own stopwatch. Active rivals see each other's wall counts every two seconds. The clock runs through drawing, menus and submission confirmation. The server measures elapsed time from start request to submission receipt and verifies the submitted walls. Network delays can slightly affect the official time.

One board lists every perfect ranked finish across sizes, fastest first. Puzzle tags include size and code. Scores and speed bonuses do not determine placement. After submission, choose **Ranked times → Watch route** for runs on the same puzzle. Replay shows cell visits in order, accelerated for long runs. Saved routes include up to 3,000 visits.

Shared and local games use separate storage. The server shares nicknames, tags, times and routes with its users. It is intended for friendly competition with trusted players. Names are unverified, routes are client-reported and the browser knows the solution. It has no account system or anti-cheat. A server restart or an hour without a heartbeat invalidates unfinished server runs. Completed times persist in SQLite.

## Room codes

Player 1 is teal and Player 2 is pink. Shirts, arrows, chat and Treasure Hunt map contributions use these colors. Press **Enter** to open the room log. Type a message and press **Enter** again to send it and close the log. Empty Enter closes it. Join and leave notices remain in the log for the session.

Treasure Hunt uses the host’s stopwatch. Both players see each other’s trails, walls, relic pins and pickups. Undo and erase affect your own contributions. Either player can submit for the team. Capture the Treasure shares pickups and uses individual stopwatches.

The host can start another round using **New game** or the mode selector. Both players switch mazes together and keep the same room and chat history. Practice, Treasure Hunt and Capture the Treasure support rooms. The four most recent notifications appear above the bottom of the screen for five seconds. Turn on reduced motion in your device settings to skip the spiral transition.

### GitHub Pages

[Open multiplayer](https://ttuutt1ttuutt.github.io/maze-echo/multiplayer.html) or click **Room codes** in a Practice or treasure game. The host's current maze is used.

Choose **Create room** and share the ten-character code or copy the short link. The guest enters the code under **Room codes** or opens the link, then selects **Join room**. Keep the host tab open. A room holds two people. Anyone with the code can read the game traffic, so share it privately.

Rooms use MQTT.js 5.18.1 and the public EMQX test broker over secure WebSockets on port 8084. Browsers encrypt messages using AES-GCM before sending them. The broker can see connection details, timing and a derived topic. Availability depends on the broker and network. If the relay is unavailable, expand **Direct invite instead** on both devices.

1. The host clicks **Create invite**, copies the link and sends it privately. Keep this dialog open.
2. The guest opens the link, clicks **Accept invite** and sends the reply code back to the host.
3. The host pastes the entire reply and clicks **Connect**. Both players stay on the game page.

WebRTC links two browsers directly. Only exchange invites with trusted friends. Google STUN helps discover network addresses, and your partner may see your IP. Some firewalls and NAT configurations prevent connections because there is no relay. Try a different network or use the Python server below. Refreshing or leaving ends the connection. Create a fresh invitation to play again.

### Python server

Open the same Python server address on both devices. Use the mode selector beside the title to choose Practice, Treasure Hunt or Capture the Treasure. Start a 2D or 3D maze and choose **Room codes → Create room**. Give the eight-character key to one friend. They can choose **Room codes**, enter the key and join without configuring the puzzle.

Select the room key in the header to leave. The server drops inactive players after 90 seconds and forgets empty rooms. Restarting it closes all rooms.

## Controls and other modes

- Move with WASD. Drag to turn or use the arrow keys. L locks the mouse and Escape releases it. Release and press movement keys again after changing views.
- M switches views. Click or drag to draw walls. Start on a marked edge or right-click to erase.
- Practice offers a trail (T), compass and optional checks. Memory gives you up to three minutes to study before switching permanently to drawing.
- In Treasure Hunt, walk through three floating gold diamonds and use **Mark treasure** to pin their cells. Click a pin to remove it.
- All games use the Classic layout. Sound is optional.

## Browser tests

Install Playwright and Chromium with `python3 -m pip install playwright` and `python3 -m playwright install chromium`. Run each script in `tests/` with Python. For `tests/relay.py`, run an MQTT broker with a WebSocket listener on localhost port 18764. The shared test starts a temporary server with its own database.

## 3D mazes

Choose **New game → Dimension → 3D · Cube**. Each side of the cube uses the selected difficulty, from 5×5×5 to 16×16×16. All five modes also work on a single 2D floor. Only 3D requires WebGL.

- Some floors have disconnected regions. To reach the other side of Floor 1, climb to Floor 2, cross it and descend a different ladder. Individual floors also contain loops.
- Move against the ladder and look at least 60° up or down to climb automatically from any heading. In either treasure mode there are two to four ladders between adjacent floors. Treasure Hunt places relics on the bottom, middle and top floors. You can also use E and Q or the on-screen buttons.
- Drag or lock the mouse to look around. Arrow keys turn horizontally and Page Up / Page Down tilt the view.
- Arrows on the floor maps mark ladder directions. Practice and treasure modes follow your floor on arrival. Ranked and Memory leave the drawing floor under your control. One submission covers the entire cube.
- Shared races require the same size, dimension and code. Existing three-floor leaderboard entries retain their original tags.

## Capture the Treasure

Choose **Capture the Treasure** to navigate with a complete map. Your location is the arrow in your player color. Enter each gold diamond's cell to collect it. The stopwatch stops automatically on the last pickup. There are three treasures in 2D and one per floor in a cube. The floor selector marks your location and remaining treasures. The separate **Treasure Hunt** mode still asks you to discover three relics and mark them yourself.

## Cube overview

In a 3D game, choose **Cube view** or press **C**. Drag to orbit, scroll or use the zoom slider, and select a floor to highlight its walls. **Solo floor** switches to a top-down view of that floor. Turn it off to restore the previous angle. **Reset view** centers the full cube and highlights your floor. Close with **C** or **Escape**.

The arrow marks your position and heading, pink outlines mark ladders, gold marks remaining treasures, and gray marks collected treasures. The overview reveals the complete maze and treasure locations in Practice and both treasure modes. Ranked and Memory unlock it only after submission. The cube replaces the left map. Keep moving with WASD while you rotate it. The player marker follows your position and heading live.
