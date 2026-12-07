# Book Fair

An independent bookshop website built with plain HTML, CSS, and vanilla JavaScript. Every page shares the same header, footer, and stylesheet, `CSS/site.css`.

The design uses a calm, light palette: burgundy and deep ink on warm off-white, with soft accents and simple borders.

## Pages

| Page | What it does |
| --- | --- |
| `index.html` | Home page with the hero, seven genre cards (with video previews), featured books, a reader quote, summary previews, and a newsletter form. |
| `books.html` | The full catalog: 105 books across seven genres, with search, genre filter, sorting, and browse links. |
| `summaries.html` | Searchable summaries of 19 selected titles. |
| `cart.html` | Shopping cart and borrowed shelf, with quantities, totals, shipping progress, and a 14-day loan view. |
| `orders.html` | Order history with order numbers, items, totals, status, reorder buttons, and a confirmation banner after checkout. |
| `management.html` | Books and sales dashboard: revenue and stock stats, recent sales, order fulfillment, and editable prices and stock. |
| `dashboard.html` | Admin overview merged from `test.zip`: stock alert, headline figures, and recent orders. |
| `orders-users.html` | Orders, customer accounts, and book ratings merged from `test.zip` into the shared layout. |

## How to open it

Double-click `index.html`, or serve the folder with any local web server.

The site uses plain HTML, CSS, and vanilla JavaScript. There is no build step, no framework, and no external font or library.

## How it works

- `book-data.js` holds the book and summary data.
- `site.js` handles navigation, filtering, sorting, the cart, borrowing, orders, inventory, toasts, and the mobile menu.
- `CSS/site.css` styles every page with the light burgundy and deep ink theme, including the merged admin pages.
- The cart and borrowed shelf are saved in `localStorage` under `bookFairCart` and `bookFairBorrowed`.
- Orders are saved under `bookFairOrders`. Each checkout creates a real order, clears the cart, lowers stock, and opens `orders.html` with the new order number.
- Price and stock edits are saved under `bookFairInventory`. Every title starts with 10 copies, and the catalog, summaries, and cart respect the managed price and stock.
- Shipping is free at `$35`; otherwise it is `$4.99`. Borrowed books are due 14 days after borrowing.

## Notes

- Checkout is a front-end demo: no payment details are collected and nothing is sent to a server, but the order is saved in the browser and can be managed on `management.html`.
- The newsletter form is a front-end demo.
- All cover images and genre videos live in the `pics` folder.
