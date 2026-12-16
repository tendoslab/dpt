# Physio Study Lab (Year 1)

A study site for first-year physiotherapy. It has 379 questions written from my semester 1 (Foundations of Physio 1) and semester 2 notes. Every question is tagged by specialty, and the site tracks what you're good at.

Open `index.html` in a browser. There's no build step and no server. To put it online, use GitHub Pages: Settings → Pages → deploy from branch, root folder.

## Pages

| Page | What it does |
|---|---|
| **Today** | The specialty wheel: one slice per specialty, filled by mastery, with an outer arc for how much you've tried. Also quick-start buttons (Smart mix, Review due, Needs work, Something new), stats, a 14-day activity strip, **What you're good at** and **Where to focus**. |
| **Practice** | Build a session from any mix of semester, specialties, units and topics. Choose a pool (smart mix, not tried, due, needs work, starred, everything), a question type (multiple choice or recall) and a length. |
| **Session** | Multiple-choice questions are marked automatically, with an explanation. For recall questions you answer (typing is optional), reveal the model answer, then mark yourself *Got it / Partly / Missed*. Keyboard: A–D or 1–4 to pick, Enter for next, 1/2/3 to self-mark, Ctrl+Enter to reveal. At the end you get a score by specialty, your misses with answers, and a button to redo the misses. |
| **Specialties** | The nine specialist fields recognised by the Australian College of Physiotherapists (Cardiorespiratory, Musculoskeletal, Sports, Occupational, Continence & Pelvic Health, Gerontological, Neurological, Pain, Paediatric), plus **General & Foundations** for anything untagged. Each specialty has its own page with a topic table, weakest topics first. |
| **Bank** | Every question with its answer. Search it, filter by semester, specialty, unit or status, and practise whatever you've filtered. |
| **Settings** | Theme, export and import of progress (JSON), and reset. |

## How progress works

- Every answer is scored right (1), partly right (0.5) or wrong (0).
- Questions move through 5 review boxes. A right answer moves a question up a box, a partly right answer moves it down one, and a wrong answer sends it back to box 1. The next review comes due after 0, 1, 3, 7 or 16 days, depending on the box.
- **Mastery** for a specialty or topic is the average strength of all its questions, and questions you haven't tried count as 0. So mastery rises as you both cover more and get more right. **Accuracy** is your average score on the attempts you've made.
- A question tagged with two specialties (e.g. `msk sports`) counts towards both.
- Progress is stored in the browser's localStorage under the key `physiolab.v1`. Use Settings → Export to back it up or move it to another device.

## Adding or editing questions

Questions live in `js/data/*.js`, one file per area. Each row is one of:

```js
["m", "msk sports", "Topic", "Question?", ["correct", "wrong", "wrong", "wrong"], 0, "Explanation"]   // multiple choice (options are shuffled on screen)
["r", "neuro", "Topic", "Question?", "Model answer"]                                           // recall, self-marked
```

Specialty keys are `cardio msk sports occ pelvic gero neuro pain paeds`. Leave the field `""` for General & Foundations. A question's ID comes from its unit and question text, so if you reword a question, its saved progress resets. Specialty names, colours and blurbs are in `js/core.js`.

Pelvic health, occupational health, pain and paediatrics barely appear in first-year content, so they only have a few questions each. They'll fill out as later-year notes are added.

## Files

```
index.html          layout and nav
css/styles.css      all styles (light and dark)
js/core.js          specialties and the question loader
js/data/*.js        question bank
js/app.js           views, progress tracking and review scheduling
img/favicon.svg
```
