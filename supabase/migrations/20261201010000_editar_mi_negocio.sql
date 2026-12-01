-- El negocio edita sus propios datos desde su panel (antes solo el admin).
-- No puede cambiar «activo», «es_prueba» ni el slug (está en enlaces compartidos).

CREATE OR REPLACE FUNCTION public.editar_mi_negocio(
  p_negocio_id uuid,
  p_nombre text,
  p_categoria public.categoria,
  p_descripcion text,
  p_direccion text,
  p_lat double precision,
  p_lng double precision,
  p_horario jsonb,
  p_telefono text
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.es_miembro_negocio(p_negocio_id) THEN
    RAISE EXCEPTION 'No tienes acceso a este negocio.' USING ERRCODE = '42501';
  END IF;
  IF length(btrim(coalesce(p_nombre, ''))) NOT BETWEEN 2 AND 80 THEN
    RAISE EXCEPTION 'Escribe el nombre del negocio.' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(p_direccion, ''))) NOT BETWEEN 3 AND 160 THEN
    RAISE EXCEPTION 'Escribe la dirección.' USING ERRCODE = '22023';
  END IF;
  IF p_lat IS NULL OR p_lng IS NULL OR abs(p_lat) > 90 OR abs(p_lng) > 180 THEN
    RAISE EXCEPTION 'Ubicación no válida.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.negocios SET
    nombre = btrim(p_nombre),
    categoria = p_categoria,
    descripcion = left(btrim(coalesce(p_descripcion, '')), 300),
    direccion = btrim(p_direccion),
    lat = p_lat,
    lng = p_lng,
    horario = coalesce(p_horario, '{}'::jsonb),
    telefono_whatsapp = nullif(btrim(coalesce(p_telefono, '')), '')
  WHERE id = p_negocio_id;
END;
$$;
REVOKE ALL ON FUNCTION public.editar_mi_negocio(uuid, text, public.categoria, text, text, double precision, double precision, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.editar_mi_negocio(uuid, text, public.categoria, text, text, double precision, double precision, jsonb, text) TO authenticated;
