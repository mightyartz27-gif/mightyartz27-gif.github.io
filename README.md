# Aziz Khedim — Portfolio

Everything lives in this GitHub repo: the site (`index.html`), the content (`data.json`) and the uploaded images and PDFs (`assets/`). GitHub Pages hosts it for free.

## 1. Put the site online (one time, about 5 minutes)

1. Go to https://github.com/new
2. Repository name: `mightyartz27-gif.github.io` (exactly this, so the site address is https://mightyartz27-gif.github.io). Choose **Public**, then click **Create repository**.
3. On the new repo page, click **uploading an existing file**. Drag in `index.html`, `data.json` and `README.md`, then click **Commit changes**.
4. Open **Settings → Pages**. Under "Branch", choose `main` and `/ (root)`, then click **Save**.
5. Wait 1–2 minutes and open https://mightyartz27-gif.github.io

## 2. Create your admin key (one time)

1. Open https://github.com/settings/personal-access-tokens/new
2. Token name: `portfolio admin`. Expiration: 1 year (or what you prefer).
3. Repository access: **Only select repositories** → pick `mightyartz27-gif.github.io`.
4. Permissions → Repository permissions → **Contents: Read and write**.
5. Click **Generate token** and copy it (it starts with `github_pat_`).

## 3. Edit the portfolio

1. On your site, click the ⚙ button in the footer (or open `…github.io/#admin`).
2. Paste the token and click **CONNECT**. It is remembered on this device only.
3. Every **SAVE & PUBLISH** writes to `data.json` in this repo. The public site updates in about 1 minute.
4. **UPLOAD** buttons put images and PDFs into `assets/` in this repo.

Bring back your old content once: **Admin → GitHub → Import from old JSONBin**. Use the API_KEY from your old HTML file.

## Good to know

- Anyone who has your token can edit the site. If you lose it, delete it on GitHub and create a new one.
- **Admin → GitHub → Download data.json** gives you a backup any time.
- If you use another repo name, the site detects it automatically when it runs on `github.io`.

## Visitor notifications (no cookies)

`assets/js/track.js` sends anonymous visit events to a Google Apps Script
("Portfolio visitor notifications" in mightyartz27@gmail.com's Google account), which
logs them in the Google Sheet **Portfolio visitors** and emails mightyartz27@gmail.com:

- instantly when someone downloads the CV, or opens a personal link;
- a visit report for every visitor, about 5–10 minutes after they leave
  (a visit counts as finished after 5 minutes without activity);
- a daily summary at about 08:00 (Tunis time) with each visitor's timeline
  (projects opened, time on each, case-study scroll depth, CV download, total time).

**Personal links:** add `?ref=name` to the site address when you send it, e.g.
`https://mightyartz27-gif.github.io/?ref=ubisoft`. The ref follows the visitor to the case-study pages.

**Your own visits are ignored** on any device where you are logged into the ⚙ admin,
or when you open the site with `?notrack=1`.

No cookies and nothing stored in the visitor's browser, so no cookie banner is needed.
What is recorded is explained on `privacy.html` (linked in the footer).
To turn it off, set `ENDPOINT = ''` in `assets/js/track.js`.
