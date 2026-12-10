-- Vitrina: las ofertas siguen a la vista después de la recogida (sin poder reservar),
-- para que la portada se vea llena. Solo salen de la vitrina si alguien las retira.
-- Además, el admin puede reactivar una oferta: crea la del día con el mismo contenido.

-- 1. Retirada de la vitrina (cerrar a mano o quitarla desde el admin).
ALTER TABLE public.ofertas ADD COLUMN retirada_en timestamptz;
COMMENT ON COLUMN public.ofertas.retirada_en IS
  'Cuándo se quitó de la vitrina pública. NULL = la oferta se sigue mostrando después de la recogida, sin poder reservar.';

-- Las cerradas a mano antes de esta migración no tienen forma de distinguirse de las vencidas:
-- quedan en la vitrina y el admin las puede quitar.

-- 2. Lectura pública: activas, agotadas y cerradas no retiradas (antes solo las vigentes).
--    Reservar sigue exigiendo estado activa y ventana abierta (solicitar_reserva).
DROP POLICY ofertas_lectura_publica ON public.ofertas;
CREATE POLICY ofertas_lectura_publica ON public.ofertas FOR SELECT TO anon, authenticated
 USING (NOT es_prueba AND retirada_en IS NULL AND estado IN ('activa', 'agotada', 'cerrada')
 AND EXISTS (SELECT 1 FROM public.negocios n WHERE n.id = negocio_id AND n.activo AND NOT n.es_prueba));

CREATE INDEX ofertas_vitrina_idx ON public.ofertas(recogida_hasta DESC)
  WHERE retirada_en IS NULL AND NOT es_prueba;

-- 3. Reactivar (solo admin): copia la oferta con recogida hoy (hora de Colombia) y la retira de la vitrina.
CREATE FUNCTION public.reactivar_oferta(p_oferta_id uuid, p_desde time, p_hasta time, p_cupos integer)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_ahora timestamptz := clock_timestamp();
  v_hoy date := (v_ahora AT TIME ZONE 'America/Bogota')::date;
  v_o public.ofertas;
  v_desde timestamptz;
  v_hasta timestamptz;
  v_nueva uuid;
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

  INSERT INTO public.ofertas (
    negocio_id, tipo, formato, tamano, lleva, paga, titulo, contenido, categoria, foto_url,
    precio_habitual, precio_final, cupos_total, cupos_disponibles,
    recogida_desde, recogida_hasta, tiempo_preparacion_min, elaborado_en,
    estado, publicada_por, es_prueba
  ) VALUES (
    v_o.negocio_id, v_o.tipo, v_o.formato, v_o.tamano, v_o.lleva, v_o.paga, v_o.titulo, v_o.contenido,
    v_o.categoria, v_o.foto_url,
    v_o.precio_habitual, v_o.precio_final, p_cupos, p_cupos,
    v_desde, v_hasta, v_o.tiempo_preparacion_min,
    CASE WHEN v_o.elaborado_en IS NULL THEN NULL
         ELSE least(v_o.elaborado_en + (v_desde - v_o.recogida_desde), v_hasta) END,
    'activa', auth.uid(), v_o.es_prueba
  ) RETURNING id INTO v_nueva;

  -- La original sale de la vitrina: la nueva ocupa su lugar.
  UPDATE public.ofertas
  SET retirada_en = v_ahora,
      estado = CASE WHEN estado IN ('activa', 'agotada') THEN 'cerrada' ELSE estado END
  WHERE id = v_o.id;

  RETURN v_nueva;
END;
$$;
REVOKE ALL ON FUNCTION public.reactivar_oferta(uuid, time, time, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reactivar_oferta(uuid, time, time, integer) TO authenticated, service_role;
COMMENT ON FUNCTION public.reactivar_oferta(uuid, time, time, integer) IS
  'Admin: publica de nuevo una oferta cerrada o agotada con recogida hoy (America/Bogota) y retira la original de la vitrina. Respeta el plan del negocio.';
