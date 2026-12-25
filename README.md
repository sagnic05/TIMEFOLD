# TIMEFOLD

A cinematic 24-hour time-blocking planner. Plan your day on a circular clock, catch conflicts, run focus sessions and compare what you planned with what you did.

**Live demo:** _placeholder, add after deployment:_ `https://sagnic05.github.io/TIMEFOLD/`

## Features

- 24-hour SVG clock with block segments, orbital rings and a live time indicator
- Create, edit, duplicate and delete blocks, with undo
- Drag on the ring to create or move a block, in 15-minute steps
- Blocks that cross midnight appear on both days
- Overlap detection with an explicit "Keep overlap" choice
- Focus timer based on timestamps, with pause, resume, reset and end
- Daily review: planned, unallocated and actual time, by category
- Sample day that never overwrites your blocks
- JSON export and import with validation
- Keyboard support and a reduced-motion setting
- A 2.5-second opening sequence, shown once and replayable

## Screenshots

![Planner](assets/screenshots/planner.png)
![Focus mode](assets/screenshots/focus.png)
![Daily review](assets/screenshots/review.png)

<img src="assets/screenshots/mobile.png" alt="Mobile layout" width="320">

## Technology

HTML5, CSS3, vanilla JavaScript and SVG. No frameworks, dependencies, build step or backend.

## Run locally

Open the folder in VS Code and start **Live Server**, or open `index.html` directly in a browser.

## Deploy to GitHub Pages

1. Create a repository named `TIMEFOLD`.
2. From this folder:
   ```
   git init
   git add .
   git commit -m "Add TIMEFOLD"
   git branch -M main
   git remote add origin https://github.com/sagnic05/TIMEFOLD.git
   git push -u origin main
   ```
3. In the repository, open **Settings → Pages**, choose **Deploy from a branch**, then `main` and `/ (root)`.

All paths are relative, so the site works under `/TIMEFOLD/`.

## Controls

| Action | Mouse or touch | Keyboard |
| --- | --- | --- |
| New block | Drag the empty ring, or **Add block** | `N` |
| Select a block | Click a segment or list entry | `Tab`, then `Enter` |
| Move a block | Drag its segment, or **Edit** | Arrow keys on a focused segment |
| Change day | Arrows or date picker | `←` `→` |
| Today | **Today** | `T` |
| Cancel a drag or close a dialog | | `Esc` |

Midnight (00) is at the top of the clock and time runs clockwise.

## Data storage

Everything is saved automatically in this browser's `localStorage` under `timefold.v1`. Nothing is sent anywhere.

- Clearing site data deletes your planner, so export a backup now and then.
- Damaged saved data is skipped, and the original is copied to `timefold.corrupt-backup`.
- If storage is blocked, the app still works and warns you that changes will not persist.
- Import replaces all blocks and sessions after you confirm. One invalid entry rejects the whole file.

## Rules worth knowing

- Blocks last between 1 and 24 hours.
- A focus session lasts as long as its block. One can run at a time.
- Actual time counts on the day the focus happened, even if the block was planned for another day.
- Planned time counts overlaps once. Category rows count each block in full.

## Known limitations

- No recurring blocks, reminders or notifications.
- No sync between devices. Use export and import.
- No alert sound. A completed session shows on screen and in the tab title.
- A session that reaches zero while the app is closed is marked complete on the next visit.
- Times are local wall-clock times. A block spanning a daylight-saving change keeps its planned length.
- Changing the device clock during a session changes the elapsed time.
- Light theme is not included.

## License

MIT. See [LICENSE](LICENSE).
