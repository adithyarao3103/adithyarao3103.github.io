<p align="center">
  <a href="https://adithyarao3103.github.io/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/blackhole-dark.webp"><img src=".github/readme/blackhole.webp" width="100%" alt="A black hole bends the light around it, swallows its disk and evaporates"></picture></a>
</p>

<h1 align="center">Adithya A Rao</h1>

<p align="center">
  My corner of the internet. It lives on the boundary; the bulk is still under construction.
</p>

<p align="center">
  <a href="https://adithyarao3103.github.io/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/link-site-dark.svg"><img src=".github/readme/link-site.svg" alt="Visit the site"></picture></a>
</p>

<p align="center">
  <a href="https://visitor-counter-adithyarao3103.vercel.app"><img src="https://visitor-counter-adithyarao3103.vercel.app/show?name=website&tb=1f1d19&tf=f6f3ea&cb=9b2c1f&cf=f6f3ea&text=Visitors%20since%2018-10-24" alt="Visitors since 18 October 2024"></a>
</p>

## Reload the homepage

That black hole is one of seven drawings that play behind the text. Each visit picks one at random, and scrolling the page tells its story: this one swallows its disk and evaporates, its late light entangled with the early. These are the other six:

<table>
  <tr>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/throat-dark.webp"><img src=".github/readme/throat.webp" alt="The throat"></picture><br><b>The throat</b><br>A stack of D3-branes turns into AdS, with a CFT on its rim.</td>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/strings-dark.webp"><img src=".github/readme/strings.webp" alt="The strings"></picture><br><b>The strings</b><br>They join and split. From afar, it is just a Feynman diagram.</td>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/calabiyau-dark.webp"><img src=".github/readme/calabiyau.webp" alt="The Calabi–Yau"></picture><br><b>The Calabi–Yau</b><br>The hidden extra dimensions, at every point of space.</td>
  </tr>
</table>

<table>
  <tr>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/merger-dark.webp"><img src=".github/readme/merger.webp" alt="The merger"></picture><br><b>The merger</b><br>Two black holes spiral together and send out gravitational waves.</td>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/collider-dark.webp"><img src=".github/readme/collider.webp" alt="The collider"></picture><br><b>The collider</b><br>Particles collide, and a bump in the data gives a new one away.</td>
    <td width="33%" valign="top"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/box-dark.webp"><img src=".github/readme/box.webp" alt="The box"></picture><br><b>The box</b><br>Keep packing in bits until it collapses into a black hole.</td>
  </tr>
</table>

No libraries, no video: every line is worked out live in the browser. The code is in [js/header](js/header).

## Look around

<table>
  <tr>
    <td width="50%" valign="top"><a href="https://adithyarao3103.github.io/"><img src=".github/readme/home.webp" alt="Screenshot of the home page"></a><br><a href="https://adithyarao3103.github.io/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/link-home-dark.svg"><img src=".github/readme/link-home.svg" alt="Home"></picture></a><br>Papers, conferences and lecture notes.</td>
    <td width="50%" valign="top"><a href="https://adithyarao3103.github.io/blog/"><img src=".github/readme/blog.webp" alt="Screenshot of the blog page"></a><br><a href="https://adithyarao3103.github.io/blog/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/link-blog-dark.svg"><img src=".github/readme/link-blog.svg" alt="Blog"></picture></a><br>With simulations you can play with.</td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%" valign="top"><a href="https://adithyarao3103.github.io/travel/"><img src=".github/readme/travel.webp" alt="Screenshot of the travels page"></a><br><a href="https://adithyarao3103.github.io/travel/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/link-travel-dark.svg"><img src=".github/readme/link-travel.svg" alt="Travels"></picture></a><br>A globe of the places I have been to, including the station I slept through.</td>
    <td width="50%" valign="top"><a href="https://adithyarao3103.github.io/art/"><img src=".github/readme/art.webp" alt="Screenshot of the sketches page"></a><br><a href="https://adithyarao3103.github.io/art/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/link-art-dark.svg"><img src=".github/readme/link-art.svg" alt="Sketches"></picture></a><br>Pen drawings, mostly of carvings from Indian temples.</td>
  </tr>
</table>

<p align="center">
  You have read this far, so you may as well leave your name.<br><br>
  <a href="https://adithyarao3103.github.io/guestbook/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/readme/link-guestbook-dark.svg"><img src=".github/readme/link-guestbook.svg" alt="Sign the guestbook"></picture></a>
</p>

## Under the hood

Jekyll and plain HTML, CSS and JavaScript. To run it locally:

```
jekyll serve --watch
```

<details>
<summary><b>Notes to myself: how to change things</b></summary>

- **Cities:** edit `travel/cities.json`. `"Photos": "photos/prague"` points to a folder in `travel`, with `cover.webp`, `1.webp`, `2.webp` and so on. Leave it out for a city without photos.
- **Sketches:** edit `art/sketches.json`. The steps for adding a drawing are in [art/_GUIDE.md](art/_GUIDE.md).
- **Guestbook:** visitors sign on the page itself, and what they send arrives in the Google Sheet of a Google Form. To show a message, add a block to `guestbook/messages.json`; the top of the script in `guestbook/index.html` shows what it looks like. The address of the form is at the top of the same file.

</details>
