-- El comprador puede reservar ANTES de que empiece la ventana de recogida.
-- Antes se rechazaba con «La oferta está fuera del horario de recogida» si aún no empezaba.
-- Misma función que 20261124010000_puntaje_cumplimiento, solo cambia esa validación.

CREATE OR REPLACE FUNCTION public.solicitar_reserva(oferta_id uuid, cantidad integer, observaciones text DEFAULT '', origen text DEFAULT 'directo') RETURNS public.reservas
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
 DECLARE v_oferta public.ofertas; v_reserva public.reservas; v_ahora timestamptz; v_puntaje numeric; v_cerradas integer;
 BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'comprador') THEN
 RAISE EXCEPTION 'Inicia sesión como comprador para reservar.' USING ERRCODE = '42501'; END IF;
 IF cantidad IS NULL OR cantidad <= 0 THEN RAISE EXCEPTION 'La cantidad debe ser mayor que cero.' USING ERRCODE = '22023'; END IF;
 IF length(coalesce(observaciones,'')) > 1000 OR length(coalesce(origen,'directo')) > 500 THEN
 RAISE EXCEPTION 'Las observaciones o el origen superan el máximo permitido.' USING ERRCODE = '22023'; END IF;
 SELECT p.puntaje, p.cerradas INTO v_puntaje, v_cerradas FROM public.calcular_puntaje_comprador(auth.uid()) p;
 IF v_cerradas >= 3 AND v_puntaje < 3 AND EXISTS (
   SELECT 1 FROM public.reservas r WHERE r.comprador_id = auth.uid() AND r.estado IN ('solicitada','confirmada','lista')) THEN
 RAISE EXCEPTION 'Por tu puntaje de cumplimiento solo puedes tener una reserva activa a la vez.' USING ERRCODE = '22023'; END IF;
 SELECT * INTO v_oferta FROM public.ofertas o WHERE o.id = $1 FOR UPDATE;
 v_ahora := clock_timestamp();
 IF v_oferta.id IS NULL OR v_oferta.estado <> 'activa' OR NOT EXISTS (SELECT 1 FROM public.negocios n WHERE n.id = v_oferta.negocio_id AND n.activo) THEN
 RAISE EXCEPTION 'La oferta no está activa.' USING ERRCODE = '22023'; END IF;
 -- Se puede reservar antes de que empiece la recogida (el negocio confirma y el comprador va en su horario).
 IF v_ahora > v_oferta.recogida_hasta THEN
 RAISE EXCEPTION 'El horario de recogida de esta oferta ya terminó.' USING ERRCODE = '22023'; END IF;
 IF v_oferta.cupos_disponibles < cantidad THEN RAISE EXCEPTION 'No hay suficientes cupos disponibles.' USING ERRCODE = '22023'; END IF;
 UPDATE public.ofertas o SET cupos_disponibles = o.cupos_disponibles - $2,
 estado = CASE WHEN o.cupos_disponibles - $2 = 0 THEN 'agotada'::public.estado_oferta ELSE o.estado END WHERE o.id = $1;
 INSERT INTO public.reservas(oferta_id, comprador_id, cantidad, precio_unitario, precio_habitual_unitario, observaciones, origen, solicitada_en, recogida_desde, recogida_hasta)
 VALUES ($1, auth.uid(), $2, v_oferta.precio_final, v_oferta.precio_habitual, coalesce($3,''), coalesce(nullif(btrim($4),''),'directo'), v_ahora, v_oferta.recogida_desde, v_oferta.recogida_hasta) RETURNING * INTO v_reserva;
 INSERT INTO public.eventos(tipo, negocio_id, oferta_id, origen) VALUES ('reserva_solicitada',v_oferta.negocio_id,$1,v_reserva.origen);
 RETURN v_reserva;
 END;
$$;
