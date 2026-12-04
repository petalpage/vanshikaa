# Petal Page — GitHub Pages website

## Files
- `index.html` — home page (GitHub Pages entry point)
- `shop.html` — complete product catalogue
- `cart.html` — shopping cart
- `styles.css` — shared responsive styling
- `app.js` — product selection, cart and Instagram order flow
- `products.js` — product descriptions
- `data.js` — original product colour/design variants and embedded product photos

## Publish on GitHub Pages
1. Open your GitHub repository.
2. Upload **all seven website files** (`index.html`, `shop.html`, `cart.html`, `styles.css`, `app.js`, `products.js`, `data.js`) directly into the repository's root, not inside another folder.
3. Commit the upload.
4. In **Settings → Pages**, select **Deploy from a branch**, choose `main` and `/ (root)`, then Save.
5. Open the published site. The home page is `index.html`; Shop and Cart use their own pages.

## Cart behaviour
- Add to cart opens a choice asking for all available colours/designs or only one selected option.
- Cart contents are saved in the browser using localStorage.
- The checkout button prepares an order message and opens the Petal Page Instagram DM.
- The source catalogue did not contain product prices, so the cart does not invent prices.

## Important
Keep `data.js` alongside the HTML files. It contains the original embedded photos and variant data; do not rename it. The site is static and does not require a backend.
