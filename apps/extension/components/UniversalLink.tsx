// UniversalLink.tsx
import type * as React from 'react'

type NextLinkComponent = (props: {
  href: string
  className?: string
  children: React.ReactNode
  onClick?: React.MouseEventHandler
}) => React.JSX.Element

type Props = {
  href: string
  children: React.ReactNode
  className?: string
  target?: '_self' | '_blank'
  rel?: string
  NextLink?: NextLinkComponent // Inject next/link's Link when used in Next.js
  isInternalHref?: (href: string) => boolean // Override if needed
  onClick?: React.MouseEventHandler<HTMLAnchorElement>
}

function isModifiedClick(e: React.MouseEvent) {
  return e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0
}

function defaultIsInternal(href: string) {
  try {
    const base = typeof window !== 'undefined' ? window.location.href : 'http://localhost'
    const u = new URL(href, base)
    const cur = typeof window !== 'undefined' ? window.location : ({} as Location)
    if (!u.protocol || u.protocol === 'about:') return true // Relative URLs
    return cur.origin ? u.origin === cur.origin : !/^https?:\/\//i.test(href)
  } catch {
    return !/^https?:\/\//i.test(href)
  }
}

function isHttpExternal(href: string) {
  return /^https?:\/\//i.test(href)
}

function isExtensionEnv() {
  const g: any = globalThis as any
  const proto = typeof location !== 'undefined' ? location.protocol : ''
  const hasTabs =
    (g.browser?.tabs && typeof g.browser.tabs.create === 'function') ||
    (g.chrome?.tabs && typeof g.chrome.tabs.create === 'function')
  const hasRuntimeId = !!(g.chrome?.runtime?.id)
  return hasTabs && (proto === 'chrome-extension:' || proto === 'moz-extension:' || hasRuntimeId)
}

async function openTab(url: string) {
  const g: any = globalThis as any
  if (g.browser?.tabs?.create) {
    await g.browser.tabs.create({ url })
    return
  }
  if (g.chrome?.tabs?.create) {
    await new Promise<void>((resolve) => g.chrome.tabs.create({ url }, () => resolve()))
    return
  }
  // Fallback (should not happen in extension pages)
  window.open(url, '_blank', 'noopener,noreferrer')
}

export const UniversalLink: React.FC<Props> = ({
  href,
  children,
  className,
  target,
  rel,
  NextLink,
  isInternalHref = defaultIsInternal,
  onClick
}) => {
  // Optional react-router support if present
  let RouterLink: any = null
  let useInRouterContext: (() => boolean) | null = null
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const rr = require('react-router-dom')
    RouterLink = rr.Link
    useInRouterContext = rr.useInRouterContext
  } catch {
    /* not bundled with react-router */
  }

  const routerReady = !!(RouterLink && useInRouterContext && useInRouterContext())
  const inExtension = isExtensionEnv()
  const internal = isInternalHref(href)

  const handleClick: React.MouseEventHandler<HTMLAnchorElement> = async (e) => {
    onClick?.(e)
    if (e.defaultPrevented) return
    if (isModifiedClick(e)) return

    // Extension behavior:
    // - internal → let react-router handle SPA navigation
    // - external http(s) → open new browser tab
    if (inExtension) {
      if (internal) {
        // If we render <RouterLink>, it will handle navigation.
        // If we render <a>, allow default to proceed (or you could use navigate()).
        return
      }
      if (isHttpExternal(href)) {
        e.preventDefault()
        await openTab(href)
        return
      }
      // For non-http external schemes (e.g., mailto), let default behavior happen.
      return
    }

    // Non-extension (web) behavior:
    // Let react-router/Next handle internal;
    // external/new tab is default <a>.
    return
  }

  const computedRel = target === '_blank' ? (rel ?? 'noopener noreferrer') : rel

  // Next.js internal navigation when provided
  if (NextLink && internal && target !== '_blank') {
    return (
      <NextLink href={href} className={className} onClick={handleClick}>
        {children}
      </NextLink>
    )
  }

  // React Router internal navigation when available
  if (routerReady && internal && target !== '_blank') {
    return (
      <RouterLink to={href} className={className} onClick={handleClick}>
        {children}
      </RouterLink>
    )
  }

  // Fallback: normal <a>. In extension, external http(s) clicks are intercepted in handleClick to tabs.create.
  return (
    <a href={href} className={className} target={target} rel={computedRel} onClick={handleClick}>
      {children}
    </a>
  )
}

export default UniversalLink
