# Mira Real Estate website

Public site for Mira listings on Koh Samui (`miraa.homes`). Construction site photos on the progress page are pulled **server-side** from the GL construction API. Do not put construction tokens in `NEXT_PUBLIC_*` variables.

## Morning site photos

Shown on `/{locale}/projects/{id}/progress`. If the construction API is unset, undeployed, or returns no photos, the existing CMS marketing timeline is unchanged.

Contract: `GET {GL_CONSTRUCTION_API_BASE}/public/morning-photos?date=YYYY-MM-DD`  
(`https://winaii.com/api/public/morning-photos?date=YYYY-MM-DD`).  
Auth: `Authorization: Bearer <project read token>` (`scope=morning_photos`). The token is bound to one construction project; Mira does not hard-code that numeric id. Morning means `photo_category=morning`, not a clock window. Empty day: `200` + `photos: []`.

Construction API PR (may still be unmerged): https://github.com/3Xbang/AI-3xbang/pull/2

```
GL_CONSTRUCTION_API_BASE=https://winaii.com/api
GL_CONSTRUCTION_READ_TOKEN=          # from POST /api/projects/{id}/read-tokens
GL_CONSTRUCTION_MIRA_PROJECT_ID=     # optional DynamoDB listing id; omit if the site has one project
GL_CONSTRUCTION_PROJECT_ID=          # optional; ignore photos if response.project.id differs
GL_CONSTRUCTION_READ_TOKEN_MAP=      # optional JSON {"mira-id":"token"} for extra listings
GL_CONSTRUCTION_LOOKBACK_DAYS=14     # optional Bangkok calendar days to request
```

Mint a token in the construction admin (not in this repo), then set the values on the Mira host (EC2 / Amplify env). Never commit the token.
