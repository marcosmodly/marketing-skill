---
name: ad-copy-generator
description: "Writes paid ad copy for Meta (Facebook and Instagram), Google Search, and LinkedIn: several variants, each testing a different hook, sized to each platform's limits. Use whenever someone wants ads, ad headlines, PPC or paid social copy, or variants to A/B test, even for one quick ad."
allowed-tools: Read, Grep, Glob, Write, Bash
---

# Ad Copy Generator

## Purpose

Turn one offer or piece of source content into several genuinely
different paid-ad copy variants — not paraphrases of each other, but
different hook angles (pain point, benefit, social proof, urgency, etc.)
suitable for real A/B testing — sized to fit each target platform's
character constraints.

## Step-by-step process

**Plugin root:** if a path below still shows an unexpanded
`CLAUDE_PLUGIN_ROOT` placeholder (Claude Code fills it in; other agents
such as Codex don't), resolve it before using any of them: take the
output of `printenv CLAUDE_PLUGIN_ROOT` if it prints a path, otherwise
walk up from this file's folder to the first folder that contains
`references/brand-voice.md`, and if neither works, ask the user where
this plugin lives. Use that absolute path in every file path and shell
command below.

1. **Check onboarding status.** Read
   `${CLAUDE_PLUGIN_ROOT}/references/brand-voice.md`. If it doesn't exist,
   or its first line is `<!-- MARKETING-SKILL:UNCONFIGURED -->`, pause and
   ask the user this plugin's 4 setup questions (priority task; content
   types to produce; target audience + tone; default output format — same
   as `/marketing-skill:marketing-setup`) before continuing, then save the
   answers into that file and flip the marker to `CONFIGURED` with today's
   date. Otherwise, read it for tone, audience, and banned words below.
   If the file is unconfigured but the user already said to skip setup
   or use the defaults, don't ask: use its placeholder defaults for this
   run, say so in one line, and leave the marker as it is.

