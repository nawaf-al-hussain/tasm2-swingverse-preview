# tasm2-swingverse-preview

Preview deployment of the TASM2 original Spider-Man swap for Swingverse:
the game's own asset dump (mesh, skin, bind, **403 baked animations**) wired
into the game behind `?rig=asm2` — no retargeting, no rig changes, shipped
model as the failure path.

**What this site shows**

- Landing page: recorded in-game footage, verified stills, the full
  state→clip mapping table (every name checked against the catalog and
  resolved by the live runtime).
- [`viewer/`](viewer/) — the interactive animation viewer: orbit, zoom,
  all 403 original clips, suit texture switching.

**Why the game itself isn't playable here**

The Manhattan world is delivered only through the game worker's encrypted
handshake; a static host cannot serve it. The full swap therefore runs on
the game's own deployment (worker) — this repo is the preview + evidence.

**Rollout status**

The three-file patch (swap module, index hook, asset routing + staging
script) is complete and gated behind `?rig=asm2`. It is deliberately not
committed to the game repo; production rollout goes through the owner's
pipeline so no live deployment is touched from outside.
