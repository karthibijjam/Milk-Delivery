-- Tighten RLS policies to authenticated Supabase Auth users only
drop policy if exists "app_all_dairy_profile" on public.dairy_profile;
drop policy if exists "app_all_app_users" on public.app_users;
drop policy if exists "app_all_products" on public.products;
drop policy if exists "app_all_delivery_agents" on public.delivery_agents;
drop policy if exists "app_all_routes" on public.routes;
drop policy if exists "app_all_customers" on public.customers;
drop policy if exists "app_all_delivery_orders" on public.delivery_orders;
drop policy if exists "app_all_payments" on public.payments;

create policy "auth_all_dairy_profile" on public.dairy_profile for all to authenticated using (true) with check (true);
create policy "auth_all_app_users" on public.app_users for all to authenticated using (true) with check (true);
create policy "auth_all_products" on public.products for all to authenticated using (true) with check (true);
create policy "auth_all_delivery_agents" on public.delivery_agents for all to authenticated using (true) with check (true);
create policy "auth_all_routes" on public.routes for all to authenticated using (true) with check (true);
create policy "auth_all_customers" on public.customers for all to authenticated using (true) with check (true);
create policy "auth_all_delivery_orders" on public.delivery_orders for all to authenticated using (true) with check (true);
create policy "auth_all_payments" on public.payments for all to authenticated using (true) with check (true);
