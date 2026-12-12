-- Reactivaciones con historial y edición de ofertas por el admin.
--
-- 1. Cada reactivación sigue creando una fila nueva (las reservas y los cupos de cada día
--    quedan separados), pero todas apuntan a la oferta original con `oferta_origen_id`.
--    El admin ve el combo una sola vez y el conteo sale de `oferta_reactivaciones`.
-- 2. `editar_oferta_admin`: el equipo Salvori cambia título, descripción, foto y precios de
--    cualquier oferta (vigente o ya cerrada). Las reservas hechas conservan su precio.

-- 1. Enlace a la oferta original ------------------------------------------------------
ALTER TABLE public.ofertas
  ADD COLUMN oferta_origen_id uuid REFERENCES public.ofertas (id) ON DELETE SET NULL;
CREATE INDEX ofertas_origen_idx ON public.ofertas (oferta_origen_id) WHERE oferta_origen_id IS NOT NULL;
COMMENT ON COLUMN public.ofertas.oferta_origen_id IS
  'Oferta original de la que esta es una reactivación (null = es la original).';

CREATE TABLE public.oferta_reactivaciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  oferta_origen_id uuid NOT NULL REFERENCES public.ofertas (id) ON DELETE CASCADE,
  oferta_anterior_id uuid REFERENCES public.ofertas (id) ON DELETE SET NULL,
  oferta_nueva_id uuid REFERENCES public.ofertas (id) ON DELETE SET NULL,
  negocio_id uuid NOT NULL REFERENCES public.negocios (id) ON DELETE CASCADE,
  reactivada_por uuid REFERENCES auth.users (id) ON DELETE SET NULL,
  reactivada_en timestamptz NOT NULL DEFAULT now(),
  recogida_desde timestamptz,
  recogida_hasta timestamptz,
  cupos integer
);
CREATE INDEX oferta_reactivaciones_origen_idx ON public.oferta_reactivaciones (oferta_origen_id);
CREATE INDEX oferta_reactivaciones_negocio_idx ON public.oferta_reactivaciones (negocio_id, reactivada_en DESC);
ALTER TABLE public.oferta_reactivaciones ENABLE ROW LEVEL SECURITY;
CREATE POLICY oferta_reactivaciones_admin ON public.oferta_reactivaciones FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
REVOKE ALL ON public.oferta_reactivaciones FROM anon;
GRANT SELECT ON public.oferta_reactivaciones TO authenticated;
GRANT ALL ON public.oferta_reactivaciones TO service_role;
COMMENT ON TABLE public.oferta_reactivaciones IS
  'Historial: una fila por cada vez que el admin reactiva una oferta. Solo lectura para el admin.';

-- Reactivaciones hechas antes de esta migración: la copia la creó un admin en el mismo
-- instante en que se retiró la original (mismo negocio y título).
WITH pares AS (
  SELECT DISTINCT ON (nueva.id) nueva.id AS nueva_id, vieja.id AS vieja_id, nueva.negocio_id,
         nueva.publicada_por, nueva.creado_en, nueva.recogida_desde, nueva.recogida_hasta, nueva.cupos_total
  FROM public.ofertas nueva
  JOIN public.ofertas vieja
    ON vieja.negocio_id = nueva.negocio_id
   AND lower(btrim(vieja.titulo)) = lower(btrim(nueva.titulo))
   AND vieja.id <> nueva.id
   AND vieja.retirada_en IS NOT NULL
   AND vieja.creado_en < nueva.creado_en
   AND abs(extract(epoch FROM (vieja.retirada_en - nueva.creado_en))) < 5
  WHERE public.has_role(nueva.publicada_por, 'admin')
  ORDER BY nueva.id, vieja.creado_en DESC
)
INSERT INTO public.oferta_reactivaciones
  (oferta_origen_id, oferta_anterior_id, oferta_nueva_id, negocio_id, reactivada_por, reactivada_en, recogida_desde, recogida_hasta, cupos)
