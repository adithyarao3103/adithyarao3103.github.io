# adithyarao3103.github.io

[![Visitors](https://visitor-counter-adithyarao3103.vercel.app/show?name=website&tb=1f1d19&tf=f6f3ea&cb=9b2c1f&cf=f6f3ea&text=Visitors%20since%2018-10-24)](https://visitor-counter-adithyarao3103.vercel.app)

My corner of the internet. It lives on the boundary; the bulk is still under construction.

Built with Jekyll and plain HTML, CSS and JavaScript. To run it locally:

```
jekyll serve --watch
```

## Changing the travel and sketches pages

- **Cities:** edit `travel/cities.json`. `"Photos": "photos/prague"` points to a folder in `travel`, with `cover.webp`, `1.webp`, `2.webp` and so on. Leave it out for a city without photos.
- **Sketches:** edit `art/sketches.json`. The steps for adding a drawing are in [art/_GUIDE.md](art/_GUIDE.md).

## Adding a guestbook message

Visitors sign on the page itself, and what they send arrives in the Google Sheet of a Google Form. To show one, add a block to `guestbook/messages.json`; the top of the script in `guestbook/index.html` shows what it looks like. The address of the form is at the top of the same file.

## Visitors

![Visitors by country](visitors/country_distribution.png)
