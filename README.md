# Paper & Pine — online bookstore front end

A warm, editorial-style bookstore website built with plain HTML, CSS, and
beginner-friendly JavaScript. No frameworks, no build step, no images to
download — every book cover is drawn with CSS.

## Pages

| File | What it is |
| --- | --- |
| `index.html` | Home page: hero, categories, bestsellers, promo, new arrivals, about, newsletter, footer |
| `shop.html` | Full catalogue with live search, category filters, and sorting |
| `cart.html` | Shopping cart with quantity controls, free-shipping meter, and totals |

## How to open it

**Easiest:** double-click `index.html`.

**Best (cart saves between pages):** run the tiny local server included in the
folder, then visit the address in your browser:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\serve.ps1
```

Then open <http://localhost:8123/>.

> Some browsers limit `localStorage` on `file://` pages. If the cart resets
> when you change pages, use the local server above.

## What the JavaScript does (all beginner friendly, heavily commented)

1. **Add to cart** — every "Add" button has a `data-add-to-cart` attribute.
   One click listener catches them all and saves quantities in `localStorage`.
2. **Cart page** — builds the rows, handles plus/minus/remove, calculates the
   subtotal, free shipping, total, and updates the progress bar.
3. **Shop page** — filters by category, searches title/author as you type,
   sorts by price or title, and reads `?category=` and `?q=` from the URL.
4. **Mobile menu** — opens and closes the navigation on small screens.
5. **Newsletter** — checks the email field and shows a success message.

## Where to customise

- **Colours and fonts:** the `:root` variables at the top of `style.css`.
- **Book list used by the cart:** the `BOOKS` array at the top of `script.js`.
- **Cards on the page:** edit the HTML cards in `index.html` / `shop.html`.
  Each shop card also needs `data-category`, `data-title`, `data-author`,
  `data-price`, and `data-order` for the filters and sort to work.
- **Cover art:** each cover has a colourway class such as `cover--midnight`.
  Add a new class in `style.css` with a `--cover-bg`, `--cover-ink`, and
  `--cover-accent`.
- **Free-shipping threshold:** change `FREE_SHIPPING_AT` and `SHIPPING_FEE`
  in `script.js`.

## Files

```
index.html      Home page
shop.html       Catalogue
cart.html       Cart page
style.css       All shared styles (design tokens, covers, responsive rules)
script.js       Cart, shop filters, menu, newsletter
serve.ps1       Optional local preview server (port 8123)
README.md
```

The Google Fonts link loads Fraunces and Inter; if you are offline the site
falls back to Georgia and the system font, and everything still works.
