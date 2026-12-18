-- A note on a category, saying what belongs in it (shown when it is chosen),
-- and a goal linked to a category (brief §16: "Goals can be linked to Spaces
-- and categories"), so its page shows the money in that category since it began.
alter table categories add column notes text check (length(notes) <= 400);
alter table goals add column category_id text;
alter table goals add foreign key (space_id, category_id) references categories (space_id, id) deferrable initially deferred;