SELECT vieja_id, vieja_id, nueva_id, negocio_id, publicada_por, creado_en, recogida_desde, recogida_hasta, cupos_total FROM pares;

-- Las cadenas (A → B → C) apuntan todas a la primera (A).
WITH RECURSIVE cadena AS (
  SELECT r.oferta_nueva_id AS oferta, r.oferta_anterior_id AS origen
  FROM public.oferta_reactivaciones r
  UNION ALL
  SELECT c.oferta, r.oferta_anterior_id
  FROM cadena c JOIN public.oferta_reactivaciones r ON r.oferta_nueva_id = c.origen
),
raiz AS (
  SELECT c.oferta, c.origen FROM cadena c
  WHERE NOT EXISTS (SELECT 1 FROM public.oferta_reactivaciones r WHERE r.oferta_nueva_id = c.origen)
)
UPDATE public.ofertas o SET oferta_origen_id = raiz.origen FROM raiz WHERE o.id = raiz.oferta;
UPDATE public.oferta_reactivaciones r SET oferta_origen_id = o.oferta_origen_id
FROM public.ofertas o WHERE o.id = r.oferta_nueva_id AND o.oferta_origen_id IS NOT NULL;

-- 2. reactivar_oferta: igual que antes, más el enlace y el historial -----------------
CREATE OR REPLACE FUNCTION public.reactivar_oferta(p_oferta_id uuid, p_desde time, p_hasta time, p_cupos integer)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_ahora timestamptz := clock_timestamp();
  v_hoy date := (v_ahora AT TIME ZONE 'America/Bogota')::date;
  v_o public.ofertas;
  v_desde timestamptz;
  v_hasta timestamptz;
  v_nueva uuid;
  v_origen uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Solo el equipo Salvori puede reactivar ofertas.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_o FROM public.ofertas WHERE id = p_oferta_id FOR UPDATE;
  IF v_o.id IS NULL THEN
    RAISE EXCEPTION 'No encontramos esa oferta.' USING ERRCODE = 'P0002';
  END IF;
  IF v_o.estado = 'activa' AND v_o.recogida_hasta > v_ahora AND v_o.cupos_disponibles > 0 THEN
    RAISE EXCEPTION 'Esta oferta ya está activa.' USING ERRCODE = 'P0001';
  END IF;
  IF p_cupos IS NULL OR p_cupos < 1 OR p_cupos > 999 THEN
    RAISE EXCEPTION 'La cantidad debe estar entre 1 y 999.' USING ERRCODE = '22023';
  END IF;

  v_desde := (v_hoy + p_desde) AT TIME ZONE 'America/Bogota';
  v_hasta := (v_hoy + p_hasta) AT TIME ZONE 'America/Bogota';
  IF v_hasta <= v_desde THEN
    RAISE EXCEPTION 'La hora «Hasta» debe ser después de «Desde».' USING ERRCODE = '22023';
  END IF;
  IF v_hasta <= v_ahora THEN
    RAISE EXCEPTION 'Ese horario de recogida ya pasó hoy.' USING ERRCODE = '22023';
  END IF;

  v_origen := coalesce(v_o.oferta_origen_id, v_o.id);

  INSERT INTO public.ofertas (
    negocio_id, tipo, formato, tamano, lleva, paga, titulo, contenido, categoria, foto_url,
    precio_habitual, precio_final, cupos_total, cupos_disponibles,
    recogida_desde, recogida_hasta, tiempo_preparacion_min, elaborado_en,
    estado, publicada_por, es_prueba, oferta_origen_id
  ) VALUES (
    v_o.negocio_id, v_o.tipo, v_o.formato, v_o.tamano, v_o.lleva, v_o.paga, v_o.titulo, v_o.contenido,
    v_o.categoria, v_o.foto_url,
    v_o.precio_habitual, v_o.precio_final, p_cupos, p_cupos,
    v_desde, v_hasta, v_o.tiempo_preparacion_min,
    CASE WHEN v_o.elaborado_en IS NULL THEN NULL
         ELSE least(v_o.elaborado_en + (v_desde - v_o.recogida_desde), v_hasta) END,
    'activa', auth.uid(), v_o.es_prueba, v_origen
  ) RETURNING id INTO v_nueva;

  -- La anterior sale de la vitrina: la nueva ocupa su lugar.
  UPDATE public.ofertas
  SET retirada_en = v_ahora,
      estado = CASE WHEN estado IN ('activa', 'agotada') THEN 'cerrada' ELSE estado END
  WHERE id = v_o.id;

  INSERT INTO public.oferta_reactivaciones
    (oferta_origen_id, oferta_anterior_id, oferta_nueva_id, negocio_id, reactivada_por, reactivada_en, recogida_desde, recogida_hasta, cupos)
  VALUES (v_origen, v_o.id, v_nueva, v_o.negocio_id, auth.uid(), v_ahora, v_desde, v_hasta, p_cupos);

  RETURN v_nueva;
