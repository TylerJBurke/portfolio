# Tyler Burke Portfolio

The source for [tylerjamesburke.com](https://tylerjamesburke.com). Plain HTML, CSS and JavaScript with no build step: what is in this folder is what gets served.

## Layout

```
index.html                  Home
tim/index.html              Case study: TIM, The Tie Instant Messenger
terminal-mobile-app/        Case study: Bringing The Tie Terminal to Mobile
artwork/index.html          Oil paintings
about/index.html            About and CV
404.html                    Not-found page

assets/
  css/site.css              Every style on the site (tokens at the top)
  js/site.js                Scroll reveal and the mobile/desktop toggle
  js/fx.js                  The moving light background
  js/tim-dither.js          The TIM brand dither on the TIM cards
  img/
    home/                   Images used on the home page
    tim/                    TIM screenshots: mobile-*.png and desktop-*.png
    terminal/               Terminal case study images
    artwork/                Paintings, numbered in display order
    about/                  Portrait

CNAME                       Custom domain for GitHub Pages
.nojekyll                   Tells GitHub Pages to serve files as they are
```

Each page is a folder with an `index.html`, so URLs stay clean (`/tim/`, `/about/`).

## Preview locally

```bash
python3 -m http.server 4173
```

Then open http://localhost:4173.

## Common changes

- **Colours, type, spacing:** the `:root` block at the top of `assets/css/site.css`.
- **Add a case study:** copy `terminal-mobile-app/` to a new folder, edit the content, then add a card to the `work-list` in `index.html`.
- **Mobile/desktop toggle on a page:** wrap platform-specific content in `class="only-mobile"` or `class="only-desktop"` and include the `platform-toggle` block from `tim/index.html`.
- **Swap a TIM screenshot:** replace the file in `assets/img/tim/` and keep the same name.
- **Background effect strength:** the `k` values in `resize()` in `assets/js/fx.js`.

## Publishing

GitHub Pages serves the `main` branch from the repository root. Merging to `main` publishes the site.
