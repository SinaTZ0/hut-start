---
run:
  - seed feed
---

The crawler now keeps every slide of the old homepage's occasion slider (up to five) instead of only the first, for the
hero's carousel, where they fill the places the admin's choices leave. This reads the old homepage once, as the timer
does every half hour, so the slides show right after the deploy. Nothing is overwritten: it's the timer's own run.