END;
$$;
COMMENT ON FUNCTION public.reactivar_oferta(uuid, time, time, integer) IS
  'Admin: publica de nuevo una oferta con recogida hoy (America/Bogota), retira la anterior de la vitrina y deja la reactivación en oferta_reactivaciones. Respeta el plan del negocio.';

-- 3. Edición por el admin -----------------------------------------------------------
CREATE FUNCTION public.editar_oferta_admin(
  p_oferta_id uuid,
  p_titulo text,
  p_contenido text,
  p_foto_url text,
  p_precio_habitual integer,
  p_precio_final integer
) RETURNS public.ofertas
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_o public.ofertas;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Solo el equipo Salvori puede editar ofertas de otros negocios.' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_o FROM public.ofertas WHERE id = p_oferta_id FOR UPDATE;
  IF v_o.id IS NULL THEN
    RAISE EXCEPTION 'No encontramos esa oferta.' USING ERRCODE = 'P0002';
  END IF;
  IF length(btrim(coalesce(p_titulo, ''))) NOT BETWEEN 3 AND 80 THEN
    RAISE EXCEPTION 'El título debe tener entre 3 y 80 caracteres.' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(p_contenido, ''))) NOT BETWEEN 5 AND 500 THEN
    RAISE EXCEPTION 'Describe qué recibe el comprador (5 a 500 caracteres).' USING ERRCODE = '22023';
  END IF;
  IF p_foto_url IS NULL OR split_part(p_foto_url, '/', 1) <> v_o.negocio_id::text THEN
    RAISE EXCEPTION 'La foto no corresponde a este negocio.' USING ERRCODE = '22023';
  END IF;
  IF p_precio_habitual IS NULL OR p_precio_habitual < 500 THEN
    RAISE EXCEPTION 'Revisa el precio habitual.' USING ERRCODE = '22023';
  END IF;
  IF p_precio_final IS NULL OR p_precio_final < 100 OR p_precio_final >= p_precio_habitual THEN
    RAISE EXCEPTION 'El precio Salvori debe ser menor que el habitual.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.ofertas SET
    titulo = btrim(p_titulo),
    contenido = btrim(p_contenido),
    foto_url = p_foto_url,
    precio_habitual = p_precio_habitual,
    precio_final = p_precio_final
  WHERE id = p_oferta_id
  RETURNING * INTO v_o;
  RETURN v_o;
END;
$$;
REVOKE ALL ON FUNCTION public.editar_oferta_admin(uuid, text, text, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.editar_oferta_admin(uuid, text, text, text, integer, integer) TO authenticated, service_role;
COMMENT ON FUNCTION public.editar_oferta_admin(uuid, text, text, text, integer, integer) IS
  'Admin: cambia título, descripción, foto y precios de cualquier oferta. Las reservas hechas conservan su precio.';
