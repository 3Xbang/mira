# Mira Real Estate website

Public site for Mira listings on Koh Samui (`miraa.homes`). Construction site photos on the progress page are pulled **server-side**. Do not put construction tokens in `NEXT_PUBLIC_*` variables.

## Construction progress (2 Bedroom / 3 Bedroom)

Page: `/{locale}/projects/{id}/progress`.

Today’s site photos are shown in two groups: **2 Bedroom** and **3 Bedroom**. Marketing CMS posts stay below. No “last updated” / shot-time labels.

### How photos are loaded

1. **Contract API** (preferred): `GET {GL_CONSTRUCTION_API_BASE}/public/morning-photos?date=YYYY-MM-DD`  
   (`https://winaii.com/api/public/morning-photos?date=2026-12-18`)  
   `Authorization: Bearer {GL_CONSTRUCTION_READ_TOKEN}`. Morning = `photo_category=morning`, not a clock window.
2. **If that API is undeployed** (construction [PR #2](https://github.com/3Xbang/AI-3xbang/pull/2) not merged): list public `https://winaii.com/uploads/` for the Bangkok calendar day, keeping files whose listing time is before **05:00 UTC** (noon Bangkok) as a stand-in for morning check-in. This is **not** `photo_category`. Disable with `GL_CONSTRUCTION_DISABLE_UPLOADS_FALLBACK=1`.
3. **If a group still has no photos**: `/progress/placeholder-2-bedroom.svg` and `/progress/placeholder-3-bedroom.svg` (replace those files).

### Bedroom mapping (construction has no unit-type field)

The public API exposes `url`, `floor_no`, `work_item`, `process` — **not bedrooms**. Mira’s sales types are 2BR and 3BR. Assumptions:

- `floor_no` is **building storey**, not “2 Bedroom”. Only use it when `GL_CONSTRUCTION_BEDROOM_BY_FLOOR` is set, e.g. `{"1":2,"2":2,"3":3}`.
- `work_item` text matching `2BR` / `两卧` / `Type A` → 2 Bedroom; `3BR` / `三卧` / `Type B` → 3 Bedroom.
- **Unconfirmed photos** (today’s `/uploads` fallback has no floor or work item): stay in **2 Bedroom**. Only photos confirmed as 3-bedroom (floor map or `3BR` / `三卧` in `work_item`) go in **3 Bedroom**. Do not split by filename.

```
GL_CONSTRUCTION_API_BASE=https://winaii.com/api
GL_CONSTRUCTION_READ_TOKEN=
GL_CONSTRUCTION_MIRA_PROJECT_ID=
GL_CONSTRUCTION_PROJECT_ID=
GL_CONSTRUCTION_BEDROOM_BY_FLOOR={"1":2,"2":2,"3":3}
GL_CONSTRUCTION_DISABLE_UPLOADS_FALLBACK=1
```
