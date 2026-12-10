-- One checkout can now hold several pieces: one shop_orders row per piece, same session.
alter table shop_orders drop constraint if exists shop_orders_session_id_key;
alter table shop_orders add constraint shop_orders_session_num unique (session_id, num);
