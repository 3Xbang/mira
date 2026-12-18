# Mira Real Estate website

Public site for Mira listings on Koh Samui (`miraa.homes`). Construction site photos on the progress page are pulled **server-side**. Do not put construction tokens in `NEXT_PUBLIC_*` variables.

## Construction progress (2 Bedroom / 3 Bedroom)

Page: `/{locale}/projects/{id}/progress`.

Today’s site photos are shown in two groups: **2 Bedroom** and **3 Bedroom**, each from its own construction project. Marketing CMS posts stay below. No “last updated” / shot-time labels.

### How photos are loaded

1. **Contract API** (preferred): `GET {GL_CONSTRUCTION_API_BASE}/public/morning-photos?date=YYYY-MM-DD`  
   (`https://winaii.com/api/public/morning-photos?date=2026-12-18`)  
   `Authorization: Bearer {GL_CONSTRUCTION_READ_TOKEN}`. Morning = `photo_category=morning`, not a clock window.
2. **If that API is undeployed** (construction [PR #2](https://github.com/3Xbang/AI-3xbang/pull/2) not merged): list public `https://winaii.com/uploads/` for the Bangkok calendar day, keeping files whose listing time is before **05:00 UTC** (noon Bangkok) as a stand-in for morning check-in. This is **not** `photo_category`. Disable with `GL_CONSTRUCTION_DISABLE_UPLOADS_FALLBACK=1`.
3. **If a group still has no photos**: `/progress/placeholder-2-bedroom.svg` and `/progress/placeholder-3-bedroom.svg` (replace those files).

### Bedroom mapping (construction projects, not filename split)

Construction listings are **separate projects**, not a bedroom field on each photo:

- **2 Bedroom** ← construction project **10** (`2-room` / MIRA NO.1), token `GL_CONSTRUCTION_READ_TOKEN_2BR`
- **3 Bedroom** ← construction project **24** (`3-room pool` / mira NO.1), token `GL_CONSTRUCTION_READ_TOKEN_3BR`

Do not put 2-room project photos in 3 Bedroom. Do not use the mixed `/uploads/` listing for these galleries.

```
GL_CONSTRUCTION_API_BASE=https://winaii.com/api
GL_CONSTRUCTION_READ_TOKEN_2BR=
GL_CONSTRUCTION_READ_TOKEN_3BR=
GL_CONSTRUCTION_PROJECT_ID_2BR=10
GL_CONSTRUCTION_PROJECT_ID_3BR=24
GL_CONSTRUCTION_DISABLE_UPLOADS_FALLBACK=1
```
