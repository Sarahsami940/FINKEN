-- The free-text fields of records are now stored encrypted (src/fieldCrypto.ts),
-- which makes them longer than the text they hold. Their length checks move to
-- the API, which checks the text before encrypting it; here they only keep
-- values to a sane size, and required ones from being empty.
do $$
declare
  target record;
  c record;
begin
  for target in
    select * from (values
      ('spaces', 'description', false),
      ('categories', 'notes', false),
      ('people', 'name', true),
      ('people', 'phone', false),
      ('people', 'email', false),
      ('people', 'notes', false),
      ('obligations', 'title', true),
      ('obligations', 'notes', false),
      ('recurring', 'name', true),
      ('transactions', 'description', false),
      ('transactions', 'notes', false),
      ('goals', 'description', false),
      ('goal_entries', 'note', false)
    ) as t(tbl, col, required)
  loop
    -- Every check on this one column (checks that span several columns stay).
    for c in
      select con.conname
      from pg_constraint con
      join pg_attribute a on a.attrelid = con.conrelid and a.attnum = con.conkey[1]
      where con.conrelid = target.tbl::regclass and con.contype = 'c'
        and array_length(con.conkey, 1) = 1 and a.attname = target.col
    loop
      execute format('alter table %I drop constraint %I', target.tbl, c.conname);
    end loop;
    execute format(
      'alter table %I add constraint %I check (length(%I) %s)',
      target.tbl, target.tbl || '_' || target.col || '_size', target.col,
      case when target.required then 'between 1 and 8000' else '<= 8000' end
    );
  end loop;
end $$;
