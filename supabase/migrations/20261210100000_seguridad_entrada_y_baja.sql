-- P5 · Seguridad
-- 1. Límite de intentos en /entrar (enlace mágico y contraseña), además de los límites de Supabase Auth.
-- 2. Baja de cuenta del comprador (Ley 1581 de 2012): al borrar el usuario, sus reservas y
--    calificaciones quedan anonimizadas (comprador_id = NULL) para que el negocio conserve sus cifras.

-- ---------------------------------------------------------------------------
-- 1. Intentos de entrada
-- ---------------------------------------------------------------------------
-- clave = SHA-256 (hex) del correo en minúsculas o de la IP. Nunca se guarda el dato en claro.
CREATE TABLE public.intentos_entrada (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo text NOT NULL CHECK (tipo IN ('enlace_correo', 'enlace_ip', 'clave_correo', 'clave_ip')),
  clave text NOT NULL CHECK (clave ~ '^[0-9a-f]{64}$'),
  creado_en timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.intentos_entrada IS
  'Intentos en /entrar para limitar abusos. clave = SHA-256 del correo o de la IP. Solo service_role, por intento_entrada().';
CREATE INDEX intentos_entrada_tipo_clave_idx ON public.intentos_entrada (tipo, clave, creado_en DESC);

-- RLS sin políticas: nadie con anon o authenticated puede leer ni escribir.
ALTER TABLE public.intentos_entrada ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.intentos_entrada FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.intentos_entrada TO service_role;

-- Cuenta los intentos de (tipo, clave) en la ventana y, si hay cupo y p_registrar, registra uno.
--  · permitido = false cuando ya hay p_max o más en la ventana (y entonces no registra).
--  · espera_seg = segundos hasta que vuelva a haber cupo. Con p_bloqueo_seg, el bloqueo dura
--    eso desde el último intento; sin él, hasta que el intento más viejo que cuenta salga de la ventana.
--  · intentos = cuántos hay en la ventana después de la llamada.
CREATE FUNCTION public.intento_entrada(
  p_tipo text,
  p_clave text,
  p_max integer,
  p_ventana_seg integer,
  p_registrar boolean DEFAULT true,
  p_bloqueo_seg integer DEFAULT NULL
) RETURNS TABLE (permitido boolean, espera_seg integer, intentos integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_desde timestamptz := now() - make_interval(secs => p_ventana_seg);
  v_n integer;
  v_hasta timestamptz;
BEGIN
  IF p_max < 1 OR p_ventana_seg < 1 THEN
    RAISE EXCEPTION 'Límite inválido.' USING ERRCODE = '22023';
  END IF;
  -- Serializa las llamadas de la misma clave para que dos peticiones simultáneas no se salten el límite.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_tipo || ':' || p_clave, 0));

  SELECT count(*) INTO v_n FROM public.intentos_entrada i
   WHERE i.tipo = p_tipo AND i.clave = p_clave AND i.creado_en > v_desde;

  IF v_n >= p_max THEN
    IF p_bloqueo_seg IS NOT NULL THEN
      SELECT max(i.creado_en) + make_interval(secs => p_bloqueo_seg) INTO v_hasta FROM public.intentos_entrada i
       WHERE i.tipo = p_tipo AND i.clave = p_clave AND i.creado_en > v_desde;
    ELSE
      -- El p_max-ésimo más reciente: cuando salga de la ventana quedará un cupo libre.
      SELECT i.creado_en + make_interval(secs => p_ventana_seg) INTO v_hasta FROM public.intentos_entrada i
       WHERE i.tipo = p_tipo AND i.clave = p_clave AND i.creado_en > v_desde
       ORDER BY i.creado_en DESC OFFSET p_max - 1 LIMIT 1;
    END IF;
    IF v_hasta > now() THEN
      RETURN QUERY SELECT false, greatest(1, ceil(extract(epoch FROM v_hasta - now()))::integer), v_n;
      RETURN;
    END IF;
  END IF;

  IF p_registrar THEN
    INSERT INTO public.intentos_entrada (tipo, clave) VALUES (p_tipo, p_clave);
    v_n := v_n + 1;
  END IF;
  RETURN QUERY SELECT true, 0, v_n;
