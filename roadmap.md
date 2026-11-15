# Promocode
- [x] Inspect existing Admin, routing, cache and database access.
- [x] Apply Admin-only grants and RLS to existing promo table.
- [x] Implement Dashboard card, list/filter/pagination and CRUD dialogs.
- [x] Run 14 promo mock tests and 21 SUN regression tests; verify policies and grants. Authenticated live CRUD cannot be tested with external unmanaged Supabase session.

# VNA multi-city holds
- [x] Reuse VNA booking form and connect multi-city hold action.
- [x] Build booking-v3 payload, retain all selected segments and delivery contacts.
- [x] Verify mock UI form-to-PNR flow and 42 regression/contract tests without creating a real PNR; external unmanaged Supabase prevents authenticated live verification.

# VNA V5
- [x] Switch OW/RT/MD searches to V5 and preserve all direction segments.
- [x] Use booking-v3 for selected OW/RT itineraries with delivery contacts and id_f2.
- [x] Update segment display/copy; 49 contract/regression tests passed and mocked browser form-to-PNR/copy flow verified with no runtime errors. No real booking created; real authenticated/provider flow remains unverified.

# Mail care monitoring
- [ ] Inspect existing tables and secure Admin-only read access without changing worker behavior or table structure.
- [ ] Add Dashboard card, queue/report filters, pagination, details, scoped statistics/charts and CSV export.
- [ ] Verify rules, actual database read/count queries and browser states; authenticated live checks depend on external Supabase session availability.