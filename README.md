# Climb Journal

Minimal English training journal for iPhone, Android and desktop. No account or server is required. Log an exercise with a single tap, or enter a set count, reps, optional seconds per hold and weight. Individual sets can still vary. Delete exercises from their history view. Entries and exercises live in local browser storage, and the settings menu can export and restore backups. The application code is static; training logs are never uploaded to GitHub.

## GitHub Pages
Put all files in this folder at the root of a repository, then select **Settings → Pages → Deploy from a branch → main / (root)**. Open the given GitHub Pages URL once online. The included service worker allows subsequent offline use. On iPhone, use Safari's Share menu to add the app to the Home Screen. On Android, use Chrome's menu.

## Development
Serve this directory over local HTTP (e.g. `python3 -m http.server 8000`). For every new release, change the cache name in sw.js if assets changed, and test updating and reopening an already-installed app.
