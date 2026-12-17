# Share a private demo from your own computer

This shows the app, with synthetic demo data only, to a few people you choose,
through a Cloudflare quick tunnel. The app and the database stay on your
computer; the tunnel gives them a temporary `https://…trycloudflare.com`
address. Nothing is installed on a server and nothing is deployed.

It is a way to show the product, not a pilot. Do not use it with real people's
records or real research data (see [data handling](../policies/data-handling.md)).

> **Verification status.** These steps were run once by the maintainer on
> Windows in Anaconda Prompt on 2026-12-13 (Node.js 22.23.5 from
> conda-forge, cloudflared 2026.12.0 from winget), with the database files kept
> outside OneDrive through `ATLAS_PGDATA_DIR`: the quick tunnel started, the
> sign-in page loaded through it and signing in worked without setting
> `APP_ORIGIN`. This is one run on one machine. The automated tests have not
> been run on Windows.

## What protects the demo

| Layer | What it does |
|---|---|
| The address | Random and long. It changes every time the tunnel starts and stops working when you close it |
| Sign-in | Every page except the sign-in page needs an account: the six demo accounts, plus any local account you add with `npm run user:add` |
| The demo password | Generated on your computer by `npm run setup` and stored in `.env`. It is not in the repository |
| What is exposed | Only the web app. PostgreSQL listens on `127.0.0.1` and is not reachable through the tunnel |
| The sign-in page | In a production build it does not list the demo accounts |

What this does **not** give you:

- **No Cloudflare Access.** An allow-list of e-mail addresses in front of the
  app needs a domain managed in your Cloudflare account; a quick tunnel cannot
  have one. Until then, privacy rests on the password.
- **One password for six accounts.** Whoever has it can sign in as any demo
  person, including the principal investigator, and can write lessons and
  record reviews. That is the point of a demo, and it is why the data must stay
  synthetic.
- **The e-mail addresses of the demo accounts are public** (they are in this
  repository). Failed sign-ins are limited per visitor address, so someone who
  finds the demo cannot lock an account for everyone with a few wrong
  passwords, and cannot get in.
- **No availability.** The demo is up while your computer is on, awake and
  running both commands.

## One-time preparation

From the repository root, in Anaconda Prompt:

```bat
conda create -n researchatlas -c conda-forge nodejs=22 postgresql=16 python=3.12
conda activate researchatlas

npm ci
npm run setup
npm run db:local:start
npm run db:reset
npm run build
```

Tell the app where Cloudflare reports each visitor's address, so failed
sign-ins are counted per visitor. Add this line to `.env`:

```
ATLAS_CLIENT_ADDRESS_HEADER=cf-connecting-ip
```

Install the tunnel client once (any terminal):

```bat
winget install --id Cloudflare.cloudflared
```

If the repository is inside OneDrive, pause syncing while the demo runs, or
keep the database files elsewhere by adding a line such as
`ATLAS_PGDATA_DIR=C:\researchatlas-data` to `.env` **before** the first
`npm run db:local:start`.

## Start the demo

Window 1 (Anaconda Prompt, repository root):

```bat
conda activate researchatlas
npm run db:local:start
npm run start:private
```

`start:private` is the production server bound to `127.0.0.1`, so other
computers on your network cannot reach it directly.

Window 2:

```bat
cloudflared tunnel --url http://127.0.0.1:3000
```

After a few seconds it prints an address ending in `.trycloudflare.com`. Open it
yourself first and sign in.

## Invite someone

Send them, through a private channel:

1. the address,
2. one demo account, for example `student.north@atlas-demo.example`
   (the accounts are listed in the [README](../../README.md)),
3. the value of `DEMO_USER_PASSWORD` from your `.env`.

Tell them everything they see is synthetic and that they should not type real
data into it.

## Your own account

To sign in under your own name instead of a demo person, add a local account
(ADR 0017) while PostgreSQL is running:

```
npm run user:add
```

It asks for your e-mail address, the name other members see, the workspace
(the first one offered, Northfield, holds the lessons) and your role, then for
a password twice. The password is not shown while you type; use 12 characters
or more and not one you use for any other service. It is stored only as a hash
in your local database, never in the repository or in `.env`. Run the command
again to change your role or password. `npm run user:list` shows the local
accounts.

- `npm run db:seed` keeps local accounts and their memberships.
- `npm run db:reset` refuses to run while local accounts exist. Use
  `npm run db:migrate` and `npm run db:seed` after an update instead, or
  `npm run db:reset -- --drop-local-accounts` to start over without them.
- Your address is not listed on the sign-in page, but anyone who has the
  tunnel address can try passwords against it, so a long password matters.

## Your group's publications

To see a real publication list under History, put it in a private workspace
(ADR 0018). Keep the CSV file in an ignored folder such as `db/papers/`.

```
npm run workspace:add
npm run publications:import -- --workspace <slug> --file db\papers\<your file>.csv --dry-run
npm run publications:import -- --workspace <slug> --file db\papers\<your file>.csv
```

`workspace:add` asks for a short name (slug), a display name and the owner (your
local account). The import checks the whole file first and asks before writing;
running it again changes nothing. In the app, pick the workspace with the
switcher at the top. Only its members see it: the demo accounts, and anyone you
invite with them, cannot.

## Stop and clean up

- Press `Ctrl+C` in both windows, then `npm run db:local:stop`. The address
  stops working at once.
- Restore the demo content after visitors changed it: `npm run db:seed`.
- Change the demo password: edit `DEMO_USER_PASSWORD` in `.env`
  (12 characters or more), then `npm run db:seed`.
- Sign everyone out: change `AUTH_SECRET` in `.env` and restart the app.

## If something goes wrong

| Symptom | Likely cause and fix |
|---|---|
| Sign-in answers "Cross-origin requests are not allowed" | The tunnel did not pass the public host name to the app. Put the tunnel address in `.env` as `APP_ORIGIN=https://….trycloudflare.com` and restart `npm run start:private` (leave the tunnel running) |
| The address shows a Cloudflare error (502 or 1033) | The app is not running, or the tunnel points at another port |
| `Missing environment variable …` | `npm run setup` has not been run in this folder |
| `Could not find "pg_ctl"` | The `researchatlas` conda environment is not active in this window |
| Port 3000 is in use | Start with `set PORT=3100` first and use the same port in the tunnel command |

## Later: an address that stays, with an allow-list

When a domain is managed in your Cloudflare account, the same local setup can
sit behind a named tunnel with a fixed host name and a Cloudflare Access policy
that admits only the e-mail addresses you list. That is a hosting decision and
needs its own ADR, as does any move of the database off your computer.
