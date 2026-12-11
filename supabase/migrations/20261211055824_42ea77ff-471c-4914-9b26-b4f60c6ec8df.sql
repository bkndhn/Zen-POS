CREATE OR REPLACE FUNCTION public.trigger_push_order_ready() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_branch_name text; v_customer_fcm text; v_table_label text;
BEGIN
 IF NEW.kitchen_status='ready' AND OLD.kitchen_status IS DISTINCT FROM 'ready' THEN
 SELECT name INTO v_branch_name FROM public.branches WHERE id=NEW.branch_id LIMIT 1;
 v_branch_name:=coalesce(v_branch_name,'Main Branch'); v_table_label:=coalesce(NEW.table_no,'Counter');
 PERFORM public.notify_by_permission(NEW.admin_id,NEW.branch_id,'serviceArea','✅ Ready to Serve — Table '||v_table_label,
 'Bill #'||coalesce(NEW.bill_no::text,'')||' at '||v_branch_name||' is ready for Table '||v_table_label,
 jsonb_build_object('type','order_ready','url','/service-area','bill_id',NEW.id),false);
 SELECT customer_fcm_token INTO v_customer_fcm FROM public.table_orders WHERE bill_id=NEW.id AND admin_id=NEW.admin_id LIMIT 1;
 -- remote_orders has no bill_id; its own order-status notifications are separate.
 IF v_customer_fcm IS NOT NULL THEN
 INSERT INTO public.push_queue(user_id,token,title,body,data) VALUES(NEW.admin_id,v_customer_fcm,'🍽️ Your order is ready!',
 'Your food is ready at '||v_branch_name||'. Please collect from the counter.',jsonb_build_object('type','order_ready','bill_id',NEW.id));
 END IF;
 END IF;
 RETURN NEW;
END $$;