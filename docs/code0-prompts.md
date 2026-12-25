# The prompts used in Code0

These are the prompts sent to Code0, in order, with Codex as the provider. Claude Code helped to write them. The README explains what was checked after each one.

## 1. Data and API

```text
In server/, add a Mongoose model called System with: name (required, unique, at most 60 characters), description (optional, at most 200 characters), people (list of names of who knows it, at least one, trimmed, no duplicates even if the capital letters differ) and guideUrl (optional, must be a valid http or https link). Every system returned by the API also has a computed risk: 'high' if only one person knows it, 'medium' if two or more people know it but there is no guideUrl, and 'low' otherwise. Do not store risk in the database. Add REST routes at /api/systems to list, create, update and delete. Return 400 with a clear message for bad input, 409 for a duplicate name and 404 for an unknown id. Use the existing error handler in src/middleware. Keep the model, controller, routes and risk rule in separate files. Add an npm script called seed that fills in 6 example systems for a small team.
```

## 2. Fixes after testing with a real database

```text
Fix three things in server/:
1. System names must be unique even if the capital letters differ, so "Payments" and "payments" cannot both exist. Return the same 409 message for create and update.
2. Replace Mongoose's default messages with plain ones, such as "Name is required", "Name can be at most 60 characters" and "Names of people cannot be blank".
3. Change the sample data to a small software team: Payments (Priya), Login (Priya), Search (Arjun, Meera), Email alerts (Priya, Arjun), Deployments (Arjun, Meera, with a guide) and Backups (Meera, with a guide).
Add tests for the first two.
```

## 3. The page

```text
In client/, build a single page with React and modern plain CSS (variables, grid, no CSS library). Use src/api/client.js for requests, keep components in src/components, and put the "who is covered" calculation in a small pure function in src/utils/impact.js.

THE HEADLINE IS THE MAIN CONTROL. With nobody selected, it says very large: "If someone is away tomorrow, what breaks?" Under it, show one round button per person with their initials and name, and the hint "Pick a person". When Priya is picked, the headline changes to: "If Priya is away tomorrow, nobody can fix Login or Payments." If everything is covered, it says: "If Arjun is away tomorrow, everything is covered." Picking the same person again, or pressing Escape, clears it.

CARDS: one per system, sorted by risk with high first. Show the name, description, people as small name tags, the guide link or "No guide yet", and a label with words as well as colour: "Only Priya knows this", "No guide" or "Safe". When someone is picked, cards nobody else can handle turn dark, like a light switched off, and say "Nobody can fix this". Cards that others cover stay light and say "Arjun can cover". Unrelated cards fade slightly. Animate this for about 250ms, and turn motion off for people who prefer reduced motion.

Between the headline and cards, show one quiet line with the counts, such as "3 high risk, 2 medium, 1 safe".

ADD AND EDIT: an "Add system" button opens a dialog with name, description, people (press Enter to add a tag) and guide link. Show the API's error in the dialog and keep what the user typed. Deleting asks for confirmation on the card, not with a browser pop-up.

STYLE: white cards on a cool light grey background (#F4F6F8), dark ink (#17212B), one blue accent (#1F5EFF), red #D92D20, amber #B54708, green #067647. Use Google Fonts in index.html: Bricolage Grotesque for the headline and Figtree for everything else. Generous space, thin borders, no gradients, no heavy shadows, no emoji.

Show loading, empty and error states, with "Try again" on errors. It must work with the keyboard and at 360px width.
```

## 4. Import from GitHub

```text
Add "Import from GitHub", so WhoKnows can find risky knowledge in a real project.

SERVER: add POST /api/import/preview with a body like { "repo": "owner/name" }. Accept only a valid owner/name (also accept a full https://github.com/owner/name link). Use built-in fetch and the public GitHub REST API at https://api.github.com. List the top-level folders of the default branch, skip folders that start with a dot, and use at most 8. For each folder, read its latest 100 commits with the commits endpoint's path parameter. Count commits per author, using the GitHub login or, if there is none, the commit author's name. Ignore bots. A person "knows" a folder if they made at least 10% of those commits; if nobody reaches 10%, use the top author. Return a list in the same shape as a system: name "repo/folder" (at most 60 characters), description such as "Based on the last 100 commits", people, guideUrl set to the folder's README on GitHub if it has one, and the same computed risk from the existing risk rule. Do not save anything here.

Read an optional GITHUB_TOKEN from the environment and add it to .env.example. Never log it or return it. Errors: 400 for a badly written name, 404 if the project does not exist or is private, 422 if it has no folders, 429 with a clear message when GitHub's limit is reached, and 502 for any other GitHub failure. Use a 10 second timeout per request. Keep the GitHub code in src/services/github.js, separate from the controller and route.

CLIENT: add a secondary "Import from GitHub" button next to "Add system". On a phone, both buttons must still fit. It opens a dialog with one field (placeholder "owner/name") and a "Check" button. Show progress while it loads. Then show one sentence, such as "4 of 6 folders depend on one person", and the list of folders with people and risk label. A "Save these" button creates them with the existing POST /api/systems and skips names that already exist, then says how many were added and skipped. Match the current style and reuse existing components.

Write server tests with fetch mocked: success, bots ignored, bad name, not found, rate limit and timeout. You have no internet in your sandbox, so do not call GitHub; I will test it with a real project.
```