2. **Confirm scope.**
   - The offer/product/source content (paste, file, URL, or "our
     product" — if so, use the Project section of
     `references/brand-voice.md` when it's filled in, otherwise check
     `README*`/`package.json`/`pyproject.toml` at the project root, same
     as `content-repurposer`, and say in one line what you took the
     product and offer to be and where you read it, so a wrong guess
     gets corrected before it's in an ad).
   - Which platform(s): Meta (Facebook/Instagram), Google Search (RSA),
     LinkedIn Ads — default to asking rather than guessing, since limits
     and tone differ a lot by platform.
   - The landing page URL and CTA, if any — kept identical across
     variants unless the user wants CTA itself tested as a variable.
   - How many variants per platform (default: 3, each a different hook
     angle). Google Search is the exception: Google mixes one ad's
     headlines and tests the mixes itself, so the default there is one ad
     whose headlines cover the angles between them. Write an ad per angle
     only when the user wants to compare the angles.

3. **Draft variants**, one distinct hook angle per variant (e.g. pain
   point, concrete benefit/outcome, social proof, urgency/scarcity —
   don't reuse the same angle twice in one batch). Never invent a
   statistic, customer count, or claim not present in the source content.

4. **Fit platform constraints.** Apply "Platform constraints" below, then
   have the lengths counted rather than counting by eye, which is often
   off by a few: write the drafts, in the output structure below, to a
   file and run `python3 ${CLAUDE_PLUGIN_ROOT}/scripts/copy_check.py
   <file>`. It counts each field as its platform does and fails one that's
   too long, a written count that's wrong, a search ad with too few
   headlines or descriptions to submit, two variants on one angle, and a
   banned word. Fix what it marks FAIL, decide on its notes, and use its
   counts in the tables. If it can't run, count by hand and say so.

5. **Self-check before finalizing**: confirm the CTA/link is identical
   across variants (unless CTA is deliberately being tested), that every
   claim is in the source, and that each search headline makes sense alone,
   beside any other, and in any order. Then run the ad text alone
   (no tables or notes) through the AI-slop check, `node
   ${CLAUDE_PLUGIN_ROOT}/scripts/video/slop.js --text <file>`, and
   rewrite what it marks "Fix": stock phrases, "it's not X, it's Y", em
   dashes. `${CLAUDE_PLUGIN_ROOT}/references/ai-slop.md` ("The words")
   says what to write instead; follow it by hand if Node isn't installed.

## When to use this skill

Trigger on requests like:
- "Write ad copy for [product/offer]"
- "Give me Meta ad variants for..."
- "Google ad headlines for..."
- "A/B test copy for our LinkedIn ad"

When the ad itself is a video ("make a 15 second YouTube ad"), the video is
`short-form-video`'s, which has six ad templates in 16:9 and 9:16; write the
text around it here if they want that too.

## Platform constraints

> These are commonly-cited platform guidelines, not values this skill can
> verify live — character limits and truncation points shift over time,
> so confirm current specs in the platform's own ad-manager UI before
> finalizing a real campaign, especially close to a limit.

| Platform | Field | Guidance |
|---|---|---|
| Google Search (RSA) | Headline | ≤30 characters, 3 to 15 per ad; Google suggests 8 to 10. No exclamation marks |
| Google Search (RSA) | Description | ≤90 characters, 2 to 4 per ad |
| Google Search (RSA) | Display path | Two parts, ≤15 characters each, optional |
| Meta (Facebook/Instagram) | Primary text | Full text allowed, but plan for truncation around ~125 characters on most placements |
| Meta (Facebook/Instagram) | Headline | ~27–40 characters before truncation |
| LinkedIn Ads | Intro text | ~150 characters before truncation on most placements |
| LinkedIn Ads | Headline | ~70 characters before truncation |

## Output structure (required)

Use this exact section order, as Markdown `##` headings, per platform
requested:

### [Platform Name]
**Meta and LinkedIn:** one table with a row per variant: `Variant | Hook
Angle | Headline (chars) | Primary Text (chars) | Description (chars, if
applicable) | CTA` (LinkedIn calls its main text `Intro Text`). Follow it
with one line per variant naming why that angle was chosen.

**Google Search:** a responsive search ad is a set of lines, not one
headline: Google won't accept fewer than 3 headlines and 2 descriptions, and
shows up to three and two of them at a time, in an order it picks. One table
per ad: `Asset | Text (chars) | Angle`, with rows `Headline 1` to
`Headline 8` or so, `Description 1` to `Description 3`, `Path 1` and
`Path 2` if used, and the final URL. Every line stands on its own: no
sentence split across two headlines, no "and that's why", no two that say the
same thing. Whatever must always show (a legal line, the brand) is marked
"pin", and nothing else is, since pinning leaves Google fewer mixes to test.

## Formatting rules

- Every variant in a batch must use a distinct hook angle — flag it if
  fewer distinct angles are possible than variants requested, rather than
  silently repeating one.
- Show a character count for every length-constrained field.
- Never fabricate a statistic, review count, or claim absent from the
  source.
- Apply `references/brand-voice.md` banned words and tone, adapted to
  each platform's norms (e.g. LinkedIn skews more formal than Meta).
- Keep the CTA/link identical across variants unless the user explicitly
  wants CTA tested as its own variable.

## Example output

> Fictional example: 2 Meta variants for "one-click export."

```markdown
### Meta (Facebook/Instagram)

| Variant | Hook Angle | Headline (chars) | Primary Text (chars) | CTA |
|---|---|---|---|---|
| A | Pain point | "Stop Exporting By Hand" (22) | "Every manual export is ten minutes you don't get back. One-click export replaces the whole process: pick a report, done." (120) | Learn More |
| B | Concrete benefit | "Export Reports In One Click" (27) | "No templates. No copy-pasting. Pick a report and a format. It's live for every customer today." (94) | Learn More |

- Variant A leads with the friction the buyer already feels (manual
  export as wasted time).
- Variant B leads with the mechanism itself as the selling point (how
  fast and simple it now is).
```

> And the same offer as one Google search ad.

```markdown
### Google Search (RSA)

| Asset | Text (chars) | Angle |
|---|---|---|
| Headline 1 | "Export Reports In One Click" (27) | Benefit |
| Headline 2 | "Stop Exporting By Hand" (22) | Pain point |
| Headline 3 | "One-Click Report Export" (23) | What it is (the search itself) |
| Headline 4 | "Skip The Copy And Paste" (23) | Pain point |
| Headline 5 | "Pick A Report And A Format" (26) | How it works |
| Headline 6 | "No Templates To Rebuild" (23) | Objection |
| Headline 7 | "Ten Minutes Back Per Export" (27) | Benefit, in numbers |
| Headline 8 | "Live For Every Customer" (23) | Availability |
| Description 1 | "Pick a report and a format, and it's done. No templates and no copy-pasting." (76) | How it works |
| Description 2 | "Exporting by hand takes ten minutes a report. One click replaces the whole process." (83) | Pain point |
| Description 3 | "Live for every customer today, with nothing to set up." (54) | Availability |
| Path 1 | reports | |
| Path 2 | export | |
| Final URL | https://example.com/export | |

- Nothing is pinned: every line can follow any other, so Google is free to
  test the mixes.
```
