# Office of Jacob Marcus: website

This folder is the whole website. It is plain HTML, CSS and JavaScript, so GitHub can host it for free with **GitHub Pages**.
All the words and images are kept in simple files you can edit without touching any code.

## What's in the folder

```
index.html              the page shell (you don't need to edit this)
css/style.css           the design (you don't need to edit this)
js/main.js              builds the site from your content (you don't need to edit this)

content/site.json       bio, email, Instagram link, resume link
content/projects.json   every project: title, description, details, image list
assets/                 the horse illustration and the resume PDF
images/<project-name>/  one folder per project, for that project's images
```

---

## 1. Publishing it for the first time

1. Make a free account at github.com and sign in.
2. Click the **+** in the top right, then **New repository**.
   - Name it anything, for example `jacob-marcus-site`.
   - Choose **Public**. Leave the other boxes alone. Click **Create repository**.
3. On the next page click **uploading an existing file**.
4. Open this folder on your computer, select **everything inside it** (not the folder itself, so that `index.html` ends up at the top level of the repository) and drag it into the browser window. Wait for the upload to finish.
   - If your computer won't drag the `.nojekyll` file because it is hidden, don't worry. The site works without it.
5. Scroll down and click **Commit changes**.
6. Go to **Settings, then Pages** (left sidebar).
   - Under *Build and deployment*, set **Source** to **Deploy from a branch**.
   - Set **Branch** to **main** and the folder to **/ (root)**. Click **Save**.
7. Wait one or two minutes and refresh that Settings page. It will show your site's address, which looks like `https://YOUR-USERNAME.github.io/jacob-marcus-site/`.

If you name the repository exactly `YOUR-USERNAME.github.io`, the site lives at `https://YOUR-USERNAME.github.io/` with no extra name.

---

## 2. Changing the text

All text lives in two files inside `content/`.

1. On GitHub, open the repository, then the `content` folder, then the file (`site.json` or `projects.json`).
2. Click the **pencil icon** (Edit) at the top right of the file.
3. Change the words **between the quote marks**.
4. Click **Commit changes** (green button), then **Commit changes** again.
5. Wait about a minute and refresh the site. (If it looks unchanged, do a hard refresh: Ctrl+Shift+R on Windows, Cmd+Shift+R on Mac.)

### `site.json`: the landing page

```json
{
  "bio": "Jacob is an independent designer & art director. ...",
  "email": "marcusbyjacob@gmail.com",
  "instagram": { "label": "@marcusbyjacob →", "url": "https://www.instagram.com/marcusbyjacob/" },
  "resume":    { "label": "Resume →", "url": "assets/Jacob_Marcus_Resume.pdf" }
}
```

To replace the resume, upload a new PDF into `assets/` with the **same file name** (GitHub will ask to overwrite it), or upload a differently named PDF and change the `url` here.

### `projects.json`: the project list and gallery text

Each project looks like this:

```json
{
  "title": "PPT Saint Marks",
  "slug": "ppt-saint-marks",
  "description": "PPT Saint Marks is a variable typeface ...",
  "details": [
    "17 x 22 in.",
    "RISOgraph prints",
    "gold ink on black paper"
  ],
  "images": []
}
```

- **title** is the name shown in the project list and in the gallery.
- **slug** is the project's folder name and web address. Use only lowercase letters, numbers and hyphens. Don't change it later unless you also rename its folder in `images/`.
- **description** is the paragraph at the left of the project. To start a new line inside it, type `\n`.
- **details** is the short list under the divider line, one line per item.
- **images** is the list of image files, covered next.

**Adding a link inside the details** (for example, the RISD Fonts link once it exists). Replace that one line:

```json
"Available on RISD Fonts →",
```

with:

```json
{ "text": "Available on RISD Fonts →", "url": "https://example.com/the-real-link" },
```

---

## 3. Adding images to the gallery

There are two steps: upload the pictures, then list their file names.

**Step A: upload.**
1. On GitHub, open `images`, then the project's folder (for example `ppt-saint-marks`).
2. Click **Add file, then Upload files**, drag your images in, and click **Commit changes**.

**Step B: list them.**
1. Open `content/projects.json` and click the pencil icon.
2. Find the project and put the file names in its `images` list, in the order you want them to appear:

```json
"images": ["01.jpg", "02.jpg", "03.jpg"]
```

3. Commit the change. The three checkerboard placeholders are replaced by your images.

Tips:
- Use simple file names: lowercase, no spaces, such as `01.jpg`, `02.jpg`. Capitalisation matters: `Poster.JPG` and `poster.jpg` are different files.
- JPG, PNG and WebP all work. For fast loading, make images about 2000 pixels on the long side and under about 1 MB each.
- The browser upload accepts up to 100 files at a time and 25 MB per file.
- Images are not clickable. That is on purpose.

**Images that aren't 17 x 22.** The gallery is built around a 17 x 22 portrait shape. For an image with a different shape, tell the site its shape by writing it as an object with a `ratio` (width/height):

```json
"images": [
  "01.jpg",
  { "file": "02.jpg", "ratio": "4/3" },
  { "file": "03.jpg", "ratio": "1/1", "alt": "A short description for screen readers" }
]
```

Every image takes the full height of the gallery, and its width follows from the ratio. If a ratio is slightly off, the image is trimmed at the edges to fit. `alt` is optional.

---

## 4. Adding, removing or reordering projects

All of this happens in `content/projects.json`.

- **Reorder**: cut and paste a project's block (from its `{` to its `}`) to a new position. The project list and the gallery both follow this order.
- **Remove**: delete the whole block, including the comma that separates it from its neighbour.
- **Add**: copy an existing block, paste it where you want it, and change the title and slug. Then make the folder for its images: in GitHub click **Add file, then Create new file**, type `images/your-new-slug/put-images-here.txt` as the name (typing the slashes creates the folder), type anything in the box, and commit.
- There are two groups: **Current Clients** and **Projects**. A project goes in whichever group's `"projects"` list you paste it into. The project list on the page rearranges itself into columns automatically.

---

## 5. If something breaks

If the site shows a message at the bottom-left of the page, that is the site telling you where the problem is. It is almost always a small typo in a `.json` file:

- every item in a list except the last needs a **comma** after it, and the last item must **not** have one
- every piece of text needs a **straight** quote mark `"` on both sides. Curly quotes from Word or Pages will break it
- a quote mark inside a piece of text must be written `\"`

To undo a mistake, open the file on GitHub, click **History**, open the previous version, and copy it back.

---

## 6. Previewing on your computer (optional)

Double-clicking `index.html` will not work, because browsers block a page from reading the content files that way. If you want to preview before publishing, open a terminal in this folder and run `python3 -m http.server`, then visit http://localhost:8000. Otherwise, just edit on GitHub and check the live site a minute later.

---

## A note on the resume PDF

`assets/Jacob_Marcus_Resume.pdf` is the file you gave me. It currently has three pages: a cover letter to Julia and Ed, the resume, and an invoice for GULF Lab that shows a home address and phone number. Anyone who visits the site can open it, and a public repository keeps its history. If you want only the resume page public, replace that PDF with a one-page file before you publish.
