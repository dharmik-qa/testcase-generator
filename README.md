# Test Case Generator

Crawls a staging site as each user role and writes test cases from the pages it actually found.
Six directions per module: happy path, negative, edge case, role boundary, UI/UX, integration.

## Run it
```bash
npm install && npx playwright install chromium
npm test
npm run demo
```
Your site: `npx tsx cli.ts https://staging.my-app.example --session member=state.json`
(`state.json` is a Playwright storage state for a test account. Never commit it.)

## Output
`app-map.json`, `testcases.md`, `browserstack.csv`. See [`sample-output/`](sample-output/), generated from the bundled demo app.

## Safety and limits
Only the host you name is reachable, and destructive URLs are never visited. Run it only on sites you are allowed to test.
Cases cover mechanics; business rules need a person.
