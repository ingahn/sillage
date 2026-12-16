# Sillage

A memory-based signature-scent finder. Answer 16 oddly specific questions (the candle you smell first, what's pressed in your old diary, your summer job at sixteen) and get three perfume matches by note family, mood, season and occasion.

Live site: https://ingahn.github.io/sillage/

## Files
- `index.html`: page shell, header tabs and footer
- `css/style.css`: styles (Color Palette #48)
- `js/quiz.js`: quiz questions, photos, result memories and how each answer is scored
- `js/matcher.js`: matching logic
- `js/sketches.js`: black ink line sketches for perfume notes
- `js/brand.js`: the lily logo and the vintage perfume bottle loader
- `js/profiles.js`: a nickname and "smells like" line for each perfume on the results cards
- `js/shop.js`: each perfume's official product page and product photo (perfumes without a photo show the drawn bottle)
- `PHOTOS.md`: the list of site photos to replace, with file names and what to look for
- `js/app.js`: tabs, quiz flow and results
- `data/perfumes.json`: perfume data
- `assets/logos/`: the lily logo at 512, 192 and 64 px (also the favicon)

## Run locally
Serve the folder with any static server, for example:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Credits
Inspired by the internet's nosiest fragrance quizzes and classic personality quizzes. Photos from Unsplash.
