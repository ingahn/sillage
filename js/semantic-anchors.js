// Prototype sentences for each dimension of the scent scales. The build script embeds
// them once (data/semantic-anchors.json), and the memory and song analyzers compare a
// visitor's words against them, so meaning counts, not just matching words.

export const ANCHORS = {
  emotions: {
    joy: ["a bright, happy day where everything felt light", "laughing until it hurt, pure happiness", "celebrating good news with people I love"],
    melancholy: ["a quiet sadness that settles in and stays", "feeling heartbroken and empty after it ended", "crying alone and feeling everything slip away", "a gray, heavy, sad feeling"],
    nostalgia: ["remembering childhood summers that will never come back", "an old memory from years ago that still feels close", "looking back fondly at how things used to be"],
    romance: ["falling in love, holding hands, the first kiss", "a tender date with someone I adore", "butterflies and being in love"],
    sensuality: ["warm skin, closeness and desire", "a slow, intimate night pressed close together", "attraction, heat and wanting someone"],
    calm: ["a peaceful, still, quiet moment where I could breathe", "slow morning, nothing to do, total peace", "feeling relaxed, safe and unhurried"],
    confidence: ["walking in like I owned the room", "feeling powerful, bold and unstoppable", "proud of myself, strong and sure"],
    mystery: ["something secret and unknown in the dark", "a strange, hidden, enigmatic place", "not knowing what would happen next, intrigue"],
    playfulness: ["silly, giddy fun with friends, being goofy", "carefree games, sugar rush and running around", "flirty, playful and mischievous"],
    longing: ["missing someone who is far away", "wishing things had turned out differently", "aching for something I cannot have", "waiting for a message that never came"],
    comfort: ["safe and warm wrapped in a blanket at home", "a hug from someone who loves me", "comfort food in a cozy kitchen with family"],
    solitude: ["being alone with my thoughts", "the only person on an empty street", "feeling distant and isolated from everyone", "by myself, quiet and apart"],
  },
  atmospheres: {
    urban: ["city streets, traffic, subway and buildings", "a bus ride through the city at night", "concrete, neon signs and sidewalks"],
    nature: ["a forest trail, trees, mountains and fresh air", "hiking outdoors in the wild", "open fields and wilderness"],
    seaside: ["the beach, ocean waves and salty air", "sand, sea breeze and the shore", "a boat on the water by the coast"],
    domestic: ["inside my house, the kitchen and living room", "home with family, the couch and the stove", "my bedroom, sheets and a lamp"],
    garden: ["a garden full of blooming flowers", "a flower market and petals everywhere", "roses and greenery in the yard"],
    sunlit: ["bright sunshine and a hot summer day", "golden hour light and warm sun on my face", "a sunny afternoon"],
    rainy: ["rain on the window and wet pavement", "a storm, drizzle and gray clouds", "walking in the rain with an umbrella"],
    night: ["late at night under the dark sky", "midnight, the moon and quiet darkness", "the night after everyone fell asleep"],
    nightlife: ["a party, a club, dancing and loud music", "a bar with drinks, lights and a crowd", "going out on a big night"],
    wintry: ["snow, frost and freezing cold", "a winter night by the fire", "cold air, scarves and breath you can see"],
  },
  textures: {
    watery: ["water, rain, waves and wet things", "dew and liquid, damp and dripping"],
    mineral: ["stone, concrete, wet pavement and metal", "cold glass, chalk and rock"],
    powdery: ["soft powder, makeup, old letters and lipstick", "talc, dust and vintage things"],
    creamy: ["milk, cream and smooth softness", "a warm latte and soft skin"],
    smoky: ["smoke, a campfire, incense and ash", "burning wood and smoldering embers"],
    crisp: ["crisp, sharp, cold and clean", "a snap of fresh air and fizzy brightness"],
    velvety: ["velvet, silk and plush fabric", "lush, rich and soft to the touch"],
    resinous: ["sticky tree sap, amber and old churches", "resin, balsam and incense"],
    airy: ["light as air, sheer and weightless", "a breeze through open windows, clean laundry"],
    gourmand: ["dessert, baking, sugar and candy", "cookies, caramel and chocolate"],
    green: ["leaves, grass, herbs and stems", "cut grass and green plants"],
    earthy: ["soil, moss, mud and roots", "a damp forest floor and wet earth"],
  },
};
