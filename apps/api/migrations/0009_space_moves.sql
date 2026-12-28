-- Moving money between two Spaces (brief §5, Money Movement): paying yourself
-- from Business into Personal, say. Each Space keeps its own records, so a
-- move is two entries, one in each Space, that point at each other:
-- move_out where the money left and move_in where it arrived. Neither is
-- spending or income. The app's money rules keep the two halves matching.
alter table transactions drop constraint transactions_type_check;
alter table transactions add constraint transactions_type_check
  check (type in ('expense', 'income', 'transfer', 'refund', 'principal_in', 'principal_out', 'move_out', 'move_in'));
alter table transactions add column other_space_id text, add column pair_id text;
-- No reference to spaces: the other Space can be deleted while this half stays.
alter table transactions add constraint transactions_move_check
  check ((type in ('move_out', 'move_in')) = (other_space_id is not null and pair_id is not null));
alter table transactions add constraint transactions_move_other check (other_space_id is null or other_space_id <> space_id);
