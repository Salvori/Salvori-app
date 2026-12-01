-- El admin puede eliminar un negocio que nunca tuvo movimiento real.
-- Si tiene reservas, calificaciones o pagos, no se borra (es historia del piloto): se desactiva desde su ficha.
-- Devuelve los user_id que lo operaban, para que el servidor les quite el rol «negocio» si ya no operan otro.

CREATE OR REPLACE FUNCTION public.eliminar_negocio(p_negocio_id uuid)
RETURNS uuid[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_miembros uuid[];
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Solo el equipo Salvori puede eliminar negocios.' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM negocios WHERE id = p_negocio_id) THEN
    RAISE EXCEPTION 'El negocio no existe.' USING ERRCODE = 'P0002';
  END IF;
  IF EXISTS (SELECT 1 FROM reservas r JOIN ofertas o ON o.id = r.oferta_id WHERE o.negocio_id = p_negocio_id)
     OR EXISTS (SELECT 1 FROM calificaciones WHERE negocio_id = p_negocio_id)
     OR EXISTS (SELECT 1 FROM pagos_mensualidad WHERE negocio_id = p_negocio_id) THEN
    RAISE EXCEPTION 'Este negocio ya tiene reservas o pagos: desactívalo en lugar de eliminarlo.' USING ERRCODE = 'P0001';
  END IF;

  SELECT coalesce(array_agg(user_id), '{}') INTO v_miembros FROM negocio_miembros WHERE negocio_id = p_negocio_id;

  DELETE FROM eventos WHERE negocio_id = p_negocio_id;
  DELETE FROM oferta_programacion WHERE negocio_id = p_negocio_id;
  DELETE FROM ofertas WHERE negocio_id = p_negocio_id;
  DELETE FROM negocio_miembros WHERE negocio_id = p_negocio_id;
  DELETE FROM negocios WHERE id = p_negocio_id;

  RETURN v_miembros;
END;
$$;

REVOKE ALL ON FUNCTION public.eliminar_negocio(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.eliminar_negocio(uuid) TO authenticated;
