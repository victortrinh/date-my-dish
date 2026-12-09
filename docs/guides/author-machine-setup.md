# Setting up the author's machine (repo owner checklist)

For issue #687. Done once, in person, on the author's Windows machine. The author's own guide is [`author-guide.md`](author-guide.md); hand it over at the end.

## 1. Accounts and access

- [ ] The author has his own GitHub account, added as a collaborator with **write** access to `victortrinh/date-my-dish`, invitation accepted.
- [ ] The author has his own Claude account (not the owner's).

## 2. Install

- [ ] **Git for Windows** (default options; it brings Git Credential Manager).
- [ ] **Node.js 26** (the version CI uses), with npm. Check: `node -v` prints `v26.x`.
- [ ] **GitHub CLI** (`gh`). "publish" uses it to open the review request; without it the post is still pushed but the owner has to open the request by hand.
- [ ] **Claude desktop app**, signed in to the author's Claude account.

## 3. The folder

In a terminal (PowerShell):

```bash
git clone https://github.com/victortrinh/date-my-dish.git "$HOME\Documents\date-my-dish"
```

```bash
cd "$HOME\Documents\date-my-dish"; npm ci
```

- [ ] Git identity set **on the author's machine, by the author or with him** (his name and his GitHub email or noreply address): `git config --global user.name` / `user.email`.
- [ ] `gh auth login` as the author (GitHub.com, HTTPS, sign in with the browser). Check: `gh auth status`, and `git push --dry-run` from the folder asks no password.
- [ ] `npm run check` passes.

## 4. Claude app

- [ ] Code tab, open the `date-my-dish` folder (not a worktree).
- [ ] Start a conversation: the session-start report runs (on a fresh clone it says nothing, which is right). Approve the folder and the project's hooks if asked.
- [ ] Choose a permission mode the author is comfortable with; the session runs `git`, `node`, `npm` and `gh` itself, so constant prompts will confuse him.
- [ ] **Local preview**: ask Claude "show me the site". The Browser pane opens `http://localhost:4321/en/` from the `dev` configuration in `.claude/launch.json`. *(Acceptance box 2.)*

## 5. Photo test: paste and drag

Record the phone model: ______________________

1. Copy one original photo from the phone to the PC (HEIC if it shoots HEIC). Note its size in bytes and its pixel width and height (Properties > Details).
2. **Paste** it into the chat and ask: "What file did you get? Give me its format, size in bytes and width and height, and the path you can read it from."
3. Do the same by **dragging** the file into the chat.
4. Compare with step 1. It passes only if Claude can read a file on disk that is the original: same format, same bytes, full resolution.

- [ ] Result written in #687 (phone, paste: pass/fail, drag: pass/fail, what arrived).
- [ ] If either passes: a follow-up to offer it as a second route in `.claude/skills/author-session/SKILL.md` (step 5, Photos) and in section 2 of the author guide. If both fail, the photo-inbox folder stays the only route and nothing changes. *(Acceptance box 3.)*

## 6. First real Review

Sit with the author; let him drive. Take notes, do not type for him.

- [ ] He starts it in his own words ("I went to ... last night") and finishes the interview, photos (through the photo-inbox folder), preview and "publish".
- [ ] Review the request it opens: the Companion File, the Author Source, the Source Check result and the French. Merge it. *(Acceptance box 4.)*
- [ ] The Carousel was made right after "publish": pictures in `data/instagram/{slug}/`, and he copied the caption from the chat. *(Acceptance box 5.)*
- [ ] Once live: he opens a new conversation and hears it is live, then posts the Carousel.
- [ ] Every point of confusion filed as its own follow-up issue, linked from #687. *(Acceptance box 6.)*
