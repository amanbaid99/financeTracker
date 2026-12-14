-- Marking a card bill paid takes it off the card's outstanding: the app adds
-- a "Bill paid" credit (source_id 'bill-paid:<bill id>') and removes it on
-- Undo. Only that kind of row can be added this way; spends still only come
-- from the alert email function. The bill must be the user's and on that card.
create policy card_txn_owner_bill_paid on public.card_transactions for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and kind = 'credit'
    and source_id = 'bill-paid:' || (
      select b.id::text from public.card_bills b
      where b.id::text = substr(source_id, 11)
        and b.user_id = (select auth.uid())
        and b.card_id = card_transactions.card_id
    )
  );
