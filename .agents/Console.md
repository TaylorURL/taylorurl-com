# Console

## Identity

Take identity only from the session the browser presents, never from an account id in the request. Studio screens hold every request to the admin role in `lib/services/db/DBClientService.js`. Client screens forward the session to the Supabase function that owns the data and let it decide.

## Visitors

- A visitor is a person, not a tab. File each hit against the browser id and a keyed hash of the connection; either match means the same person. Hash the address per site and never store it.
- A visit is a run of hits with no half-hour gap. The same page reopened within thirty seconds is one view.
- Live count is people who beat in the last ninety seconds; a closing page leaves the count at once. The database signals the console on arrive, move and leave; the poll only catches silent exits.
