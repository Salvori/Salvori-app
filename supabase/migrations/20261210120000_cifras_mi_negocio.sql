-- P7: cifras de los últimos días para el panel del negocio (/negocio).
-- metricas_negocios es solo del admin; esta función devuelve las de UN negocio y solo a sus
-- miembros (o al admin), verificado aquí con es_miembro_negocio además de la Server Component.
CREATE FUNCTION public.cifras_mi_negocio(p_negocio uuid, p_dias integer DEFAULT 7)
RETURNS TABLE (
 vistas_ofertas bigint, visitas_ficha bigint, reservas bigint, entregadas bigint, no_recogidas bigint,
 ventas bigint, calificacion_promedio numeric, calificaciones bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
 DECLARE v_desde timestamptz;
 BEGIN
 IF auth.uid() IS NULL OR p_negocio IS NULL OR NOT public.es_miembro_negocio(p_negocio) THEN
 RAISE EXCEPTION 'Solo el equipo del negocio puede ver sus cifras.' USING ERRCODE = '42501';
 END IF;
 v_desde := now() - make_interval(days => least(greatest(coalesce(p_dias, 7), 1), 90));
 RETURN QUERY SELECT
 (SELECT count(*) FROM public.eventos ev
 WHERE ev.negocio_id = p_negocio AND ev.tipo = 'view_item' AND ev.creado_en >= v_desde)::bigint,
 (SELECT count(*) FROM public.visitas_negocio vn
 WHERE vn.negocio_id = p_negocio AND vn.creado_en >= v_desde)::bigint,
 count(re.id)::bigint,
 count(re.id) FILTER (WHERE re.estado = 'entregada')::bigint,
 count(re.id) FILTER (WHERE re.estado = 'no_recogida')::bigint,
 coalesce(sum(re.cantidad::bigint * re.precio_unitario) FILTER (WHERE re.estado = 'entregada'), 0)::bigint,
 (SELECT round(avg((ca.calidad + ca.aseo + ca.atencion) / 3.0), 1) FROM public.calificaciones ca
 WHERE ca.negocio_id = p_negocio AND ca.creado_en >= v_desde),
 (SELECT count(*) FROM public.calificaciones ca
 WHERE ca.negocio_id = p_negocio AND ca.creado_en >= v_desde)::bigint
 FROM public.reservas re JOIN public.ofertas o ON o.id = re.oferta_id
 WHERE o.negocio_id = p_negocio AND re.solicitada_en >= v_desde;
 END;
$$;
REVOKE ALL ON FUNCTION public.cifras_mi_negocio(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cifras_mi_negocio(uuid, integer) TO authenticated;
