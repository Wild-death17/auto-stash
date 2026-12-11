const vscode = require('vscode')
const { execFileSync } = require('child_process')
// ── Config ────────────────────────────────────────────
const STASH_PREFIX = 'autostash::'
// ── Helpers ───────────────────────────────────────────
const getGitRepo = () => {
  const folders = vscode.workspace.workspaceFolders
  if (!folders) return null
  return folders[0].uri.fsPath
}

const git = (args, cwd) => {
  return execFileSync('git', args, { cwd, encoding: 'utf8' }).trim()
}

const getCurrentBranch = (cwd) => {
  try {
    return git(['symbolic-ref', '--short', 'HEAD'], cwd)
  } catch {
    return null
  }
}

const getBranches = (cwd) => {
  return git(['branch', '--format=%(refname:short)'], cwd)
    .split(/\r?\n/)
    .filter(Boolean)
}

const hasChanges = (cwd) => {
  return git(['status', '--porcelain'], cwd).length > 0
}

const matchStashForBranch = (branch, cwd) => {
  const stashes = git(['stash', 'list'], cwd)
  if (!stashes) return false
  const match = stashes
    .split(/\r?\n/)
    .find((s) => s.endsWith(`${STASH_PREFIX}${branch}`))
  if (!match) return false
  return match
}

const clearStashForBranch = (branch, cwd) => {
  const match = matchStashForBranch(branch, cwd)
  if (!match) return false
  const stashId = match.split(':')[0]
  git(['stash', 'drop', stashId], cwd)
}

const stashForBranch = (branch, cwd) => {
  clearStashForBranch(branch, cwd)
  git(
    ['stash', 'push', '--include-untracked', '-m', `${STASH_PREFIX}${branch}`],
    cwd,
  )
}

const popStashForBranch = (branch, cwd) => {
  const match = matchStashForBranch(branch, cwd)
  if (!match) return false
  const stashId = match.split(':')[0]
  git(['stash', 'pop', stashId], cwd)
  return true
}

// ── Main command ──────────────────────────────────────
let isSwitching = false

const switchBranch = async () => {
  if (isSwitching) {
    vscode.window.showWarningMessage(
      'Auto Stash: Already switching branches, please wait...',
    )
    return
  }

  isSwitching = true
  button.text = '$(loading~spin) Switching...'
  button.enabled = false

  const cwd = getGitRepo()
  if (!cwd) {
    isSwitching = false
    button.text = '$(git-branch) Switch Branch'
    button.enabled = true
    return vscode.window.showErrorMessage('Auto Stash: No Git repository found')
  }

  try {
    const current = getCurrentBranch(cwd)
    if (!current) {
      vscode.window.showErrorMessage(
        'Auto Stash does not support detached HEAD state',
      )
      return
    }
    const branches = getBranches(cwd).filter((b) => b !== current)

    if (!branches.length) {
      vscode.window.showInformationMessage(
        'Auto Stash: No other branches found',
      )
      return
    }

    const selected = await vscode.window.showQuickPick(branches, {
      placeHolder: `Currently on "${current}" — select a branch to switch to`,
    })
    if (!selected) return

    if (hasChanges(cwd)) {
      stashForBranch(current, cwd)
      vscode.window.showInformationMessage(
        `📦 Stashed changes from "${current}"`,
      )
    }

    git(['checkout', selected], cwd)

    const restored = popStashForBranch(selected, cwd)
    if (restored)
      vscode.window.showInformationMessage(
        `📦 Restored stash for "${selected}"`,
      )

    vscode.commands.executeCommand('git.refresh')
  } catch (e) {
    console.log('ERROR:', e.message)
    vscode.window.showErrorMessage(`Auto Stash: ${e.message}`)
  } finally {
    isSwitching = false
    button.text = '$(git-branch) Switch Branch'
    button.enabled = true
  }
}

// ── Activate ──────────────────────────────────────────
let button

const activate = (context) => {
  button = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Left,
    100,
  )
  button.text = '$(git-branch) Switch Branch'
  button.tooltip = 'Switch branch with auto stash'
  button.command = 'autoStash.switchBranch'
  button.show()

  context.subscriptions.push(
    button,
    vscode.commands.registerCommand('autoStash.switchBranch', switchBranch),
  )
}

const deactivate = () => {}

module.exports = { activate, deactivate }
