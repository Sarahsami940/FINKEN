-- What spending in a category is for: a need, a want, or saving. Used to show
-- how much goes to each. Spending categories only; empty until it is set.
alter table categories add column spend_type text check (spend_type in ('need', 'want', 'saving'));

-- Categories that came with a Personal, Family or Other Space start the way new
-- Spaces' do (domain/defaults.ts, SPEND_TYPES). Ids are "<space id>:<key>", so the key is what follows the Space's id.
-- Categories people made themselves stay empty until they choose.
update categories c
set spend_type = case substring(c.id from length(c.space_id) + 2)
    when 'food' then 'need' when 'transport' then 'need' when 'bills' then 'need'
    when 'housing' then 'need' when 'health' then 'need' when 'education' then 'need'
    when 'family' then 'need'
    when 'shopping' then 'want' when 'entertainment' then 'want' when 'travel' then 'want'
    when 'other' then 'want'
    when 'savings' then 'saving'
  end
from spaces s
where s.id = c.space_id
  and s.type <> 'business'
  and c.id like c.space_id || ':%'
  and c.kind = 'expense'
  and c.spend_type is null;
