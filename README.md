# Reclaim Intensity

Two Claude skills from the **Reclaim Intensity After Burnout** webinar by [Ian Mai](https://ianmai.co), built for ADHD brains that need fast, practical tools to get unstuck and plan a realistic week.

## About the webinar

**Reclaim Intensity After Burnout** originally aired December 21 at 4:00 PM US Central.

It's for highly successful professionals who are quietly suffering. The goal is to give you tools to:

- Identify the cycles of overwhelm that keep you from getting started
- Execute without relying on panic or pressure
- Create weekly rhythms for consistent execution

The two skills below are the hands-on tools from the session. Use the EFT Generator when you're stuck in the moment, and the Weekly Task Audit to build the rhythm that keeps you moving.

| Skill | What it does | Use it when |
|---|---|---|
| **EFT Generator** | Builds a custom 3-4 minute EFT/tapping routine for whatever is blocking you, or picks a matching one from a library of 15. | You can't start, you're stuck in perfectionism, dreading someone's reaction, can't decide, can't switch off. |
| **Weekly Task Audit** | Walks you through dumping your tasks, sorting them, tagging energy and emotion, and building a plan with a tiny first step and a time for each task. | It's Sunday night or Monday morning and your week feels like a pile. |

The two work together. The Task Audit writes a short pre-task EFT for each task you're avoiding, using the EFT Generator's format, so you can settle the feeling right before you start.

## Download

Download the skill files from the [`downloads`](downloads) folder:

- [`eft-generator.skill`](downloads/eft-generator.skill)
- [`weekly-task-audit.skill`](downloads/weekly-task-audit.skill)

On the file page, click the download icon (top right of the file view), or open the file and choose **Download raw file**. To grab everything at once, use the green **Code** button on the repo page and choose **Download ZIP**.

## Install in Claude

1. Download both `.skill` files from above.
2. In Claude, open your skills settings and upload each file. This is available where your plan or organization allows custom skills.
3. Start a new chat and ask for what you need (see "How to use" below).

**If you can't upload skills:** open the skill's `SKILL.md` file (in the [`skills`](skills) folder), copy the whole thing, and paste it into the start of a new chat, or into the instructions of a Claude Project. Then tell Claude what you need.

## How to use

### EFT Generator

Tell Claude what's going on in your own words. You don't need to know the belief underneath. Claude will offer a few simple choices and a hunch about what's behind the block, then either run a matching routine from the library or write a custom one for you.

Try:
- "I'm blocked and I can't start."
- "Write me an EFT for the proposal I keep avoiding."
- "I can't decide and every option feels wrong."
- "I can't switch off from work."

Every routine follows the same short format:
1. 3 rounds of box breathing
2. One tapping round that notices and challenges the belief
3. One tapping round that reframes it and returns to your values
4. A closing breath and one mantra

### Weekly Task Audit

Tell Claude you want to do your weekly audit, then dump everything on your mind. You can paste a list, notes, or your calendar. Claude takes you through seven steps:

1. **Brain dump** every open loop
2. **Sort** each into Do, Delegate, Delay, or Drop
3. **Tag the energy** of each task: energizing, neutral, or draining
4. **Name the emotion** each task triggers, and get a custom pre-task EFT for the ones you're avoiding
5. **Build a focus cave** with outside dopamine: snacks, music, environment, body doubling
6. **Write the smallest first step** you can take in 10 minutes or less
7. **Assign a time** on your calendar

You end up with a one-page plan, plus the EFT routines to do right before you start each task.

Try:
- "Let's do my weekly task audit."
- "Here's my task list. Help me plan my week."

## What's in this repo

```
reclaim-intensity/
├── README.md
├── downloads/
│   ├── eft-generator.skill
│   └── weekly-task-audit.skill
└── skills/
    ├── eft-generator/
    │   └── SKILL.md
    └── weekly-task-audit/
        └── SKILL.md
```

- `downloads/` holds the ready-to-upload `.skill` files.
- `skills/` holds the readable source for each skill, so you can see exactly what Claude is told to do.

## Good to know

- EFT/tapping here is a mindfulness and regulation tool. It is not therapy or medical treatment. If you're in intense distress, reach out to a professional or someone you trust.
- Scripts are written in plain, secular language.
- You can edit the skills. Open the `SKILL.md` file in any text editor and adjust the wording to fit how you work.

## About

Created by Ian Mai, ADHD-informed performance coach and keynote speaker, for the Reclaim Intensity After Burnout webinar. Learn more at [ianmai.co](https://ianmai.co).
