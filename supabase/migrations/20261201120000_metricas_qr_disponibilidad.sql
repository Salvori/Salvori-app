-- Cierre de la cotización COT-IL-2026-001:
-- 1) visitas a la ficha del negocio por canal (QR, volante, redes) para medir el kit físico y la pauta;
-- 2) métricas transaccionales por negocio para /admin (y su CSV);
-- 3) chequeos de disponibilidad (uptime) que escribe el flujo de GitHub Actions «disponibilidad».

-- ---------------------------------------------------------------- visitas por canal
CREATE TABLE public.visitas_negocio (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 negocio_id uuid NOT NULL REFERENCES public.negocios(id) ON DELETE CASCADE,
 canal text NOT NULL DEFAULT 'directo' CHECK (canal IN ('directo', 'qr', 'volante', 'ig', 'fb', 'wa', 'tiktok')),
 creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX visitas_negocio_fecha_idx ON public.visitas_negocio(negocio_id, creado_en DESC);
ALTER TABLE public.visitas_negocio ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.visitas_negocio FROM anon, authenticated;
GRANT SELECT ON public.visitas_negocio TO authenticated;
GRANT ALL ON public.visitas_negocio TO service_role;
CREATE POLICY visitas_ver ON public.visitas_negocio FOR SELECT TO authenticated
 USING (public.has_role(auth.uid(), 'admin') OR public.es_miembro_negocio(negocio_id));

-- Cualquiera que abra /n/<slug> registra una visita; solo cuenta para negocios activos y reales.
CREATE FUNCTION public.registrar_visita_negocio(p_slug text, p_canal text DEFAULT 'directo') RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
 DECLARE v_negocio uuid; v_canal text := coalesce(p_canal, 'directo');
 BEGIN
 IF v_canal NOT IN ('directo', 'qr', 'volante', 'ig', 'fb', 'wa', 'tiktok') THEN v_canal := 'directo'; END IF;
 SELECT n.id INTO v_negocio FROM public.negocios n WHERE n.slug = p_slug AND n.activo AND NOT n.es_prueba;
 IF v_negocio IS NULL THEN RETURN; END IF;
 INSERT INTO public.visitas_negocio(negocio_id, canal) VALUES (v_negocio, v_canal);
 END;
$$;
REVOKE ALL ON FUNCTION public.registrar_visita_negocio(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.registrar_visita_negocio(text, text) TO anon, authenticated;

-- ---------------------------------------------------------------- métricas por negocio (solo admin)
CREATE FUNCTION public.metricas_negocios(p_desde timestamptz DEFAULT NULL, p_hasta timestamptz DEFAULT now())
RETURNS TABLE (
 negocio_id uuid, nombre text, slug text, es_prueba boolean, activo boolean,
 visitas_ficha bigint, visitas_kit bigint, vistas_ofertas bigint,
 reservas bigint, confirmadas bigint, entregadas bigint, no_recogidas bigint, canceladas bigint, rechazadas bigint,
 unidades_entregadas bigint, ingresos bigint, ahorro_compradores bigint, reservas_kit bigint,
 calificacion_promedio numeric, calificaciones bigint
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
 #variable_conflict use_column
 BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
 RAISE EXCEPTION 'Solo el equipo Salvori puede ver las métricas.' USING ERRCODE = '42501';
 END IF;
 RETURN QUERY
 WITH v AS (
 SELECT vn.negocio_id AS id, count(*) AS total, count(*) FILTER (WHERE vn.canal IN ('qr', 'volante')) AS kit
 FROM public.visitas_negocio vn
 WHERE (p_desde IS NULL OR vn.creado_en >= p_desde) AND vn.creado_en < p_hasta
 GROUP BY vn.negocio_id
 ), e AS (
 SELECT ev.negocio_id AS id, count(*) AS total
 FROM public.eventos ev
 WHERE ev.tipo = 'view_item' AND (p_desde IS NULL OR ev.creado_en >= p_desde) AND ev.creado_en < p_hasta
 GROUP BY ev.negocio_id
 ), r AS (
 SELECT o.negocio_id AS id,
 count(*) AS total,
 count(*) FILTER (WHERE re.confirmada_en IS NOT NULL) AS conf,
 count(*) FILTER (WHERE re.estado = 'entregada') AS ent,
 count(*) FILTER (WHERE re.estado = 'no_recogida') AS noreco,
 count(*) FILTER (WHERE re.estado = 'cancelada') AS canc,
 count(*) FILTER (WHERE re.estado = 'rechazada') AS rech,
 coalesce(sum(re.cantidad) FILTER (WHERE re.estado = 'entregada'), 0) AS unidades,
 coalesce(sum(re.cantidad::bigint * re.precio_unitario) FILTER (WHERE re.estado = 'entregada'), 0) AS ingresos,
 coalesce(sum(re.cantidad::bigint * (re.precio_habitual_unitario - re.precio_unitario)) FILTER (WHERE re.estado = 'entregada'), 0) AS ahorro,
 count(*) FILTER (WHERE re.origen ~ '^(qr|volante):') AS kit
 FROM public.reservas re JOIN public.ofertas o ON o.id = re.oferta_id
 WHERE (p_desde IS NULL OR re.solicitada_en >= p_desde) AND re.solicitada_en < p_hasta
 GROUP BY o.negocio_id
 ), c AS (
 SELECT ca.negocio_id AS id, round(avg((ca.calidad + ca.aseo + ca.atencion) / 3.0), 2) AS prom, count(*) AS total
 FROM public.calificaciones ca
 WHERE (p_desde IS NULL OR ca.creado_en >= p_desde) AND ca.creado_en < p_hasta
 GROUP BY ca.negocio_id
 )
 SELECT n.id, n.nombre, n.slug, n.es_prueba, n.activo,
 coalesce(v.total, 0)::bigint, coalesce(v.kit, 0)::bigint, coalesce(e.total, 0)::bigint,
 coalesce(r.total, 0)::bigint, coalesce(r.conf, 0)::bigint, coalesce(r.ent, 0)::bigint, coalesce(r.noreco, 0)::bigint,
 coalesce(r.canc, 0)::bigint, coalesce(r.rech, 0)::bigint, coalesce(r.unidades, 0)::bigint,
 coalesce(r.ingresos, 0)::bigint, coalesce(r.ahorro, 0)::bigint, coalesce(r.kit, 0)::bigint,
 c.prom, coalesce(c.total, 0)::bigint
 FROM public.negocios n
 LEFT JOIN v ON v.id = n.id LEFT JOIN e ON e.id = n.id LEFT JOIN r ON r.id = n.id LEFT JOIN c ON c.id = n.id
 ORDER BY n.es_prueba, n.nombre;
 END;
$$;
REVOKE ALL ON FUNCTION public.metricas_negocios(timestamptz, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.metricas_negocios(timestamptz, timestamptz) TO authenticated;

-- ---------------------------------------------------------------- disponibilidad (uptime)
-- Cada 15 minutos GitHub Actions consulta https://salvori.co/api/salud y guarda el resultado aquí
-- con la service_role. El admin ve el resumen en /admin/cifras y descarga el detalle en CSV.
CREATE TABLE public.chequeos_disponibilidad (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 creado_en timestamptz NOT NULL DEFAULT now(),
 ok boolean NOT NULL,
 codigo integer CHECK (codigo IS NULL OR codigo BETWEEN 0 AND 999),
 ms integer CHECK (ms IS NULL OR ms >= 0),
 detalle text CHECK (detalle IS NULL OR length(detalle) <= 200)
);
CREATE INDEX chequeos_disponibilidad_fecha_idx ON public.chequeos_disponibilidad(creado_en DESC);
ALTER TABLE public.chequeos_disponibilidad ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.chequeos_disponibilidad FROM anon, authenticated;
GRANT SELECT ON public.chequeos_disponibilidad TO authenticated;
GRANT ALL ON public.chequeos_disponibilidad TO service_role;
CREATE POLICY chequeos_ver_admin ON public.chequeos_disponibilidad FOR SELECT TO authenticated
 USING (public.has_role(auth.uid(), 'admin'));

CREATE FUNCTION public.resumen_disponibilidad(p_desde timestamptz DEFAULT NULL)
RETURNS TABLE (chequeos bigint, exitosos bigint, porcentaje numeric, ms_promedio integer, ultima_falla timestamptz, ultimo_chequeo timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
 BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN
 RAISE EXCEPTION 'Solo el equipo Salvori puede ver la disponibilidad.' USING ERRCODE = '42501';
 END IF;
 RETURN QUERY
 SELECT count(*)::bigint,
 count(*) FILTER (WHERE ch.ok)::bigint,
 CASE WHEN count(*) = 0 THEN NULL ELSE round(100.0 * count(*) FILTER (WHERE ch.ok) / count(*), 2) END,
 round(avg(ch.ms) FILTER (WHERE ch.ok))::integer,
 max(ch.creado_en) FILTER (WHERE NOT ch.ok),
 max(ch.creado_en)
 FROM public.chequeos_disponibilidad ch
 WHERE p_desde IS NULL OR ch.creado_en >= p_desde;
 END;
$$;
REVOKE ALL ON FUNCTION public.resumen_disponibilidad(timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.resumen_disponibilidad(timestamptz) TO authenticated;
