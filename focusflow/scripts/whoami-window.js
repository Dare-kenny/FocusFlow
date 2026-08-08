// Dev convenience only — not part of the shipped app. Prints the owner name
// of whichever window is focused after a short delay, so you can alt-tab to
// the app you want to monitor and get the exact string MONITORED_APPS needs.
// Run: npm run whoami
import('get-windows').then(async ({ activeWindow }) => {
  console.log('Switch to the app you want to monitor — checking in 3 seconds...')
  await new Promise((resolve) => setTimeout(resolve, 3000))
  const win = await activeWindow()
  if (!win) {
    console.log('No active window detected.')
    return
  }
  console.log(`owner.name: "${win.owner.name}"`)
  console.log(`title:      "${win.title}"`)
  console.log(`\nAdd "${win.owner.name}" to MONITORED_APPS in .env to monitor this app.`)
})
