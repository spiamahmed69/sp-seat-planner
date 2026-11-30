# SP Seat Planner

A free classroom seating plan maker that runs entirely in the browser. Build a room, add students, place them on desks, shuffle seats at random, and print the finished layout.

**Live demo:** https://spiamahmed69.github.io/sp-seat-planner/ (after GitHub Pages is enabled for this repository)

## Features

- Four classroom layouts: Rows, Pairs, Groups of four, and U-shape, with 1–10 rows and columns
- Student management: add, rename, and remove students (names only, stored locally)
- Seat students by drag-and-drop or by tapping a student and then a desk; swap two seats by dragging one onto the other
- Random seating: shuffle everyone, or fill empty desks only
- Keep-together and keep-apart pairs — the shuffler tries 400 arrangements, keeps the best, and reports honestly how many rules it satisfied
- Multiple rooms/classes saved in localStorage; rename, delete, and switch between them
- Export a room as JSON and import it back (validated)
- Clean print view showing only the room, teacher's desk, and names

## Pages

- `index.html` — the planner itself
- `features.html` — feature overview
- `how-to.html` — step-by-step guide
- `faq.html` — frequently asked questions
- `developer.html` — about the developer
- `404.html` — custom not-found page

## Technology

HTML5, CSS3, and vanilla JavaScript (ES6+) only. No frameworks, no build step, no server. All data is stored in the browser's local storage; nothing is uploaded anywhere.

## Privacy

Only student names are stored, and only on the user's own device. There is no account, no tracking, and no server-side storage. Clearing browser data deletes saved rooms, so export a JSON copy of any room you want to keep.

## Developer

Developed by **SP Siam Ahmed** — Full Stack Web Developer, CEO Nlith Agency.

Project by [Nlith Agency](https://nlith-agency.netlify.app/). Part of the SP Siam Ahmed Projects collection.

- GitHub: https://github.com/spiamahmed69/sp-seat-planner
- Live site: https://spiamahmed69.github.io/sp-seat-planner/
