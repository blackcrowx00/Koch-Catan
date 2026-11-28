# Koch-Catan

Private, offline Catan-style family game for phones on a local hotspot. Start with `CLAUDE.md` and `docs/`.

```
npm ci          # install (ws only)
npm test        # all tests
npm start       # server on 0.0.0.0, PORT defaults to 3000; prints join URLs
npm run simulate
```

`phase0/` is a separate test kit for the hotspot host (see `phase0/README.md`).
