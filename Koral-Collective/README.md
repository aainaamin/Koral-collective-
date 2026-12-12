# Koral-Collective
Koral Website is a collective storytelling website which explores the cultural significance of tulunadu and showcases its rich heritage and beautiful traditions..

## Database migrations

After configuring `DATABASE_URL`, apply pending database migrations with:

```sh
npm run db:migrate
```

The tracking migrations add campaign links and extend the existing analytics event table with privacy-conscious attribution and session fields. Run migrations before deploying. The admin defaults to `/admin/schedule`; analytics are at `/admin/analytics`.

Analytics collection is enabled only when `NODE_ENV=production` and the request host is not localhost or a local development hostname. Reports use the visitor's browser-local timezone by default and support UTC and other reporting timezones. The application stores first-party random visitor/session tokens only as one-way hashes, never stores visitor IP addresses, and retains historical analytics rows. Location reporting uses country, region, and city headers when the host provides them. Search query reporting is limited to terms present in a search referrer; Google Search Console is not connected by this implementation.
