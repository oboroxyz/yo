/**
 * yo! Bookmarklet Source Code
 * This is the actual bookmarklet code that runs in the browser
 */

// Configuration - will be replaced during build
declare const YO_BASE_URL: string;

(() => {
  // Get current page information
  const pageUrl = window.location.href;
  const pageTitle = document.title;

  // Get selected text if any (for comment)
  const selection = window.getSelection();
  const selectedText = selection ? selection.toString() : '';

  // Limit comment to 256 characters
  const comment = selectedText ? selectedText.substring(0, 256) : '';

  // Get meta description
  const metaDescription = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  const description = metaDescription ? metaDescription.content : '';

  // Get Open Graph image
  const ogImage = document.querySelector<HTMLMetaElement>('meta[property="og:image"]');
  const imageUrl = ogImage ? ogImage.content : '';

  // Build URL parameters
  const params = new URLSearchParams({
    url: pageUrl,
    title: pageTitle,
    source: 'bookmarklet'
  });

  // Add optional parameters
  if (comment) params.append('comment', comment);
  if (description) params.append('description', description);
  if (imageUrl) params.append('image', imageUrl);

  // Construct the full bookmark URL
  const bookmarkUrl = `${typeof YO_BASE_URL !== 'undefined' ? YO_BASE_URL : 'https://yo.box'}/bookmark/add?${params.toString()}`;

  // Calculate popup window dimensions
  const popupWidth = Math.min(500, window.screen.width - 20);
  const popupHeight = Math.min(700, window.screen.height - 100);
  const popupLeft = Math.round((window.screen.width - popupWidth) / 2);
  const popupTop = Math.round((window.screen.height - popupHeight) / 2);

  // Window features
  const windowFeatures = [
    `width=${popupWidth}`,
    `height=${popupHeight}`,
    `left=${popupLeft}`,
    `top=${popupTop}`,
    'toolbar=no',
    'menubar=no',
    'location=no',
    'status=no',
    'scrollbars=yes',
    'resizable=yes'
  ].join(',');

  // Open the bookmark page in a popup window
  window.open(bookmarkUrl, 'yo_bookmark', windowFeatures);
})();