END;
$$;
REVOKE ALL ON FUNCTION public.intento_entrada(text, text, integer, integer, boolean, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.intento_entrada(text, text, integer, integer, boolean, integer) TO service_role;

-- Un acierto con contraseña limpia los fallos de ese correo.
CREATE FUNCTION public.limpiar_intentos_entrada(p_tipo text, p_clave text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  DELETE FROM public.intentos_entrada WHERE tipo = p_tipo AND clave = p_clave;
$$;
REVOKE ALL ON FUNCTION public.limpiar_intentos_entrada(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.limpiar_intentos_entrada(text, text) TO service_role;

-- Limpieza diaria: lo mayor a un día no sirve para ningún límite.
SELECT cron.schedule(
  'salvori-limpiar-intentos-entrada',
  '20 8 * * *',
  $$DELETE FROM public.intentos_entrada WHERE creado_en < now() - interval '1 day';$$
);

-- ---------------------------------------------------------------------------
-- 2. Baja de cuenta del comprador
-- ---------------------------------------------------------------------------
-- reservas y calificaciones no tienen FK a auth.users: al borrar el usuario quedaría su id suelto.
-- Se permite NULL para anonimizarlas sin perder las cifras del negocio. Las políticas comparan
-- comprador_id = auth.uid(), así que una fila anónima no la ve ningún comprador.
ALTER TABLE public.reservas ALTER COLUMN comprador_id DROP NOT NULL;
ALTER TABLE public.calificaciones ALTER COLUMN comprador_id DROP NOT NULL;
COMMENT ON COLUMN public.reservas.comprador_id IS 'NULL = el comprador eliminó su cuenta (reserva anonimizada).';
COMMENT ON COLUMN public.calificaciones.comprador_id IS 'NULL = el comprador eliminó su cuenta (calificación anonimizada).';

-- La validación de calificaciones no debe impedir la anonimización (UPDATE a NULL).
CREATE OR REPLACE FUNCTION public.validar_calificacion() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
 BEGIN
 IF TG_OP = 'UPDATE' AND NEW.comprador_id IS NULL AND OLD.comprador_id IS NOT NULL
    AND NEW.reserva_id = OLD.reserva_id AND NEW.negocio_id = OLD.negocio_id THEN
   RETURN NEW;
 END IF;
 IF NOT EXISTS (SELECT 1 FROM public.reservas r JOIN public.ofertas o ON o.id = r.oferta_id
 WHERE r.id = NEW.reserva_id AND r.comprador_id = NEW.comprador_id AND r.estado = 'entregada' AND o.negocio_id = NEW.negocio_id) THEN
 RAISE EXCEPTION 'Solo puedes calificar tus reservas entregadas en ese negocio.' USING ERRCODE = '23514'; END IF;
 RETURN NEW;
 END;
$$;

-- ¿Puede este usuario borrar su cuenta desde /perfil?
--  'ok' | 'equipo' (negocio o admin: lo hace el equipo) | 'reservas_en_curso' (solicitada, confirmada o lista).
CREATE FUNCTION public.verificar_baja_cuenta(p_uid uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_uid AND role IN ('negocio', 'admin'))
      OR EXISTS (SELECT 1 FROM public.negocio_miembros WHERE user_id = p_uid) THEN 'equipo'
    WHEN EXISTS (SELECT 1 FROM public.reservas WHERE comprador_id = p_uid AND estado IN ('solicitada', 'confirmada', 'lista')) THEN 'reservas_en_curso'
    ELSE 'ok'
  END;
$$;
REVOKE ALL ON FUNCTION public.verificar_baja_cuenta(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verificar_baja_cuenta(uuid) TO service_role;

-- Al borrar el usuario (desde /perfil o desde el panel de Supabase) se anonimiza lo que no se borra
-- en cascada. user_roles, direcciones_comprador e interesados ya caen con ON DELETE CASCADE.
-- Las observaciones son texto libre del comprador: se vacían.
CREATE FUNCTION public.anonimizar_comprador_borrado() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE public.calificaciones SET comprador_id = NULL WHERE comprador_id = OLD.id;
  UPDATE public.reservas SET comprador_id = NULL, observaciones = '' WHERE comprador_id = OLD.id;
  RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION public.anonimizar_comprador_borrado() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER salvori_anonimizar_comprador BEFORE DELETE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.anonimizar_comprador_borrado();
