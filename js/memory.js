// Memory and music matching: turns a described memory (or a song) into scent clues,
// then ranks the perfumes in data/perfumes.json against those clues.
// Each clue lists words to look for, a short label for the explanation, and what it
// smells like: notes, note families (styles), moods (vibes), seasons and occasions.
(function () {
  const C = (words, label, smell) => ({ words, label, ...smell });

  const CLUES = [
    // Weather and places
    C(["rain", "rainy", "storm", "thunder", "drizzle", "puddle", "petrichor", "umbrella"], "rain", { notes: ["moss", "vetiver", "iris", "petrichor", "violet"], styles: ["fresh", "woody"], vibes: ["cozy", "clean"], seasons: ["fall", "spring"] }),
    C(["beach", "ocean", "sea", "seaside", "waves", "shore", "surf", "sand", "boardwalk", "coast", "tide"], "the beach", { notes: ["sea salt", "sea", "coconut", "marine", "ambrette", "bergamot"], styles: ["fresh"], vibes: ["playful", "clean"], seasons: ["summer"] }),
    C(["sun", "sunny", "sunshine", "sunset", "sunrise", "golden hour", "warm light"], "sunshine", { notes: ["bergamot", "orange blossom", "neroli", "mandarin", "amber"], styles: ["fresh", "floral"], vibes: ["playful"], seasons: ["summer", "spring"] }),
    C(["snow", "snowy", "winter", "cold", "frost", "freezing", "ski", "skiing"], "winter", { notes: ["vanilla", "amber", "tonka bean", "cinnamon", "cedarwood"], styles: ["warm-spicy", "sweet"], vibes: ["cozy"], seasons: ["winter"] }),
    C(["fireplace", "campfire", "bonfire", "smoke", "smoky", "fire", "s'mores", "smores", "candlelight"], "a crackling fire", { notes: ["incense", "smoky", "cedarwood", "leather", "toasted marshmallow", "birch"], styles: ["warm-spicy", "woody"], vibes: ["cozy", "bold"], seasons: ["fall", "winter"] }),
    C(["forest", "woods", "hike", "hiking", "camping", "pine", "trees", "mountain", "mountains", "cabin", "redwood", "redwoods"], "the woods", { notes: ["fir", "pine", "cedarwood", "moss", "vetiver", "oakmoss"], styles: ["woody", "fresh"], vibes: ["cozy", "clean"], seasons: ["fall", "winter"] }),
    C(["garden", "flowers", "flower", "bloom", "blooming", "bouquet", "florist", "flower market", "petals", "greenhouse"], "flowers", { notes: ["rose", "peony", "jasmine", "freesia", "magnolia", "lily"], styles: ["floral"], vibes: ["elegant", "playful"], seasons: ["spring"] }),
    C(["rose", "roses"], "roses", { notes: ["rose"], styles: ["floral"], vibes: ["elegant"] }),
    C(["lavender", "provence"], "lavender", { notes: ["lavender", "clary sage", "sage"], styles: ["fresh"], vibes: ["clean"], seasons: ["summer"] }),
    C(["cherry blossom", "cherry blossoms", "sakura", "blossom", "blossoms", "spring"], "spring blossoms", { notes: ["peony", "pear", "magnolia", "rose", "lychee"], styles: ["floral", "fresh"], vibes: ["playful", "elegant"], seasons: ["spring"] }),
    C(["summer", "vacation", "pool", "tropical", "island", "hawaii", "mexico", "resort", "sunscreen"], "summer vacation", { notes: ["coconut", "papaya", "pineapple", "ylang-ylang", "orange", "sea salt"], styles: ["fresh", "sweet"], vibes: ["playful"], seasons: ["summer"] }),
    C(["autumn", "fall", "leaves", "pumpkin", "halloween", "cider", "apple picking", "sweater weather", "thanksgiving"], "fall", { notes: ["cinnamon", "apple", "cardamom", "tobacco", "amber", "nutmeg"], styles: ["warm-spicy", "woody"], vibes: ["cozy"], seasons: ["fall"] }),
    C(["christmas", "holiday", "holidays", "december", "gingerbread", "presents", "tree lights"], "the holidays", { notes: ["cinnamon", "ginger", "vanilla", "cognac", "fir", "praline"], styles: ["warm-spicy", "sweet"], vibes: ["cozy"], seasons: ["winter"] }),
    C(["city", "subway", "new york", "nyc", "paris", "london", "street", "rooftop", "downtown", "taxi"], "the city", { notes: ["iris", "pink pepper", "incense", "leather", "bergamot"], styles: ["woody", "warm-spicy"], vibes: ["elegant", "bold"], occasions: ["event", "work"] }),
    C(["greece", "italy", "mediterranean", "amalfi", "santorini", "sicily", "fig", "figs"], "the Mediterranean", { notes: ["fig", "lemon", "bergamot", "sea salt", "fig leaf"], styles: ["fresh"], vibes: ["playful", "elegant"], seasons: ["summer"] }),
    C(["japan", "kyoto", "tokyo", "temple", "shrine", "zen"], "a quiet temple", { notes: ["incense", "matcha", "cedarwood", "rice", "tea"], styles: ["woody", "fresh"], vibes: ["clean", "elegant"] }),
    C(["church", "cathedral", "incense", "mass", "chapel"], "incense and stone", { notes: ["incense", "frankincense", "myrrh", "labdanum"], styles: ["warm-spicy", "woody"], vibes: ["elegant"] }),

    // Food and drink
    C(["kitchen", "baking", "bake", "baked", "cookies", "cookie", "cake", "oven", "bakery", "pastry", "pie", "bread", "croissant", "muffin"], "baking", { notes: ["vanilla", "tonka bean", "praline", "brown sugar", "caramel", "almond", "pastry crust"], styles: ["sweet"], vibes: ["cozy"], seasons: ["fall", "winter"] }),
    C(["coffee", "cafe", "café", "espresso", "latte", "mocha", "cappuccino", "barista"], "coffee", { notes: ["coffee", "espresso", "mocha", "cocoa", "vanilla", "toffee"], styles: ["sweet", "warm-spicy"], vibes: ["cozy"], occasions: ["work", "everyday"] }),
    C(["tea", "matcha", "earl grey", "chai", "teacup", "tea party"], "tea", { notes: ["tea", "matcha", "earl grey tea", "black tea", "green tea", "chamomile"], styles: ["fresh", "woody"], vibes: ["clean", "cozy"] }),
    C(["chocolate", "cocoa", "hot chocolate", "brownie", "brownies", "truffle"], "chocolate", { notes: ["cocoa", "chocolate", "white chocolate", "dark chocolate", "praline"], styles: ["sweet"], vibes: ["cozy", "sexy"] }),
    C(["candy", "sweets", "cotton candy", "bubblegum", "gum", "marshmallow", "marshmallows", "lollipop", "carnival", "fair"], "candy", { notes: ["marshmallow", "bubblegum", "sugar", "caramel", "strawberry"], styles: ["sweet"], vibes: ["playful"] }),
    C(["ice cream", "gelato", "milkshake", "sundae", "froyo", "popsicle"], "ice cream", { notes: ["vanilla", "pistachio", "strawberry", "whipped cream", "milk", "caramel"], styles: ["sweet"], vibes: ["playful"], seasons: ["summer"] }),
    C(["strawberry", "strawberries", "berries", "raspberry", "raspberries", "blackberry", "blackberries", "cherry", "cherries", "jam"], "berries", { notes: ["strawberry", "raspberry", "blackberry", "cherry", "black currant", "wild strawberry"], styles: ["sweet", "fresh"], vibes: ["playful"], seasons: ["summer", "spring"] }),
    C(["peach", "peaches", "apple", "apples", "pear", "pears", "orchard", "picnic", "fruit"], "fresh fruit", { notes: ["peach", "apple", "pear", "fig", "red apple", "white peach"], styles: ["fresh", "sweet"], vibes: ["playful"], seasons: ["spring", "summer"] }),
    C(["lemon", "lemons", "lemonade", "orange", "oranges", "citrus", "grapefruit", "lime"], "citrus", { notes: ["lemon", "bergamot", "grapefruit", "orange", "mandarin", "lime"], styles: ["fresh"], vibes: ["clean", "playful"], seasons: ["summer"] }),
    C(["milk", "cereal", "rice", "mochi", "boba", "horchata", "oatmeal"], "something milky", { notes: ["milk", "rice", "coconut milk", "rice milk", "fig milk", "vanilla"], styles: ["sweet"], vibes: ["cozy", "clean"] }),
    C(["honey", "bees", "beehive", "toast"], "honey", { notes: ["honey", "beeswax", "tonka bean"], styles: ["sweet", "warm-spicy"], vibes: ["cozy"] }),
    C(["cinnamon", "spice", "spices", "spicy", "ginger", "cardamom", "nutmeg", "clove", "curry"], "spices", { notes: ["cinnamon", "cardamom", "ginger", "clove", "nutmeg", "black pepper", "pink pepper"], styles: ["warm-spicy"], vibes: ["cozy", "bold"] }),
    C(["pistachio", "almond", "almonds", "nuts", "hazelnut", "chestnut", "chestnuts", "marzipan", "macaron", "macarons"], "nuts and pastry", { notes: ["pistachio", "almond", "chestnut", "marzipan", "praline", "hazelnut leaf"], styles: ["sweet"], vibes: ["cozy", "elegant"] }),
    C(["wine", "champagne", "cognac", "whiskey", "whisky", "rum", "cocktail", "cocktails", "bar", "martini"], "a drink at the bar", { notes: ["rum", "cognac", "plum", "black currant", "tobacco"], styles: ["warm-spicy", "sweet"], vibes: ["sexy", "bold"], occasions: ["event", "date"] }),
    C(["mint", "minty", "gum", "toothpaste", "ice", "icy"], "something cool", { notes: ["mint", "basil", "eucalyptus"], styles: ["fresh"], vibes: ["clean"] }),

    // People, rooms and routines
    C(["grandma", "grandmother", "nana", "abuela", "granny", "grandpa", "grandfather", "abuelo", "lola"], "your grandparents", { notes: ["iris", "violet", "rose", "vanilla", "powder", "aldehydes"], styles: ["floral", "sweet"], vibes: ["cozy", "elegant"] }),
    C(["mom", "mother", "mum", "mama", "aunt", "auntie"], "family", { notes: ["rose", "jasmine", "iris", "vanilla", "musk"], styles: ["floral"], vibes: ["elegant", "cozy"] }),
    C(["dad", "father", "papa", "uncle", "garage"], "family", { notes: ["leather", "tobacco", "vetiver", "cedarwood", "bergamot"], styles: ["woody"], vibes: ["cozy", "bold"] }),
    C(["library", "books", "book", "bookstore", "reading", "read", "paper", "pages", "study", "studying", "school", "classroom", "pencil", "notebook"], "books and paper", { notes: ["paper", "cedarwood", "iris", "tea", "guaiac wood", "paperbacks", "papyrus"], styles: ["woody"], vibes: ["cozy", "clean"], occasions: ["work"] }),
    C(["laundry", "sheets", "linen", "clean", "shower", "soap", "towels", "towel", "cotton", "bath", "bubble bath"], "clean laundry", { notes: ["musk", "white musk", "iris", "aldehydes", "cotton", "linen"], styles: ["fresh"], vibes: ["clean"], occasions: ["everyday", "work"] }),
    C(["blanket", "sweater", "cashmere", "bed", "nap", "pajamas", "cozy", "cuddle", "home", "couch"], "being cozy at home", { notes: ["cashmere", "musk", "vanilla", "amber", "sandalwood", "tonka bean"], styles: ["sweet", "woody"], vibes: ["cozy"], occasions: ["everyday"] }),
    C(["spa", "massage", "yoga", "candle", "candles", "meditate", "meditation", "relax", "relaxing"], "a calm spa", { notes: ["sandalwood", "musk", "lavender", "incense", "eucalyptus", "tea"], styles: ["woody", "fresh"], vibes: ["clean", "cozy"] }),
    C(["office", "work", "meeting", "interview", "job", "internship", "desk"], "work", { notes: ["bergamot", "tea", "vetiver", "iris", "cedarwood"], styles: ["fresh", "woody"], vibes: ["clean", "elegant"], occasions: ["work"] }),
    C(["museum", "gallery", "art", "painting", "theater", "theatre", "ballet", "opera"], "an art museum", { notes: ["iris", "incense", "paper", "violet", "orris"], styles: ["floral", "woody"], vibes: ["elegant"], occasions: ["event"] }),
    C(["leather", "car", "motorcycle", "jacket", "saddle", "horse", "horses", "road trip", "desert"], "the open road", { notes: ["leather", "tobacco", "suede", "saddle", "cardamom"], styles: ["woody", "warm-spicy"], vibes: ["bold"] }),

    // Nights out and feelings
    C(["party", "club", "dance", "dancing", "concert", "festival", "rave", "prom", "night out", "glitter", "sequins"], "a night out", { notes: ["amber", "patchouli", "white chocolate", "pink pepper", "rum", "vanilla"], styles: ["sweet", "warm-spicy"], vibes: ["bold", "sexy", "playful"], occasions: ["event"] }),
    C(["date", "kiss", "kissed", "crush", "love", "boyfriend", "girlfriend", "romance", "romantic", "valentine", "first love"], "romance", { notes: ["rose", "vanilla", "jasmine", "musk", "tonka bean"], styles: ["floral", "sweet"], vibes: ["sexy", "elegant"], occasions: ["date"] }),
    C(["wedding", "gala", "dress", "fancy", "elegant", "ball", "graduation"], "a big occasion", { notes: ["rose", "jasmine", "iris", "orange blossom", "peony"], styles: ["floral"], vibes: ["elegant"], occasions: ["event"] }),
    C(["friends", "sleepover", "slumber party", "laugh", "laughing", "giggle", "fun", "best friend", "roommate"], "your friends", { notes: ["strawberry", "peach", "bubblegum", "vanilla", "pear"], styles: ["sweet", "fresh"], vibes: ["playful"] }),
    C(["quiet", "calm", "peace", "peaceful", "alone", "morning", "early", "dawn"], "a quiet moment", { notes: ["musk", "iris", "tea", "bergamot", "white musk"], styles: ["fresh"], vibes: ["clean"] }),
    C(["nostalgic", "nostalgia", "miss", "missed", "childhood", "kid", "little", "young", "remember"], "nostalgia", { notes: ["vanilla", "powder", "iris", "milk", "strawberry"], styles: ["sweet"], vibes: ["cozy"] }),
    C(["confident", "powerful", "strong", "boss", "brave", "fierce", "bold"], "feeling confident", { notes: ["leather", "pink pepper", "patchouli", "amber", "oud"], styles: ["warm-spicy", "woody"], vibes: ["bold"] }),
    C(["night", "midnight", "late", "moon", "stars", "dark"], "late at night", { notes: ["vanilla", "incense", "amber", "musk", "patchouli"], styles: ["warm-spicy", "woody"], vibes: ["sexy"], occasions: ["date"] }),
  ];

  const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/’/g, "'");

  // Which clues does this text mention? Returns each clue once, with the word that matched.
  function readText(text) {
    const t = ` ${norm(text).replace(/'s\b/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ")} `;
    const hits = [];
    for (const clue of CLUES) {
      const word = clue.words.find(w => {
        const k = norm(w).replace(/'/g, "");
        return t.includes(` ${k} `) || t.includes(` ${k}s `);
      });
      if (word) hits.push({ ...clue, word });
    }
    return hits;
  }

  // Which notes of this perfume answer a clue?
  function sharedNotes(perfume, clue) {
    return perfume.notes.filter(n => (clue.notes || []).some(c => n.includes(c) || c.includes(n)));
  }

  // Rank every perfume against the clues. Notes count most, then families, moods and seasons.
  function rankScents(perfumes, hits) {
    return perfumes.map(p => {
      let score = 0;
      const notes = new Set();
      const pairs = []; // which notes answer which clue, for the explanation
      for (const h of hits) {
        const shared = sharedNotes(p, h).filter(n => !notes.has(n));
        shared.forEach(n => notes.add(n));
        if (shared.length) pairs.push({ label: h.label, notes: shared.slice(0, 2) });
        score += Math.min(shared.length, 3) * 6;
        score += (h.styles || []).filter(s => p.styles.includes(s)).length * 1.5;
        score += (h.vibes || []).filter(v => p.vibes.includes(v)).length;
        score += (h.seasons || []).filter(s => p.seasons.includes(s)).length * 0.5;
        score += (h.occasions || []).filter(o => p.occasions.includes(o)).length * 0.5;
      }
      return { perfume: p, score: score + Math.random() * 0.5, notes: [...notes], pairs };
    }).sort((a, b) => b.score - a.score);
  }

  window.MEMORY = { CLUES, readText, rankScents, sharedNotes };
})();
