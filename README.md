<div align="center">

# ◉ TIMEFOLD

### Cinematic 24-Hour Time-Blocking Planner

**Plan your day. Enter focus. Review your time.**

[![Live Demo](https://img.shields.io/badge/Live_Demo-Launch_TIMEFOLD-00D4FF?style=for-the-badge&logo=googlechrome&logoColor=white)](https://sagnic05.github.io/TIMEFOLD/)
[![GitHub](https://img.shields.io/badge/GitHub-Source_Code-181717?style=for-the-badge&logo=github)](https://github.com/sagnic05/TIMEFOLD)
[![License](https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge)](LICENSE)

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat-square&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat-square&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black)
![SVG](https://img.shields.io/badge/SVG-FFB13B?style=flat-square&logo=svg&logoColor=black)
![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-Deployed-222222?style=flat-square&logo=githubpages&logoColor=white)
![Dependencies](https://img.shields.io/badge/Dependencies-Zero-00C896?style=flat-square)

</div>

---

## Overview

**TIMEFOLD** is a cinematic, browser-based time-blocking planner that turns your day into an interactive 24-hour clock.

Instead of managing your schedule through a conventional calendar, you can create time blocks directly on a circular timeline, identify scheduling conflicts, start focus sessions and review how your actual time compares with your plan.

Built with HTML, CSS, vanilla JavaScript and SVG, TIMEFOLD requires no frameworks, accounts, API keys or backend services.

> *A visual workspace for the most limited resource we have: time.*

---

## Live Experience

### [Launch TIMEFOLD](https://sagnic05.github.io/TIMEFOLD/)

Open the planner directly in your browser. No installation required.

---

## Screenshots

<div align="center">

### Interactive 24-Hour Planner

![TIMEFOLD Planner](assets/screenshots/planner.png)

### Focus Session

![TIMEFOLD Focus Mode](assets/screenshots/focus.png)

### Daily Review

![TIMEFOLD Daily Review](assets/screenshots/review.png)

### Mobile Experience

<img src="assets/screenshots/mobile.png" alt="TIMEFOLD mobile planner" width="320">

</div>

---

## Core Features

### ◉ Interactive 24-Hour Clock

- Visual circular schedule with colour-coded time blocks.
- Live time indicator and orbital rings.
- Drag on the clock to create a block.
- Move existing blocks in 15-minute increments.
- Support for blocks that cross midnight.
- Navigate between dates or return to today instantly.

### ⚡ Time-Blocking System

- Create, edit, duplicate and delete blocks.
- Assign categories and optional notes.
- Detect overlapping schedules.
- Adjust conflicting blocks or explicitly keep the overlap.
- Undo supported actions.
- Load a sample day without overwriting existing blocks.

### 🎯 Focus Sessions

- Start a focus timer from a scheduled block.
- Pause, resume, reset or end a session.
- Minimise the timer while continuing to use the planner.
- Timestamp-based timing.
- Track actual focus time for daily review.

### 📊 Daily Review

- Compare planned time with actual focus time.
- View unallocated time.
- Review time distribution by category.
- Identify gaps and overlaps in your schedule.

### 🎨 Cinematic Interface

- Dark, atmospheric visual identity.
- Animated opening sequence.
- Interactive SVG clock.
- Responsive desktop and mobile layouts.
- Replayable introduction.
- System-aware and reduced-motion settings.

### 💾 Local Data Management

- Automatic browser-based saving.
- JSON export and import.
- Import validation before replacing existing data.
- Recovery backup for corrupted saved data.
- No account or cloud database required.

---

## Technology Stack

| Technology | Purpose |
|---|---|
| HTML5 | Application structure |
| CSS3 | Cinematic styling and responsive layouts |
| JavaScript | Planner logic and interactions |
| SVG | Interactive clock and focus visualisation |
| LocalStorage | Persistent browser storage |
| GitHub Pages | Static website hosting |

**Zero frameworks. Zero build steps. Zero paid APIs.**

---

## Project Structure

```text
TIMEFOLD/
│
├── index.html
├── README.md
├── LICENSE
├── .gitignore
│
├── assets/
│   ├── favicon.svg
│   └── screenshots/
│
├── css/
│   ├── styles.css
│   ├── animations.css
│   └── responsive.css
│
└── js/
    ├── planner.js
    ├── storage.js
    ├── focus.js
    ├── review.js
    ├── clock.js
    └── app.js
```

---

## Getting Started

### Option 1 — Use the Live Website

Visit [TIMEFOLD Live Demo](https://sagnic05.github.io/TIMEFOLD/).

### Option 2 — Run Locally

**1. Clone the repository**

```bash
git clone https://github.com/sagnic05/TIMEFOLD.git
```

**2. Enter the project folder**

```bash
cd TIMEFOLD
```

**3. Start a local server**

```bash
python -m http.server 8000
```

**4. Open in your browser**

```text
http://localhost:8000
```

You can also open `index.html` directly or use the Live Server extension in VS Code.

No npm installation or build process is required.

---

## How to Use

1. Open TIMEFOLD and select a date.
2. Drag on the clock ring or select **Add block**.
3. Enter a title, start time, duration and category.
4. Save the block and arrange your schedule.
5. Start a focus session from a scheduled block.
6. Open **Review** to compare planned and actual time.
7. Use **Settings** to export or import your planner data.

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `N` | Create a new block |
| `←` | Previous day |
| `→` | Next day |
| `T` | Return to today |
| `Tab` | Navigate interactive controls |
| `Enter` | Select a focused block |
| Arrow keys on a focused block | Move the block by 15 minutes |
| `Esc` | Cancel a drag or close a dialog |

---

## Design Philosophy

TIMEFOLD is built around three principles:

- **Clarity:** Make the structure of an entire day visible at a glance.
- **Focus:** Move from planning to a dedicated timed session.
- **Reflection:** Compare intentions with actual time spent.

The circular interface makes time a spatial experience rather than just a list of appointments.

---

## Use Cases

- Student study schedules
- Exam preparation
- Coding practice
- Deep work sessions
- Daily routine planning
- Project work
- Personal productivity
- Time management and reflection

---

## Data & Privacy

TIMEFOLD stores planner data locally in the browser using `localStorage`.

- No registration required.
- No backend database.
- No cloud synchronisation.
- No API keys.
- No server-side storage of planner data.

Export a JSON backup before clearing browser data or switching devices.

Importing a backup replaces existing blocks and sessions after confirmation.

---

## Important Behaviour

- Time blocks can span midnight.
- Overlaps require an explicit decision.
- A focus session follows the duration of its associated block.
- Actual time is attributed to the day the session occurred.
- Planned time counts overlapping periods once, while category totals include each block's full duration.

---

## Known Limitations

- No recurring blocks or reminders.
- No cross-device synchronisation.
- No notification sounds.
- Completed sessions while the app is closed are reconciled on the next visit.
- Time calculations use local wall-clock time.
- Device clock changes can affect session timing.
- The current interface does not include a light theme.

---

## Deployment

TIMEFOLD is designed for static hosting through GitHub Pages.

To deploy your own copy:

1. Fork or clone this repository.
2. Open **Settings → Pages**.
3. Select **Deploy from a branch**.
4. Choose `main` and `/ (root)`.
5. Save the configuration.

The project uses relative asset paths for repository-subdirectory hosting.

---

## License

Distributed under the MIT License.

See [LICENSE](LICENSE) for details.

---

## Author

<div align="center">

### Sagnic Bhattacharyya

**Computer Science & Engineering Student | Web Developer**

[![GitHub](https://img.shields.io/badge/GitHub-sagnic05-181717?style=for-the-badge&logo=github)](https://github.com/sagnic05)
[![Portfolio](https://img.shields.io/badge/Portfolio-Visit-0078D4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://sagnic05.github.io/sagnic_portfolio2.0/)
[![LeetCode](https://img.shields.io/badge/LeetCode-Sagnic05-FFA116?style=for-the-badge&logo=leetcode&logoColor=black)](https://leetcode.com/u/Sagnic05/)

---

### [◉ Launch TIMEFOLD](https://sagnic05.github.io/TIMEFOLD/)

If you find this project useful, consider giving it a star.

**Built with creativity, code and a passion for visual technology.**

</div>