## 5. Fixes after importing real projects

```text
I tested the app with real GitHub projects and found these problems. Fix them.

1. HEADLINE TOO LONG. After importing a project where one person knows 6 folders, the headline lists all 6 and fills the screen. Show at most 2 names. With more, say: "nobody can fix Login, Payments or 4 more." Keep the full list available to screen readers. Keep the sentence logic in a small tested function in client/src/utils.

2. AFFECTED CARDS ARE HIDDEN. When a person is picked, show the cards nobody else can fix first, then the cards others can cover, then the rest. Keep the risk order inside each group. With nobody picked, keep today's order.

3. TOO MANY GITHUB REQUESTS. One import of 8 folders uses 18 requests, and GitHub allows only 60 an hour without a token. Replace the root contents request and the separate README request per folder with one request to the git trees endpoint with recursive=1. That makes at most 10 requests. Only count a README that sits directly inside the folder, ignoring capital letters. If GitHub marks the tree as truncated, still work with what was returned.

4. A TEST IS SKIPPED BY DEFAULT. The database test reads TEST_MONGODB_URI, but .env.example calls it MONGODB_URI_TEST. Use MONGODB_URI_TEST everywhere, and make "npm test" load .env if it exists. Skip the database tests with a clear message when it is not set.

5. Add an "npm test" script to client/package.json that runs the existing client tests.

Update the tests for 1 to 4, including one that counts the GitHub requests for 8 folders.
```

## 6. VS Code extension

```text
Add a small VS Code extension in a new top-level folder called vscode-extension. It warns developers, while they are working, when only one person knows the code they have open. Use plain JavaScript (CommonJS), no dependencies and no build step.

WHAT IT DOES
- When a file is open, find its folder inside the Git repository and read that folder's latest 100 commits from the local Git history (git log, author names only).
- Use the same rule as the web app's GitHub import: ignore bots, a person knows the folder if they made at least 10% of those commits, and if nobody reaches 10% use the top author.
- Show one status bar item. If one person knows it: a warning icon and "Only Priya knows this folder", with the warning background colour. If more: "Priya, Arjun know this folder" (at most 2 names, then "+3"). The tooltip shows each person's commit count and the folder name.
- Clicking it opens a small menu: "Save to WhoKnows" and "Open WhoKnows". Save sends { project: repository name, name: folder path (both at most 60 characters), description, people } to POST /api/systems of the existing server, then shows a success message. If the API returns 409, say it is already saved. If the server cannot be reached, say so plainly.
- Hide the item for files outside Git, files not saved yet, and folders with no commits. A file directly in the repository root counts as the root folder.

RULES
- Settings: whoknows.apiUrl (default http://localhost:5000) and whoknows.webUrl (default http://localhost:5173).
- Run Git with execFile and an argument list, never through a shell. Use a 5 second timeout. Do nothing in untrusted workspaces.
- Never send anything unless the user picks "Save to WhoKnows".
- Update when the active file changes, without blocking the editor, and ignore results that arrive late for a file that is no longer active.
- Keep the knowledge rule in its own file with node --test tests, and keep the Git call and the VS Code code separate.
- Add a short README in that folder: what it does, how to run it with F5, and the two settings. Add a launch configuration so F5 works from the repository root.

Do not change server/ or client/.
```

## 7. Several people away, project tabs and icons

