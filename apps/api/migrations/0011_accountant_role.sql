-- An accountant (brief §29): sees every record and report in a Space, and
-- may change only the category, subcategory and note of existing
-- transactions. Never adds, deletes or changes amounts. The API enforces it.
alter table space_members drop constraint space_members_role_check;
alter table space_members add constraint space_members_role_check check (role in ('owner', 'editor', 'accountant', 'viewer'));
alter table space_invites drop constraint space_invites_role_check;
alter table space_invites add constraint space_invites_role_check check (role in ('editor', 'accountant', 'viewer'));
