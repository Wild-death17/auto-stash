# Changelog

## 1.0.0

- Initial release
- Status bar button for branch switching with auto stash
- Automatically stashes uncommitted changes (including untracked files) before switching branches
- Automatically restores stashed changes when switching back
- Prevents duplicate stashes — one auto-stash per branch at all times
- Manual stashes are never touched — uses `autostash::` prefix for isolation
- Race condition protection — button locks while a switch is in progress
- Detached HEAD state detection
- Works on Windows, Mac, and Linux
