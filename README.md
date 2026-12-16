# Sillage

A signature-scent finder. Take a 15-question quiz and get matched with perfumes by note family, mood, season and occasion.

Live site: https://ingahn.github.io/sillage/

## Files
- `index.html`: page shell, header tabs and footer
- `css/style.css`: styles (Color Palette #48)
- `js/quiz.js`: quiz questions and how each answer is scored
- `js/matcher.js`: matching logic
- `js/sketches.js`: black ink line sketches for notes and quiz questions
- `js/app.js`: tabs, quiz flow and results
- `data/perfumes.json`: perfume data
- `assets/logos/`: logo files

## Run locally
Serve the folder with any static server, for example:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.
