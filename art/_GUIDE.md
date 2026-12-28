# Adding a sketch

One folder of pictures and a few lines in `sketches.json`. No code.

## 1. Make a folder

In `art/images`, for example `art/images/durga`, with:

- `cover.webp`: the drawing on a white background, for the main page
- `1.webp`: the photo of the drawing that opens when clicked
- `carving.webp`: the reference photo, if there is one

`_travel-photos/_to-webp.bat` converts pictures to webp; rename them afterwards.
`cover.webp` and `1.webp` can be the same picture.

## 2. Add it to `sketches.json`

Below the mandala, which has to stay first:

```json
  {
    "Title": "Durga", "Place": "Temple, Town",
    "Note": "A line or two about it.",
    "Photos": "images/durga",
    "Carving photo by": "Name of the photographer"
  },
```

- Every entry needs a comma after its `}`, except the last one.
- No reference photo? Leave out `Carving photo by`, and the small picture below the drawing won't appear.
- `Place` can be left out too.
- For a photo from Wikimedia Commons, also add its licence and its page. The credit then links to both:

```json
    "Carving photo by": "Name", "Licence": "CC BY-SA 4.0",
    "Link": "https://commons.wikimedia.org/wiki/File:..."
```

The credit of a photo with a licence ends with "Edited to match the drawing.", because both of the present ones were
cropped and adjusted. If a new one was not changed, take those words out in `writeCredit` in `index.html`.

## 3. Line up the drawing and the carving

The photo lies on top of the drawing and slowly appears when the small picture is clicked.

**Easy way:** crop `1.webp` and `carving.webp` to the same edges, for example from the top of the arch to the bottom
of the base. They then match without any numbers.

**If it is still a bit off,** add this line after `Photos`:

```json
    "Carving fit": [8, 3, 87, 100],
```

The numbers say where the photo lies on the drawing, in % of the drawing's size: from the left, from the top, width,
height. Change them a little and refresh until the faces match.

## 4. Commit and push

The page is updated a minute or two later.
