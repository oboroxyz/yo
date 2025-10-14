/**
 * yo! Bookmarklet for Mobile and Desktop Browsers
 * This script captures page data and opens yo! to save bookmarks
 */

export interface BookmarkData {
  url: string;
  title: string;
  comment?: string;
  description?: string;
  image?: string;
}

/**
 * Generate bookmarklet code by reading from the compiled output
 */
export function generateBookmarkletCode(baseUrl: string = 'https://yo.box'): string {
  // This function returns the pre-built minified bookmarklet code
  // The actual source is in src/bookmarklet.source.js and gets compiled by the build script

  // For development/runtime use, return a simple dynamic version
  // In production, this should be replaced with the actual minified code from dist/
  return `(function(){var N="${baseUrl}",P=encodeURIComponent(window.location.href),Q=encodeURIComponent(document.title),q=window.getSelection(),v=q?q.toString():"",y=v?encodeURIComponent(v.substring(0,256)):"",z=document.querySelector('meta[name="description"]'),C=z?encodeURIComponent(z.content):"",G=document.querySelector('meta[property="og:image"]'),J=G?encodeURIComponent(G.content):"",j=N+"/bookmark/add?url="+P+"&title="+Q+"&source=bookmarklet";if(y)j+="&comment="+y;if(C)j+="&description="+C;if(J)j+="&image="+J;var K=Math.min(500,window.screen.width-20),M=Math.min(700,window.screen.height-100),V=Math.round((window.screen.width-K)/2),X=Math.round((window.screen.height-M)/2),Z="width="+K+",height="+M+",left="+V+",top="+X+",toolbar=no,menubar=no,location=no,status=no,scrollbars=yes,resizable=yes";window.open(j,"yo_bookmark",Z)})();`;
}

/**
 * Main bookmarklet function (unminified for development)
 */
export function bookmarkletFunction(baseUrl: string = 'https://yo.box'): void {
  // Get current page info
  const url = encodeURIComponent(window.location.href);
  const title = encodeURIComponent(document.title);

  // Get selected text if any (for comment)
  const selection = window.getSelection()?.toString() || '';
  const comment = selection ? encodeURIComponent(selection.substring(0, 256)) : '';

  // Get meta description
  const metaDesc = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  const description = metaDesc ? encodeURIComponent(metaDesc.content) : '';

  // Get Open Graph image
  const ogImage = document.querySelector<HTMLMetaElement>('meta[property="og:image"]');
  const image = ogImage ? encodeURIComponent(ogImage.content) : '';

  // Build the bookmark URL with parameters
  const bookmarkUrl = `${baseUrl}/bookmark/add?` +
    `url=${url}` +
    `&title=${title}` +
    `&comment=${comment}` +
    `&description=${description}` +
    `&image=${image}` +
    `&source=bookmarklet`;

  // Open in a popup window (works better on mobile than new tab)
  const width = Math.min(500, window.screen.width - 20);
  const height = Math.min(700, window.screen.height - 100);
  const left = (window.screen.width - width) / 2;
  const top = (window.screen.height - height) / 2;

  window.open(
    bookmarkUrl,
    'yo_bookmark',
    `width=${width},height=${height},left=${left},top=${top},toolbar=no,menubar=no,location=no,status=no,scrollbars=yes,resizable=yes`
  );
}

/**
 * Parse bookmark data from URL parameters
 */
export function parseBookmarkParams(searchParams: URLSearchParams): BookmarkData {
  return {
    url: searchParams.get('url') || '',
    title: searchParams.get('title') || '',
    comment: searchParams.get('comment') || undefined,
    description: searchParams.get('description') || undefined,
    image: searchParams.get('image') || undefined,
  };
}

/**
 * Generate a bookmarklet link that can be dragged to bookmarks bar
 */
export function generateBookmarkletLink(baseUrl?: string): string {
  const code = generateBookmarkletCode(baseUrl);
  return `javascript:${encodeURIComponent(code)}`;
}

/**
 * Load bookmarklet code from the built files (for Node.js/build environments)
 */
export function loadBookmarkletFromDist(minified: boolean = true): string | null {
  try {
    // This would be used in build-time or server environments
    if (typeof require !== 'undefined') {
      const fs = require('fs');
      const path = require('path');
      const filename = minified ? 'bookmarklet.min.js' : 'bookmarklet.dev.js';
      const filepath = path.join(__dirname, '..', 'dist', filename);
      return fs.readFileSync(filepath, 'utf-8');
    }
  } catch (error) {
    console.warn('Failed to load bookmarklet from dist:', error);
  }
  return null;
}

/**
 * Get bookmarklet metadata from the build output
 */
export function getBookmarkletMeta(): any | null {
  try {
    if (typeof require !== 'undefined') {
      const fs = require('fs');
      const path = require('path');
      const filepath = path.join(__dirname, '..', 'dist', 'bookmarklet.meta.json');
      const content = fs.readFileSync(filepath, 'utf-8');
      return JSON.parse(content);
    }
  } catch (error) {
    console.warn('Failed to load bookmarklet metadata:', error);
  }
  return null;
}