```text
I used the app myself and found three problems. Fix them in server/ and client/ only. Another session is working in vscode-extension/ and .vscode/ right now, so do not read, edit or format anything there.

1. MORE THAN ONE PERSON CAN BE AWAY. Let the user pick several people. Each click on a person turns "away" on or off, Escape clears everyone, and the hint says "Pick who is away". A system is uncovered when everyone who knows it is away. Headline examples: "If Priya is away tomorrow, nobody can fix Login or Payments." and "If Priya and Arjun are away tomorrow, nobody can fix Email alerts, Login or 1 more." With 3 or more people away, say "If Priya, Arjun and 1 more are away tomorrow, ...". Struck-out name tags and "X can cover" must follow the same rule. Update impact.js and headline.js and their tests, including a system that becomes uncovered only when two people are away together.

2. PROJECTS ARE MIXED TOGETHER. Add a field called project to System (optional text, trimmed, at most 60 characters, default "My team"). A name must be unique only within its project, ignoring capital letters in both, and the database must enforce it. The GitHub import uses the repository name as project and the plain folder name as name, so "click/docs" becomes project "click" and name "docs".
On the page, show one project at a time. Put a row of tabs directly under the header, one per project, "My team" first, then alphabetical, each with its number of high-risk systems. The headline, people, counts and cards show only the open project. Switching clears who is away. After an import, open that project. The add form has a Project field filled with the open project, with existing projects as suggestions. Add a "Remove project" action for imported projects with a confirmation on the page, using DELETE /api/projects/:name. On a phone the tabs scroll sideways. Show the tabs only when there is more than one project.
Update the seed data to use "My team".

3. ICONS DO NOT MATCH. Folders from GitHub all get the same icon. Choose the icon from words in the name, with a clearly different icon for each: docs or guide (open book), test (flask), src, lib, app or packages (code brackets), examples or fixtures (puzzle piece), frontend, client or ui (window), backend, server or api (server), scripts or tools (terminal), data, database or dataset (database). Keep today's icons for Payments, Login, Search, Email, Deployments and Backups. Anything else gets a plain folder icon. Put the matching in a small tested function, not in the component.

Keep the current look. Do not add a library. Update all affected tests.
```

## 8. Reply to the plan, before approving it

```text
Good plan. Make it simpler in two places, then go ahead:

1. No migration. This app has no real users yet, so there is no old data to protect. Remove systemIndexes.js, the backfill, the index check and the old-index removal. Just define the new unique index on project and name in the System model, like the current one. I will reset my local sample data myself.

2. No import marker. Do not store whether a system came from GitHub. "Remove project" works for every project except "My team", after the confirmation that shows the project name and number of systems. Return 400 for "My team" and 404 for an unknown project.

Keep everything else as planned.
```

## 9. Bug hunt

```text
I tested the new version with real projects. It works. Please do three small things, then hunt for bugs.

1. Headline wording in client/src/utils/headline.js: when there are exactly three names, show all three instead of "or 1 more". Examples: "nobody can fix Email alerts, Login or Payments." and "If Priya, Arjun and Meera are away tomorrow, ...". From four names on, keep two names and "2 more". This applies to both people and systems. In the headline CSS, use text-wrap: balance so one word is not left alone on the last line.
2. In vscode-extension/extension.js, send the repository name as "project" and the folder path as "name", because the API now stores them separately. Keep each within 60 characters. Keep the message "Saved whoknows/server/src to WhoKnows."
3. In vscode-extension/README.md, update the sentence about what Save sends.

Then review server/, client/ and vscode-extension/ for real bugs only: wrong results, crashes, lost input, or errors that are shown badly. For each bug, first write a failing test, then make the smallest fix. Do not add features, change the design or add a library. If you find nothing real, say so.

At the end, list each bug in one line: what was wrong, how you proved it, and the fix.

The two health tests and the MongoDB test fail only because of your sandbox (listen/connect EPERM). I run them outside. Do not commit or push.
```

## 10. Two fixes after importing famous projects

```text
I imported famous projects and found two real bugs. Fix them with the smallest change, and write a failing test first for each.

1. Renamed repositories fail. "facebook/react" now lives at "react/react", so GitHub answers 301. In server/src/services/github.js, github() uses redirect: 'error', so the import returns 502. Follow the redirect, but only when the final address is still on https://api.github.com. Use the full_name from GitHub's first reply for all later requests, guide links and the project name.
   Also, when GitHub fails or times out, show "GitHub did not answer. Please try again." with status 502, instead of "Something went wrong on the server". Never show other internal errors.

2. The "who knows this folder" rule is unfair to folders with many contributors. In expressjs/express, folder "lib", the latest 100 commits are: dougwilson 16, wesleytodd 9, jonchurch 5, and many others with 4 or fewer. The app says only dougwilson knows it. New rule: a person knows a folder if they made at least 10% of the commits, or at least 5 of them. The top author always counts. Apply the same rule in server/src/services/github.js and vscode-extension/knowledge.js.
   Tests: 16, 9, 5 and 4 out of 100 gives the first three people. 28, 6 and 2 out of 36 gives the first two. 68 and 4 out of 100 gives one.

Update the sentence about the rule in vscode-extension/README.md. Do not change anything else, and do not add features or libraries. This is the last change before the app is frozen. Do not commit or push.
```
