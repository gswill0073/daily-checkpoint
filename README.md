# Daily Checkpoint

A personal briefing for gaming, Java, Angular, AI, new hardware, movies, and anime. Today includes headlines and the latest Kinda Funny Games Daily episode. Game releases have weekly and 30-day views. Movies This Week highlights U.S. theatrical and major streaming premieres for the current Monday–Sunday week.

## Run locally

Use Node.js 22.22.3 or later in the 22 series, or Node.js 24.15.0 or later in the 24 series.

```sh
npm ci
npm start
```

Open [http://localhost:4200](http://localhost:4200). The command starts both the Angular app and a local adapter for the live API. Run `npm run build` for the production Angular build.

## Update the sources

Edit [server/sources.mjs](server/sources.mjs) to add or remove RSS and Atom feeds. Give each entry a unique ID, display name, topic, tag, and feed URL. The API groups similar headlines, links to the publishers, and reports individual source failures while displaying available results. Anthropic's news page and Game Informer's release calendars use source-specific parsers.

Stories and release data are processed in memory per request and held in the open tab. The API response uses `Cache-Control: no-store`. Dates use US Eastern time. The weekly preview and both calendars share a platform filter, with PS5 selected by default and quick choices for Switch 2, PC, and all platforms. The search box includes headlines from all seven topics.

The Tech, Movies, and Anime feeds live in [server/section-sources.mjs](server/section-sources.mjs). The Tech section displays credited product photography from the Toyota Global Newsroom RSS feed under its [editorial media terms](https://global.toyota/en/detail/12721). The weekly movie page uses the [FirstShowing release schedule](https://www.firstshowing.net/schedule/) and [When To Stream’s weekly preview](https://whentostream.com/). The new sections use `/api/section`, with a short Vercel CDN cache and separate failure handling for each feed. They require no API keys.

The release calendar includes expansions with exact dates from [Game Tech Report](https://gametechreport.com/calendar/). These entries link to the publisher's announcement and use **DLC** or **Free DLC** badges.

## Enable Metacritic scores

Get a hobby API key from [RAWG](https://rawg.io/apidocs) and set `RAWG_API_KEY` as a server-side environment variable. In Vercel, add it under the project's **Settings → Environment Variables** for Production and optionally Preview. Deploy after saving the variable. For local development, export it in the shell before running `npm start`.

The game lists prefer the selected platform's critic score. When that's unavailable, they can show a Metacritic score for another platform or an earlier edition of the same title, labeled with its platform and release year when known. The **All platforms** filter prefers matching edition scores for PS5, then Switch 2, then PC. Where a game has no Metacritic score but the weekly Game Informer listing includes a published review, the badge shows the **GI** score out of ten. Released games with neither score show **No MC score** after a successful lookup. The `metascoreStatus` field in `/api/briefing` shows the status of RAWG's Metacritic data.

The server keeps verified ratings in Vercel Runtime Cache for up to 30 days between successful checks. A partial or empty provider result keeps the saved ratings. Complete matches are checked again after seven days. Incomplete matches are checked after six hours within two days of release, or after one day otherwise. The briefing serves cached results while routine checks run in the background. First-time lookups prioritize releases closest to today and share a six-second budget. RAWG rate limits pause lookups for the provider's requested interval, or one hour when it supplies no retry time. News and release dates are fetched live.

## Host the site

Import this repository into Vercel. [vercel.json](vercel.json) builds the Angular frontend and serves `/api/briefing` and `/api/section` as Node functions on the same domain. Select Node.js 24.x for the project. GitHub Pages can serve the static frontend, while the live API needs a Node host because several sources disallow direct browser requests.
