-- The write policy was FOR ALL, which also let every branch writer read all expenses.
DROP POLICY IF EXISTS expenses_modify ON public.expenses;
CREATE POLICY expenses_insert ON public.expenses FOR INSERT TO authenticated
  WITH CHECK (public.has_branch_write_access(admin_id, branch_id));
CREATE POLICY expenses_update ON public.expenses FOR UPDATE TO authenticated
  USING (public.has_branch_write_access(admin_id, branch_id))
  WITH CHECK (public.has_branch_write_access(admin_id, branch_id));
CREATE POLICY expenses_delete ON public.expenses FOR DELETE TO authenticated
  USING (public.has_branch_write_access(admin_id, branch_id));