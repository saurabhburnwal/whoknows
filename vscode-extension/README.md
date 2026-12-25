# WhoKnows for VS Code

Open a saved file in a trusted Git project. The status bar warns when only one
person knows its folder. Hover to see the full folder path and commit counts.

WhoKnows reads the latest 100 local commits that touched the containing folder
or its descendants. A file at the repository root covers the whole repository
and uses `.` as the folder path. Bot names are ignored. A person qualifies with
at least 10% of the remaining commits or at least 5 commits. If nobody reaches
that, everyone who shares the top count qualifies.

Click the status item to choose **Save to WhoKnows** or **Open WhoKnows**.
Only Save sends data. It uses `owner/name` from a GitHub HTTPS or SSH `origin`
as `project`, falling back to the repository folder name. It sends the relative
folder path as `name` (up to 60 characters), along with a description of
the commit sample, the qualifying author names and each author's percent of
the commits read, without bots. Open launches the web app.
Local analysis works without a running server.

## Run with F5

1. Open the WhoKnows repository root in VS Code with Git on your PATH.
2. Select **Run WhoKnows** in Run and Debug and press **F5**.
3. In the Extension Development Host, open a tracked file such as `README.md`.

No installation or build step is required. Run `node --test` in
`vscode-extension/` to test the knowledge rule.

## Settings

| Setting | Default | Used for |
| --- | --- | --- |
| `whoknows.apiUrl` | `http://localhost:5000` | Server base URL for saving systems |
| `whoknows.webUrl` | `http://localhost:5173` | Web app opened in the browser |
