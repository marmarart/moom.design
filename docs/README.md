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

- `index.html` — home page structure
- `styles.css` — design system and layout
- `case.css` — case study page styles
- `script.js` — interactions (custom cursor, scroll reveals, accordion, mobile menu, clock)
- `case-norda.html`, `case-kilo.html`, `case-pulse.html`, `case-atlas.html`, `case-mono.html`, `case-fieldnote.html` — one case study page per project; each work card on the home page links to its page

## Replace placeholder work with real projects

1. Duplicate a `case-*.html` file, rename it (e.g. `case-myproject.html`), and edit the text directly in the HTML.
2. Replace each placeholder block, e.g.
   `<div class="media art-a"><span>Hero image — replace with 1600×1000</span></div>`
   with `<img src="assets/my-image.jpg" alt="Project screenshot">` — put images in `docs/assets/`.
3. Point the matching work card in `index.html` (the `<a class="work-card ...">` tags) at your new page.
4. Update the "Next case" link at the bottom of each case page.
