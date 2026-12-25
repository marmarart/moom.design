# oo.design — agency site

Zero-dependency static site (HTML + CSS + vanilla JS) for the oo.design studio.

Live preview via GitHub Pages (this `docs/` folder):
https://marmarart.github.io/moom.design/

## Run locally

Open `docs/index.html` in a browser, or serve it:

```bash
python3 -m http.server 8000 --directory docs
# then visit http://localhost:8000
```

## Files

- `index.html` — page structure
- `styles.css` — design system and layout
- `script.js` — interactions (custom cursor, scroll reveals, accordion, mobile menu, clock)
