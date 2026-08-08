// Dev convenience only — not part of the shipped app. Prints everything the
// sensor layer sees for whichever window is focused after a short delay, so
// you can alt-tab to the app you want to monitor and check exactly what
// FocusFlow's matching logic (src/main/index.ts) will compare against
// monitoredApps — both the "running-apps checklist" string (owner.name) and
// the "file-picker" string (basename of owner.path).
// Run: npm run whoami
import('get-windows').then(async ({ activeWindow }) => {
  const path = await import('node:path')
  console.log('Switch to the app you want to monitor — checking in 3 seconds...')
  await new Promise((resolve) => setTimeout(resolve, 3000))
  const win = await activeWindow()
  if (!win) {
    console.log('No active window detected.')
    return
  }
  const exeName = path.basename(win.owner.path)
  console.log(`owner.name: "${win.owner.name}"`)
  console.log(`owner.path: "${win.owner.path}"`)
  console.log(`exeName:    "${exeName}"`)
  console.log(`title:      "${win.title}"`)
  console.log(
    `\nChecklist-style match needs monitoredApps to contain: "${win.owner.name}"` +
      `\nFile-picker-style match needs monitoredApps to contain: "${exeName}"`
  )
})
