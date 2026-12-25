# WhoKnows

**If someone is away tomorrow, what breaks?**

WhoKnows shows which parts of your work only one person knows, before that person is on leave.

**[Try it live](https://whoknows-lvdn.onrender.com)** (the free server sleeps, so the first visit can take a minute)

**[Watch the demo video](docs/WhoKnows_demo.mp4)** (about 90 seconds, with captions and an AI voice)

![Priya is picked as away and the systems only she knows go dark. Then a GitHub project is imported and two people are picked as away. Last, the list across all projects is copied for a handover](docs/demo.gif)

## The problem

In day-to-day office work, people often realise that someone was critical to a module only after that person leaves. WhoKnows is a tracker and a VS Code extension that helps a team see beforehand which modules only one person can handle.

**The question it answers:** someone is going on leave, so what must they hand over first? You start from the person, not from the code, and get a short list instead of a report on every file.

**Why a list and not only a warning per file:** a manager with many projects cannot open each one. The "All projects" view first shows only what depends on one person. When you pick who is away, it shows everything that nobody else can fix.

**Who it is for:** a team lead planning leave or a handover, and a developer who opens a folder and wants to know who to ask.

## What it does

- **Pick who is away.** Choose one person or several. The headline tells you what nobody else can fix, and those cards stand out.
- **See the risk every day.** High means only one person knows a system. Medium means there is no guide. Low means it is safe.
- **See all projects at once.** One list shows only what nobody else can fix, with the people who hold the most risk first. "Copy handover list" gives you the list as text, ready to send.
- **Light or dark.** The page follows your device. The button at the top switches it and remembers your choice.
- **Plan leave.** People add their own leave. The bell shows the manager an alert only when that leave leaves a gap, such as "Priya, 28–30 Dec: nobody can fix Login or Payments." Overlapping leave counts together. The alert appears without reloading, and as a browser notification if you allow it.
- **Import from GitHub.** Enter any public project, such as `saurabhburnwal/Time2Travel`. WhoKnows reads its recent commits and shows which folders depend on one person, with each person's share of those commits. Each project gets its own tab.
- **Get the warning in VS Code.** A small extension shows "Only Priya knows this folder" while you work, using the Git history on your computer. Click it to save the folder to WhoKnows, or to open the page.

![The VS Code status bar says: Only Saurabh knows this folder](docs/vscode.png)

## Run it

You need Node.js 22 (22.12 or newer) or Node.js 24, and Docker for MongoDB.

```bash
git clone https://github.com/saurabhburnwal/whoknows.git
cd whoknows
docker compose up -d

cd server
cp .env.example .env
npm install
npm run seed     # adds 6 example systems and 2 example leaves
npm run dev
```

In a second terminal:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173.

| Setting in `server/.env` | What it is for |
|---|---|
| `MONGODB_URI` | The database. Change it if you don't use Docker. |
| `MONGODB_URI_TEST` | A separate database for the tests |
| `GITHUB_TOKEN` | Optional. Raises GitHub's limit for imports from 60 to 5,000 requests an hour. |
| `PORT`, `CLIENT_ORIGIN` | Where the API runs, and which page may call it |

**One server for everything,** as on the live site: run `npm run build` in `client`, then `NODE_ENV=production npm start` in `server`, and open http://localhost:5000.

**VS Code extension:** open this folder in VS Code, press `F5`, and open any file in the new window. See [its README](vscode-extension/README.md).

## How it is built

MongoDB, Express 5, React 19 and Node.js, with Mongoose, Vite and plain CSS. The extension uses only the VS Code API and Git.

```
React page ────────┐
                   ├─> Express API ─> controller ─> Mongoose model ─> MongoDB
VS Code extension ─┘                      └──────> GitHub service ─> GitHub API
```

| Folder | What is in it |
|---|---|
| `server/src/models` | What a system must look like |
| `server/src/controllers` | What each request does |
| `server/src/services` | Reading commits from GitHub |
| `server/src/utils/risk.js` | The risk rule |
| `server/src/middleware` | One place for all error replies |
| `client/src/hooks/useSystems.js` | Loads the list and keeps it fresh |
| `client/src/utils/impact.js` | Who is still covered when people are away |
| `client/src/utils/leave.js` | Which planned leave leaves a gap, and when |
| `client/src/utils/people.js` | Who holds the most risk, and searching for a person |
| `client/src/components` | The parts of the page |
| `client/e2e` | One test of the whole app in a real browser |
| `vscode-extension` | The warning inside VS Code |

### Decisions

- **Risk is worked out, not stored,** so it is never out of date.
- **Names ignore capital letters.** "Payments" and "payments" cannot both exist in one project, and the database enforces it.
- **The "away" answer is worked out in the browser.** The page already has the list, so the answer is instant.
- **Someone counts as knowing a folder with 10% of its recent commits, or at least 5.** One small fix in a busy folder does not make you an expert, so there is a minimum. In a folder with ten commits or fewer, one commit is enough. We added "or 5" after Express's `lib` folder looked like one person's work: one person had 16 of the 100 commits and two others had 9 and 5. If nobody reaches the limit, everyone who shares the top count is listed, because picking one of them would be a guess. The rule can still be wrong. Someone who reviewed every change but committed nothing does not appear.
- **Leave that causes no problem makes no alert.** An alert for every holiday would soon be ignored.
- **Leave dates are stored as plain text,** such as `2026-12-28`, so a time zone can never move them to another day.
- **An import shows a preview first.** Commits are only a hint, so a person checks them before anything is saved.
- **The GitHub token stays on the server.** The browser never sees it. When GitHub redirects a renamed project, the server checks that the next address is still `api.github.com` before it sends the token.
- **The extension has its own copy of the 10% rule.** It is a separate program that people install on their own, so it does not share code with the server. Both copies are tested against the same [list of cases](vscode-extension/test/knowledge-cases.json), so they cannot drift apart.

## API

| Request | What it does |
|---|---|
| `GET /api/health` | Check the server and the database |
| `GET /api/systems` | List all systems with their risk |
| `POST /api/systems` | Add one |
| `PUT` or `PATCH /api/systems/:id` | Change one |
| `DELETE /api/systems/:id` | Delete one |
| `GET /api/leaves` | List planned leave |
| `POST /api/leaves` | Add leave with `person`, `from` and `to` |
| `DELETE /api/leaves/:id` | Delete leave |
| `DELETE /api/projects/:name` | Delete a project and its systems |
| `POST /api/import/preview` | Read a public GitHub project without saving anything |

Errors look like `{ "error": { "message": "Name is required" } }`, with status 400, 404, 409, 422, 429 or 502.

## Tests

```bash
npm --prefix server test
npm --prefix client test
npm --prefix vscode-extension test
npm --prefix client run test:e2e   # the whole app in Chrome, needs MongoDB and the server's packages
```

There are 188 tests: 121 for the API, 49 for the page and 18 for the extension, plus one browser test of the whole app. They run on [every push to `main`](https://github.com/saurabhburnwal/whoknows/actions), with a real MongoDB. The browser test adds, edits and deletes systems, picks who is away, copies a handover list, plans overlapping leave, checks that leave added by someone else sends an alert, imports a project, and checks that a failed save shows an error and keeps what you typed.

## How I used Code0

I built the API, the page, the GitHub import, the VS Code extension, the project tabs and the bug fixes in Code0 (CodeZero for VS Code) with Codex as the AI provider. I approved the plan for the biggest change and tried each result in the running app. Code0's sandbox could not reach my database or the internet, so everything was tested again outside it. That is where most of the problems showed up.

| Task | How Code0 helped | What was checked outside Code0 | Result |
|---|---|---|---|
| **1. Data and API** | Wrote the model, routes, risk rule and first tests. Its Security Reviewer checked the input rules. | 17 real requests against MongoDB | Found that "Payments" and "payments" could both be saved. Code0 fixed it with a case-insensitive index. |
| **2. GitHub import** | Wrote the GitHub service, the preview and tests with fake GitHub replies | Imports of real projects, compared with GitHub's own data | People matched. Real data also showed a headline that filled the screen and an import that used 18 requests. Now it uses at most 10, plus one if the project was renamed. |
| **3. VS Code extension** | Wrote the extension without any library | Ran it in a real VS Code window on three folders | Names matched `git log`. A folder without Git shows nothing, as planned. |
| **4. Projects and several people away** | Wrote a plan with five tasks | All tests again with a real database, then three projects in the running app. Before I approved the plan, two parts were cut because the app did not need them: a data migration and a hidden import marker. | Less code to maintain. Email alerts now goes dark only when both Priya and Arjun are away. |
| **5. Bug hunt** | Found 10 bugs and wrote a failing test before each fix. For example, a slow delete could hide its own error. | All tests with a real database, then imports of famous projects | All 10 fixes held. The imports showed two more problems: `facebook/react` failed because the project had moved, and Express's `lib` folder wrongly looked like one person's work. Code0 fixed both. |

![The plan and its five tasks in Code0](docs/code0-plan.png)

**One of the prompts,** after I had used the app myself (shortened, [all prompts are here](docs/code0-prompts.md)):

> I used the app myself and found three problems. MORE THAN ONE PERSON CAN BE AWAY. Let the user pick several people. A system is uncovered when everyone who knows it is away. Update impact.js and headline.js and their tests, including a system that becomes uncovered only when two people are away together.

**What Code0 was good at:** planning in small tasks, writing a failing test first, and a second agent that checked input rules.

**Where Code0 was wrong.** For the import it wrote `redirect: 'error'`. That is safe, because the GitHub token can never follow a link to another site, and all its tests passed, because they used fake GitHub replies. Then a real import of `facebook/react` failed: the project has a new address, and GitHub answers with a redirect. Turning redirects on would have been the easy fix, but then the token could leave GitHub. So the prompt asked for a middle way: follow a redirect only when the next address is still `api.github.com`. A test now covers both cases.

### What I found by using it myself

- **On a real team project:** three of us have commits in [Time2Travel](https://github.com/saurabhburnwal/Time2Travel). WhoKnows showed that every folder is covered if I am away. If one teammate and I are both away, nobody left knows the backend well.
- **In the app itself:** only one person could be away at a time, imported projects were mixed with the team's own systems, and `docs` and `tests` had the same icon. I had all three fixed.
- **A question I asked about the rule:** what if two commits change more code than ten? I checked it on Time2Travel, and it is a real weakness. The numbers are under known limitations.
- **For a manager:** a warning on every file is too much information when there are many projects. That is why the "All projects" view exists.

### Other AI tools

I also used Claude Code. It built the "All projects" view and the handover list, tightened the spacing of the page from a Google Stitch draft, and it helped me write the prompts, run the checks outside Code0, set up the live site and the tests on GitHub, and write this README. Planned leave, the people search, the dark theme, the commit shares, the full project names and the browser test were written with Claude Code, Codex and Antigravity. A separate AI session then reviewed the leave and commit share code. It found real faults, such as leave of over a year that showed no year, and a share of 57.5% shown as 57%. Both were fixed with a test.

## Known limitations

- There is no login, so it is for one trusted team. Anyone can change the data on the live demo, and anyone can add leave for anyone.
- The team and its leave are sample data. No real leave app is connected.
- Alerts reach the manager only while WhoKnows is open in a tab. It checks every 15 seconds. In a background tab it checks only if notifications are on, and browsers may slow that down to about once a minute.
- Commits are only a hint about who knows the code, so check an import before you rely on it and edit the names if needed.
- Every commit counts the same, whatever its size. In Time2Travel's `travelRoadmap` folder, one person made 37% of the commits but 69% of the line changes. GitHub needs one extra request per commit to give sizes, up to 800 instead of 10 for one import. Lines can mislead too, for example when a tool reformats files. The next step would be to combine both in the VS Code extension, which reads Git locally.
- An import reads up to 8 top-level folders and the latest 100 commits in each.
- Someone who uses two different names in Git can still count as two people. An import joins them only when a commit without a GitHub account has the same Git name as exactly one account in that folder. The import shows GitHub usernames and the extension shows the names in Git, so the same person can be `kdeldycke` in one and `Kevin Deldycke` in the other. For now, edit the names by hand. A list of aliases would fix it.
- Without a token, GitHub allows 60 requests an hour, which is about 6 imports. Add `GITHUB_TOKEN` to `server/.env` for more.

## What I would build next

- **A link to a real leave app.** It could send leave to the same `POST /api/leaves` that the form uses.
- **Login,** so people can change only their own leave and the alert goes to the right manager.
- **Alerts when the page is closed,** by email or a phone notification.

## Where to look

| To check | Open |
|---|---|
| Main logic | [`impact.js`](client/src/utils/impact.js), [`leave.js`](client/src/utils/leave.js), [`risk.js`](server/src/utils/risk.js), [`github.js`](server/src/services/github.js) |
| Input checks and errors | [`System.js`](server/src/models/System.js), [`errorHandler.js`](server/src/middleware/errorHandler.js) |
| Tests | [`server/tests`](server/tests), [`client/tests`](client/tests), [`vscode-extension/test`](vscode-extension/test) |
| Work in small steps | [Commit history](https://github.com/saurabhburnwal/whoknows/commits/main) |
