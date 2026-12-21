# Portfolio review, Dec 20, 2026

How Sillage reads to a beauty recruiter, a fragrance professional and a first-time visitor, ahead of internship applications. This is an expert review of the build on `release/pre-launch-audit`, not user research: no one outside the project has tested it yet, and nothing here is a measured result. It adds no Sephora branding and suggests none. Sillage stays independent, and About already says it isn't affiliated with any brand or retailer.

## What it already shows well

| Skill | How Sillage shows it | Strength |
|---|---|---|
| Consumer-centered product development | Three ways in (quiz, memory, song) for people who don't think in notes; results first, questions only when needed | Strong |
| Understanding fragrance discovery | Starts from moments instead of note lists; projection question; "start with a sample" | Strong |
| Fragrance education | Notes on every card, 45 note drawings, accords explained on the notes page | Good |
| Consumer psychology and personalization | Nostalgia and occasion questions, exclusions, budget, "What does this song make you feel?" | Strong |
| Data analytics and methodology | One shared engine, a fixed vocabulary, honest percentages, a validated catalog of 216 records with sources | Strong but invisible: a visitor barely sees it |
| Brand identity and visual storytelling | Botanical Diary system, original lily, bottle loader, note doodles, record player | Strong |
| UX design | Clear flows, mobile-first, accessible, calm error states | Strong |
| Beauty retail customer journey | Budget as a firm rule, samples and testers suggested, runners-up, retailer links | Good, with gaps (see below) |

**The 30-second test (judgment, not measured).** The hero ("Every scent starts as a memory.", the one-line explanation, "No sign up. About four minutes. Three matches.") and the three discovery cards right below it make the purpose clear within the first screen on desktop and the first scroll on a phone. A real five-second test with a few people would confirm it (see the feedback study below).

## 1. Essential before sharing with recruiters

1. **Share the right address.** `ingahn.github.io/sillage` still serves the build before the redesign (`main`, 23 commits behind), and Describe a memory and Music match have no server there. Share the preview link for now, or approve the production steps (P0.7) first. Anyone who looks up the GitHub link will see the old site.
2. **Make the About page's sourcing claims match the data.** It says each profile was "drafted from the brand's own notes and description" and that perfume details are "summarized from each brand's own pages". The catalog shows something different: no record is fully verified, most note lists come from the earlier catalog or from memory, and 21 include generic entries such as "floral notes". A fragrance professional could check this. Suggested wording: perfume details come from brand and retailer pages where checked, and the rest are being verified.
3. **Name the home-page photographers, or say they're yours.** About says the flower market and Miho Museum photos "belong to their photographers" without naming anyone. Tell me which it is and I'll write the credit.
4. **Add a way to reach you.** The site has no email, LinkedIn or portfolio link. A recruiter who likes it has nowhere to go. One line under your signature on About is enough. Which channel is your choice.
5. **Add link-preview metadata.** There are no Open Graph or Twitter tags, so a link pasted into LinkedIn, email or Slack shows no picture and a generic card. This needs a title, a description, a share image (for example the lily on ivory, or a hero photo you own) and the site's full address. It's a small change, made on your approval.
6. **Set a spending limit before sharing widely.** The preview is open to anyone with the link. Its readings are capped per server instance, not in total (P0.2), and no Anthropic Console limit is confirmed. A Console limit (the roadmap suggests $20 to $25 a month) is the quickest safeguard, and you set it yourself.

## 2. Recommended: strengthens the portfolio

1. **A quick, free demo path.** The quiz takes about four minutes. Each memory or new song costs a call. The nine library songs (The Marías, Radiohead, Clairo) cost nothing and answer instantly. Showing a few of them as "Try one of these" on the music page would give a recruiter a full result in under a minute. This is a small new feature, so it needs your approval.
2. **Make the method visible for the curious.** Add a short section on About, or a case study on your portfolio, that explains the quiz matcher, the shared engine, the vocabulary, how a percentage is calculated, and what you chose not to do (no audio analysis, no genre shortcuts, nothing stored). This is where the Business Analytics side shows, and it can stay honest without technical jargon on the main pages.
3. **Make your role and the problem concrete on About.** List what you did yourself: research, catalog and data model, quiz writing, matching logic, brand and illustrations, testing. Name the consumer problem plainly: choosing a fragrance online without smelling it. Connect International Business to the catalog's global range of brands, if you want that link.
4. **One name for the memory feature.** It's "Memory match" in the navigation, "Scent a memory" on the home card and "Describe a memory" on the page.
5. **Explain the percentages consistently.** Music and memory show them; the quiz doesn't. In memory and music, an "Also recommended" pick can score higher than the one before it, because picks fill roles (overall, feeling, setting). One sentence on the results ("each pick covers a different side of your reading") would stop that looking like a bug.
6. **Fill the budget gap.** Only 8 of 216 perfumes are in the under-$60 tier, against 150 luxury. A visitor who picks "Under $60" gets thin choices, which matters in a retail story. Adding affordable perfumes goes through the intake pipeline (P2.2).
7. **Verify the most-recommended perfumes first.** Check notes, concentration and links for the 30 or so perfumes that come up most often (P2.1), starting with the 44 links that block automated checks and the 21 generic note lists (`docs/RELEASE-AUDIT.md`, section 8).
8. **Product imagery.** The bottle placeholder is clean and honest. If you want photos, choose permitted ones (brand press kits with permission, or your own photos of bottles) rather than hotlinking (Decisions item 0).

## 3. Optional, later

- The browsable Library with note-family filters (P3.1).
- A shareable result card ("my three matches") for social posts.
- A labeled evaluation set (P1.1), so you can quote a real, measured hit rate later.
- A discovery-set framing: three samples to try, matching how people actually shop for fragrance.
- Resolving the open music questions (the same few perfumes for quiet sad songs, and contrast songs).

## A lightweight feedback study

No numbers should appear in the portfolio until they come from this or a similar study.
- **Who:** 5 to 8 people, ideally a mix of fragrance enthusiasts and casual wearers. Classmates count.
- **Five-second test:** show the home page for five seconds, then ask "What does this site do?". Count how many people answer correctly.
- **Tasks (about 15 minutes, think aloud):** take the quiz, try one library song, then try one memory if a paid call is acceptable. Note where people hesitate.
- **Questions after:** Do the reasons make sense? Would you try a sample of any match? Do the percentages mean anything to you? What felt off?
- **Capture:** your notes, or an anonymous form linked only in your study invitation. The in-page "Would you wear this?" and "Did this interpretation capture what you meant?" buttons save answers only in the visitor's own browser, so they can't serve as study data unless you watch the session.
- **Report:** what you saw, with the sample size stated, and what you changed because of it. That before-and-after is itself strong portfolio material.
