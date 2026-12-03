-- Card faces on Status: a colour you pick, an optional total outstanding
-- (typed by you, with the day you typed it) and free lounge visits a quarter.
-- The existing outstanding column (always 0 so far) holds the amount; it only
-- counts once outstanding_on is set.
alter table public.credit_cards
  add column color text check (color is null or color in
    ('ink','slate','ocean','teal','forest','plum','wine','rose','sunset','gold')),
  add column outstanding_on date,
  add column lounges_per_quarter integer check (lounges_per_quarter is null or lounges_per_quarter between 0 and 99);
