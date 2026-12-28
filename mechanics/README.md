# Mfana's Mechanic marketplace

Drivers find, compare and book car repair workshops. Workshops send a price, and no work starts before the driver says yes. Repairs only, no car parts.

- `src/market.tsx`: what drivers see. `src/desk.tsx`: the workshop's side. `src/control.tsx`: the owner's page.
- `src/app.tsx`: security rules, joining and logging in. `src/rules.ts`: checks, opening hours and South African holidays.
- `db/001_market.sql`: tables and the rules that keep each workshop's jobs private. `db/002_demo.sql`: demo bookings. `db/examples.sql`: made-up workshops for the practice site only.

## Run it

    npm install
    sh scripts/testdb.sh        # empty local database, needs Postgres
    npm test                    # needs a fresh database each time
    npm run typecheck
    npm run build               # Vercel Build Output, fetches the photos

Settings are in `.env.example`.

## Before real customers

1. Remove the example workshops on the Control page, then set `REVIEW=0` and build again.
2. Check the opening hours, repairs and email of Mfana's Workshop.
3. Have the terms and privacy pages read by someone who knows South African law.
