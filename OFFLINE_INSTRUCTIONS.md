# Using FINANCIAL INTELLIGENCE 360° offline

1. Download or copy the whole folder (keep `index.html` and `libs/` together).
2. Double-click `index.html`. It opens from your disk — no web server, no internet.
3. Your data is saved in the browser (IndexedDB/LocalStorage) for that browser profile on that device. Use *Settings → Backup and data → Export backup* to move data to another browser or device, and to protect against clearing browser data.
4. PDF import needs `libs/pdfjs-embed.js` next to `index.html`; everything else works with `index.html` alone.
5. Private/incognito windows may block storage; the app then warns you and keeps data in memory only until the tab closes.
6. To publish on GitHub Pages, upload the folder contents to a repository and enable Pages; the file loads as `index.html`. Data still stays in each visitor's own browser.
