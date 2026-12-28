// A tab can stay open while the site is replaced. Its map files are then gone or different,
// and its maps stop drawing. So a tab the reader comes back to asks which build is on the
// site, and loads again when it is another one. The address keeps the view (state/url.ts).

interface Page {
  build: string
  /** The build now on the site; rejects when it can't be reached. */
  published: () => Promise<string>
  reload: () => void
  /** Remembers the build last reloaded for, so a stale copy in between never causes a loop. */
  memory: Pick<Storage, 'getItem' | 'setItem'>
}

const KEY = 'reloaded-for'

export async function refreshIfReplaced({ build, published, reload, memory }: Page) {
  try {
    const now = await published()
    if (!now || now === build || memory.getItem(KEY) === now) return
    memory.setItem(KEY, now)
    reload()
  } catch {
    // Offline, or storage is blocked: the page stays as it is.
  }
}

export function watchForNewBuild(root: string) {
  const check = () => {
    if (document.visibilityState !== 'visible') return
    void refreshIfReplaced({
      build: __BUILD__,
      published: async () => {
        const response = await fetch(`${root}build.json`, { cache: 'no-store' })
        if (!response.ok) throw new Error(`build.json: ${response.status}`)
        return ((await response.json()) as { build: string }).build
      },
      reload: () => window.location.reload(),
      memory: window.sessionStorage,
    })
  }
  document.addEventListener('visibilitychange', check)
  window.addEventListener('focus', check)
}
