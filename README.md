# Sillage

A genderless, memory-based signature-scent finder. Answer 16 oddly specific questions (after school in 2009, the songs on your burned CD, what goes in your memory box) and get three perfume matches by note family, mood, season and occasion.

Live site: https://ingahn.github.io/sillage/

## Files
- `index.html`: page shell, header tabs and footer
- `css/style.css`: styles (Color Palette #48)
- `js/quiz.js`: quiz questions, photos, result memories and how each answer is scored
- `js/matcher.js`: matching logic
- `js/sketches.js`: black ink line sketches for perfume notes
- `js/brand.js`: the pink lily logo and the perfume bottle loader, drawn as SVG
- `js/app.js`: tabs, quiz flow and results
- `data/perfumes.json`: perfume data
- `assets/logos/`: logo files

## Run locally
Serve the folder with any static server, for example:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Credits
Quiz format inspired by dd's "queer fragrance quiz" and BuzzFeed quizzes. Photos from Unsplash, tinted in the Sillage palette.
