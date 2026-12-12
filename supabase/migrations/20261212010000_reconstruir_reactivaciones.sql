-- La reconstrucción de 20261212000000 no encontró nada: has_role() devuelve false
-- cuando no hay auth.uid() (como al correr una migración). Se repite mirando
-- user_roles directamente. No duplica: omite las copias que ya están en el historial.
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
  WHERE EXISTS (SELECT 1 FROM public.user_roles u WHERE u.user_id = nueva.publicada_por AND u.role = 'admin')
    AND NOT EXISTS (SELECT 1 FROM public.oferta_reactivaciones r WHERE r.oferta_nueva_id = nueva.id)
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
UPDATE public.ofertas o SET oferta_origen_id = raiz.origen
FROM raiz WHERE o.id = raiz.oferta AND o.oferta_origen_id IS DISTINCT FROM raiz.origen;
UPDATE public.oferta_reactivaciones r SET oferta_origen_id = o.oferta_origen_id
FROM public.ofertas o
WHERE o.id = r.oferta_nueva_id AND o.oferta_origen_id IS NOT NULL AND r.oferta_origen_id <> o.oferta_origen_id;
