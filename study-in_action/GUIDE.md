# Guide: publish, install and use

## 1. Use it in the Claude app (web, desktop, phone)

1. Get `study-in-action.zip`: it is in the `dist` folder next to this guide.
2. In Claude, open **Settings > Capabilities** and check that **Code execution and file creation** is on. The skill needs it to build the world.
3. Open your skills list: [claude.ai/customize/skills](https://claude.ai/customize/skills).
4. Click **+**, then **Create skill**, then **Upload a skill**, and choose the zip. In the newer layout, go to **Plugins > Add > Upload plugin** instead.
5. Check that `study-in-action` is switched on.

Now start a chat, attach your course and write, for example:

> Use study-in-action on these slides. My exam is on chapters 2 to 5.

Claude reads the files, plans the levels, and gives you an HTML file or a link. Open it and press **Start the mission**. A short briefing explains the rules before the first flight.

## 2. Use it in Claude Code

**As a plugin:**

```
git clone https://github.com/Eya-Bziouch/claude-skills-.git
claude plugin marketplace add ./claude-skills-/study-in_action
claude plugin install study-in-action@study-in-action
```

**Or by hand.** Copy the folder `skills/study-in-action` into your skills folder:

- Windows: `C:\Users\<you>\.claude\skills\study-in-action`
- Mac and Linux: `~/.claude/skills/study-in-action`

Start a new session, then type `/study-in-action` or just ask.

Skills in that folder stay on this computer. For Cowork and cloud sessions, upload the zip as in part 1.

## 3. Update it on GitHub

This project is the folder `study-in_action` in [Eya-Bziouch/claude-skills-](https://github.com/Eya-Bziouch/claude-skills-).

1. Get the repository once: `git clone https://github.com/Eya-Bziouch/claude-skills-.git`
2. Make your changes in `study-in_action`, then run:

```
git add study-in_action
git commit -m "Say what changed"
git push
```

3. To let others install it, the repository must be public: **Settings > General > Danger Zone > Change visibility**. Your commits show the name and email set in git.
4. To put the sample world online: **Settings > Pages > Deploy from a branch > main, / (root)**. It then lives at `https://eya-bziouch.github.io/claude-skills-/study-in_action/docs/`.

## 4. Play

You start on Earth with fuel for one trip. Every lesson is a world.

1. **Study the lesson.** Land, read the short notes and tap the 3D models.
2. **Validate it.** Pass the quiz: 70% unless the course says otherwise. Retry as often as you like.
3. **Fill the tank.** Each right answer adds fuel, and a validated lesson fills the tank.
4. **Fly to the next star.** After the last world, the final trial waits at the galactic core.

| | |
|---|---|
| Fly | Arrow keys or WASD, or the on-screen stick on a phone |
| Jump to the next star | **Fly to the next world** (automatic after you validate a lesson) |
| Land | **E**, or the orange button |
| Look around, turn a model | Drag; scroll or pinch to zoom |
| Discover a part | Tap its label or the part itself |
| Jump to a lesson | **Star map** |
| Read or copy the revision sheet | **Notes** |
| Read the rules again | **Mission** |

If the picture is slow, choose **Star map** and set **Graphics** to **Low**.

Progress is saved in the browser you play in. It does not move to another device.

## 5. Change a world, or the skill

- **A world:** ask Claude, for example "add a level on subnetting" or "make the quiz on level 3 harder". Attach the HTML file if it is a new chat.
- **The skill:** edit the files in `skills/study-in-action`, then run:

```
python -m unittest discover tests
python package.py
```

Upload the new zip, and push to GitHub so others get the update.

## If something goes wrong

| Problem | Try |
|---|---|
| Claude writes an ordinary summary | Name the skill: "use study-in-action" |
| The zip is refused | Upload `dist/study-in-action.zip` itself, not a zip of the whole repository |
| The page says it cannot draw the 3D world | Turn on hardware acceleration in the browser, or continue: the lessons still work |
| A fact looks wrong | Check it against your course and tell Claude. It can make mistakes, so your course is the reference |
