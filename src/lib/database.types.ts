export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      calificaciones: {
        Row: {
          aseo: number
          atencion: number
          calidad: number
          comentario: string
          comprador_id: string | null
          creado_en: string
          id: string
          negocio_id: string
          reserva_id: string
        }
        ComputedFields: never
        Insert: {
          aseo: number
          atencion: number
          calidad: number
          comentario?: string
          comprador_id?: string | null
          creado_en?: string
          id?: string
          negocio_id: string
          reserva_id: string
        }
        Update: {
          aseo?: number
          atencion?: number
          calidad?: number
          comentario?: string
          comprador_id?: string | null
          creado_en?: string
          id?: string
          negocio_id?: string
          reserva_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "calificaciones_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "calificaciones_reserva_id_fkey"
            columns: ["reserva_id"]
            isOneToOne: true
            referencedRelation: "reservas"
            referencedColumns: ["id"]
          },
        ]
      }
      chequeos_disponibilidad: {
        Row: {
          codigo: number | null
          creado_en: string
          detalle: string | null
          id: number
          ms: number | null
          ok: boolean
        }
        ComputedFields: never
        Insert: {
          codigo?: number | null
          creado_en?: string
          detalle?: string | null
          id?: never
          ms?: number | null
          ok: boolean
        }
        Update: {
          codigo?: number | null
          creado_en?: string
          detalle?: string | null
          id?: never
          ms?: number | null
          ok?: boolean
        }
        Relationships: []
      }
      direcciones_comprador: {
        Row: {
          actualizado_en: string
          direccion: string
          lat: number
          lng: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          direccion: string
          lat: number
          lng: number
          user_id?: string
        }
        Update: {
          actualizado_en?: string
          direccion?: string
          lat?: number
          lng?: number
          user_id?: string
        }
        Relationships: []
      }
      eventos: {
        Row: {
          creado_en: string
          id: string
          negocio_id: string
          oferta_id: string
          origen: string
          tipo: Database["public"]["Enums"]["tipo_evento"]
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          id?: string
          negocio_id: string
          oferta_id: string
          origen?: string
          tipo: Database["public"]["Enums"]["tipo_evento"]
        }
        Update: {
          creado_en?: string
          id?: string
          negocio_id?: string
          oferta_id?: string
          origen?: string
          tipo?: Database["public"]["Enums"]["tipo_evento"]
        }
        Relationships: [
          {
            foreignKeyName: "eventos_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "eventos_oferta_id_fkey"
            columns: ["oferta_id"]
            isOneToOne: false
            referencedRelation: "ofertas"
            referencedColumns: ["id"]
          },
        ]
      }
      intentos_entrada: {
        Row: {
          clave: string
          creado_en: string
          id: number
          tipo: string
        }
        ComputedFields: never
        Insert: {
          clave: string
          creado_en?: string
          id?: never
          tipo: string
        }
        Update: {
          clave?: string
          creado_en?: string
          id?: never
          tipo?: string
        }
        Relationships: []
      }
      interesados: {
        Row: {
          autoriza_datos: boolean
          autorizado_en: string
          correo: string
          creado_en: string
          id: string
          lat: number
          lng: number
          origen_ubicacion: string
          radio_km: number
          token_baja: string
          ultimo_envio: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          autoriza_datos: boolean
          autorizado_en?: string
          correo: string
          creado_en?: string
          id?: string
          lat: number
          lng: number
          origen_ubicacion: string
          radio_km: number
          token_baja?: string
          ultimo_envio?: string | null
          user_id?: string | null
        }
        Update: {
          autoriza_datos?: boolean
          autorizado_en?: string
          correo?: string
          creado_en?: string
          id?: string
          lat?: number
          lng?: number
          origen_ubicacion?: string
          radio_km?: number
          token_baja?: string
          ultimo_envio?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      negocio_miembros: {
        Row: {
          creado_en: string
          negocio_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          negocio_id: string
          user_id: string
        }
        Update: {
          creado_en?: string
          negocio_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "negocio_miembros_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
      negocios: {
        Row: {
          activo: boolean
          categoria: Database["public"]["Enums"]["categoria"]
          creado_en: string
          descripcion: string
          direccion: string
          es_prueba: boolean
          foto_portada: string | null
          horario: NonNullable<Json>
          id: string
          lat: number
          lng: number
          logo_url: string | null
          nombre: string
          slug: string
          telefono_whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          categoria: Database["public"]["Enums"]["categoria"]
          creado_en?: string
          descripcion?: string
          direccion?: string
          es_prueba?: boolean
          foto_portada?: string | null
          horario?: NonNullable<Json>
          id?: string
          lat: number
          lng: number
          logo_url?: string | null
          nombre: string
          slug: string
          telefono_whatsapp?: string | null
        }
        Update: {
          activo?: boolean
          categoria?: Database["public"]["Enums"]["categoria"]
          creado_en?: string
          descripcion?: string
          direccion?: string
          es_prueba?: boolean
          foto_portada?: string | null
          horario?: NonNullable<Json>
          id?: string
          lat?: number
          lng?: number
          logo_url?: string | null
          nombre?: string
          slug?: string
          telefono_whatsapp?: string | null
        }
        Relationships: []
      }
      oferta_programacion: {
        Row: {
          activa: boolean
          creado_en: string
          dias_semana: number[]
          hora_publicacion: string
          id: string
          negocio_id: string
          plantilla_oferta_id: string
          ultima_publicacion: string | null
        }
        ComputedFields: never
        Insert: {
          activa?: boolean
          creado_en?: string
          dias_semana: number[]
          hora_publicacion: string
          id?: string
          negocio_id: string
          plantilla_oferta_id: string
          ultima_publicacion?: string | null
        }
        Update: {
          activa?: boolean
          creado_en?: string
          dias_semana?: number[]
          hora_publicacion?: string
          id?: string
          negocio_id?: string
          plantilla_oferta_id?: string
          ultima_publicacion?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "oferta_programacion_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oferta_programacion_plantilla_oferta_id_fkey"
            columns: ["plantilla_oferta_id"]
            isOneToOne: false
            referencedRelation: "ofertas"
            referencedColumns: ["id"]
          },
        ]
      }
      oferta_reactivaciones: {
        Row: {
          cupos: number | null
          id: string
          negocio_id: string
          oferta_anterior_id: string | null
          oferta_nueva_id: string | null
          oferta_origen_id: string
          reactivada_en: string
          reactivada_por: string | null
          recogida_desde: string | null
          recogida_hasta: string | null
        }
        ComputedFields: never
        Insert: {
          cupos?: number | null
          id?: string
          negocio_id: string
          oferta_anterior_id?: string | null
          oferta_nueva_id?: string | null
          oferta_origen_id: string
          reactivada_en?: string
          reactivada_por?: string | null
          recogida_desde?: string | null
          recogida_hasta?: string | null
        }
        Update: {
          cupos?: number | null
          id?: string
          negocio_id?: string
          oferta_anterior_id?: string | null
          oferta_nueva_id?: string | null
          oferta_origen_id?: string
          reactivada_en?: string
          reactivada_por?: string | null
          recogida_desde?: string | null
          recogida_hasta?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "oferta_reactivaciones_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oferta_reactivaciones_oferta_anterior_id_fkey"
            columns: ["oferta_anterior_id"]
            isOneToOne: false
            referencedRelation: "ofertas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oferta_reactivaciones_oferta_nueva_id_fkey"
            columns: ["oferta_nueva_id"]
            isOneToOne: false
            referencedRelation: "ofertas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "oferta_reactivaciones_oferta_origen_id_fkey"
            columns: ["oferta_origen_id"]
            isOneToOne: false
            referencedRelation: "ofertas"
            referencedColumns: ["id"]
          },
        ]
      }
      ofertas: {
        Row: {
          categoria: Database["public"]["Enums"]["categoria"]
          contenido: string
          creado_en: string
          cupos_disponibles: number
          cupos_total: number
          elaborado_en: string | null
          es_prueba: boolean
          estado: Database["public"]["Enums"]["estado_oferta"]
          formato: string
          foto_url: string
          id: string
          lleva: number | null
          negocio_id: string
          oferta_origen_id: string | null
          paga: number | null
          precio_final: number
          precio_habitual: number
          publicada_por: string | null
          recogida_desde: string
          recogida_hasta: string
          retirada_en: string | null
          tamano: string | null
          tiempo_preparacion_min: number | null
          tipo: Database["public"]["Enums"]["tipo_oferta"]
          titulo: string
        }
        ComputedFields: never
        Insert: {
          categoria: Database["public"]["Enums"]["categoria"]
          contenido: string
          creado_en?: string
          cupos_disponibles: number
          cupos_total: number
          elaborado_en?: string | null
          es_prueba?: boolean
          estado?: Database["public"]["Enums"]["estado_oferta"]
          formato?: string
          foto_url: string
          id?: string
          lleva?: number | null
          negocio_id: string
          oferta_origen_id?: string | null
          paga?: number | null
          precio_final: number
          precio_habitual: number
          publicada_por?: string | null
          recogida_desde: string
          recogida_hasta: string
          retirada_en?: string | null
          tamano?: string | null
          tiempo_preparacion_min?: number | null
          tipo: Database["public"]["Enums"]["tipo_oferta"]
          titulo: string
        }
        Update: {
          categoria?: Database["public"]["Enums"]["categoria"]
          contenido?: string
          creado_en?: string
          cupos_disponibles?: number
          cupos_total?: number
          elaborado_en?: string | null
          es_prueba?: boolean
          estado?: Database["public"]["Enums"]["estado_oferta"]
          formato?: string
          foto_url?: string
          id?: string
          lleva?: number | null
          negocio_id?: string
          oferta_origen_id?: string | null
          paga?: number | null
          precio_final?: number
          precio_habitual?: number
          publicada_por?: string | null
          recogida_desde?: string
          recogida_hasta?: string
          retirada_en?: string | null
          tamano?: string | null
          tiempo_preparacion_min?: number | null
          tipo?: Database["public"]["Enums"]["tipo_oferta"]
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "ofertas_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ofertas_oferta_origen_id_fkey"
            columns: ["oferta_origen_id"]
            isOneToOne: false
            referencedRelation: "ofertas"
            referencedColumns: ["id"]
          },
        ]
      }
      ofertas_avisadas: {
        Row: {
          enviados: number
          oferta_id: string
          procesada_en: string
        }
        ComputedFields: never
        Insert: {
          enviados?: number
          oferta_id: string
          procesada_en?: string
        }
        Update: {
          enviados?: number
          oferta_id?: string
          procesada_en?: string
        }
        Relationships: [
          {
            foreignKeyName: "ofertas_avisadas_oferta_id_fkey"
            columns: ["oferta_id"]
            isOneToOne: true
            referencedRelation: "ofertas"
            referencedColumns: ["id"]
          },
        ]
      }
      pagos_mensualidad: {
        Row: {
          creado_en: string
          id: string
          metodo: string
          negocio_id: string
          nota: string
          periodo_desde: string
          periodo_hasta: string
          plan_id: string
          registrado_por: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          creado_en?: string
          id?: string
          metodo: string
          negocio_id: string
          nota?: string
          periodo_desde: string
          periodo_hasta: string
          plan_id: string
          registrado_por?: string | null
          valor: number
        }
        Update: {
          creado_en?: string
          id?: string
          metodo?: string
          negocio_id?: string
          nota?: string
          periodo_desde?: string
          periodo_hasta?: string
          plan_id?: string
          registrado_por?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagos_mensualidad_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagos_mensualidad_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "planes"
            referencedColumns: ["id"]
          },
        ]
      }
      planes: {
        Row: {
          activo: boolean
          creado_en: string
          dias_prueba: number | null
          id: string
          max_ofertas_activas: number | null
          nombre: string
          orden: number
          precio_mensual: number
        }
        ComputedFields: never
        Insert: {
          activo?: boolean
          creado_en?: string
          dias_prueba?: number | null
          id?: string
          max_ofertas_activas?: number | null
          nombre: string
          orden?: number
          precio_mensual?: number
        }
        Update: {
          activo?: boolean
          creado_en?: string
          dias_prueba?: number | null
          id?: string
          max_ofertas_activas?: number | null
          nombre?: string
          orden?: number
          precio_mensual?: number
        }
        Relationships: []
      }
      reservas: {
        Row: {
          cancelada_en: string | null
          cantidad: number
          codigo: string | null
          comprador_id: string | null
          confirmada_en: string | null
          entregada_en: string | null
          estado: Database["public"]["Enums"]["estado_reserva"]
          id: string
          incumplida_por: string | null
          lista_en: string | null
          metodo_pago: Database["public"]["Enums"]["metodo_pago"] | null
          motivo_incumplimiento: string | null
          motivo_rechazo: string | null
          no_recogida_en: string | null
          observaciones: string
          oferta_id: string
          origen: string
          precio_habitual_unitario: number
          precio_unitario: number
          rechazada_en: string | null
          recogida_desde: string
          recogida_hasta: string
          solicitada_en: string
        }
        ComputedFields: never
        Insert: {
          cancelada_en?: string | null
          cantidad: number
          codigo?: string | null
          comprador_id?: string | null
          confirmada_en?: string | null
          entregada_en?: string | null
          estado?: Database["public"]["Enums"]["estado_reserva"]
          id?: string
          incumplida_por?: string | null
          lista_en?: string | null
          metodo_pago?: Database["public"]["Enums"]["metodo_pago"] | null
          motivo_incumplimiento?: string | null
          motivo_rechazo?: string | null
          no_recogida_en?: string | null
          observaciones?: string
          oferta_id: string
          origen?: string
          precio_habitual_unitario: number
          precio_unitario: number
          rechazada_en?: string | null
          recogida_desde: string
          recogida_hasta: string
          solicitada_en?: string
        }
        Update: {
          cancelada_en?: string | null
          cantidad?: number
          codigo?: string | null
          comprador_id?: string | null
          confirmada_en?: string | null
          entregada_en?: string | null
          estado?: Database["public"]["Enums"]["estado_reserva"]
          id?: string
          incumplida_por?: string | null
          lista_en?: string | null
          metodo_pago?: Database["public"]["Enums"]["metodo_pago"] | null
          motivo_incumplimiento?: string | null
          motivo_rechazo?: string | null
          no_recogida_en?: string | null
          observaciones?: string
          oferta_id?: string
          origen?: string
          precio_habitual_unitario?: number
          precio_unitario?: number
          rechazada_en?: string | null
          recogida_desde?: string
          recogida_hasta?: string
          solicitada_en?: string
        }
        Relationships: [
          {
            foreignKeyName: "reservas_oferta_id_fkey"
            columns: ["oferta_id"]
            isOneToOne: false
            referencedRelation: "ofertas"
            referencedColumns: ["id"]
          },
        ]
      }
      suscripciones: {
        Row: {
          actualizado_en: string
          estado: Database["public"]["Enums"]["estado_suscripcion"]
          inicia_en: string
          negocio_id: string
          plan_id: string
          vence_en: string
        }
        ComputedFields: never
        Insert: {
          actualizado_en?: string
          estado?: Database["public"]["Enums"]["estado_suscripcion"]
          inicia_en?: string
          negocio_id: string
          plan_id: string
          vence_en: string
        }
        Update: {
          actualizado_en?: string
          estado?: Database["public"]["Enums"]["estado_suscripcion"]
          inicia_en?: string
          negocio_id?: string
          plan_id?: string
          vence_en?: string
        }
        Relationships: [
          {
            foreignKeyName: "suscripciones_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: true
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suscripciones_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "planes"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      visitas_negocio: {
        Row: {
          canal: string
          creado_en: string
          id: number
          negocio_id: string
        }
        ComputedFields: never
        Insert: {
          canal?: string
          creado_en?: string
          id?: never
          negocio_id: string
        }
        Update: {
          canal?: string
          creado_en?: string
          id?: never
          negocio_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "visitas_negocio_negocio_id_fkey"
            columns: ["negocio_id"]
            isOneToOne: false
            referencedRelation: "negocios"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ahorro_comprador: { Args: { uid: string }; Returns: number }
      calcular_puntaje_comprador: {
        Args: { uid: string }
        Returns: {
          cerradas: number
          puntaje: number
        }[]
      }
      calificaciones_negocio: {
        Args: { negocio_id: string }
        Returns: {
          aseo: number
          atencion: number
          calidad: number
          comentario: string
          creado_en: string
        }[]
      }
      cambiar_estado_reserva: {
        Args: {
          datos?: Json
          nuevo_estado: Database["public"]["Enums"]["estado_reserva"]
          reserva_id: string
        }
        Returns: Json
      }
      cambiar_logo_negocio: {
        Args: { p_logo_url: string; p_negocio_id: string }
        Returns: undefined
      }
      cerrar_vencidas: { Args: Record<PropertyKey, never>; Returns: Json }
      cifras_mi_negocio: {
        Args: { p_dias?: number; p_negocio: string }
        Returns: {
          calificacion_promedio: number
          calificaciones: number
          entregadas: number
          no_recogidas: number
          reservas: number
          ventas: number
          visitas_ficha: number
          vistas_ofertas: number
        }[]
      }
      contacto_negocios_comprador: {
        Args: Record<PropertyKey, never>
        Returns: {
          negocio_id: string
          telefono_whatsapp: string
        }[]
      }
      dar_de_baja_interesado: { Args: { token: string }; Returns: boolean }
      editar_mi_negocio: {
        Args: {
          p_categoria: Database["public"]["Enums"]["categoria"]
          p_descripcion: string
          p_direccion: string
          p_horario: Json
          p_lat: number
          p_lng: number
          p_negocio_id: string
          p_nombre: string
          p_telefono: string
        }
        Returns: undefined
      }
      editar_oferta: {
        Args: {
          p_categoria: Database["public"]["Enums"]["categoria"]
          p_contenido: string
          p_cupos_total: number
          p_formato: string
          p_foto_url: string
          p_lleva?: number
          p_oferta_id: string
          p_paga?: number
          p_precio_final: number
          p_precio_habitual: number
          p_recogida_desde: string
          p_recogida_hasta: string
          p_tamano?: string
          p_tiempo_preparacion_min: number
          p_titulo: string
        }
        Returns: {
          categoria: Database["public"]["Enums"]["categoria"]
          contenido: string
          creado_en: string
          cupos_disponibles: number
          cupos_total: number
          elaborado_en: string | null
          es_prueba: boolean
          estado: Database["public"]["Enums"]["estado_oferta"]
          formato: string
          foto_url: string
          id: string
          lleva: number | null
          negocio_id: string
          oferta_origen_id: string | null
          paga: number | null
          precio_final: number
          precio_habitual: number
          publicada_por: string | null
          recogida_desde: string
          recogida_hasta: string
          retirada_en: string | null
          tamano: string | null
          tiempo_preparacion_min: number | null
          tipo: Database["public"]["Enums"]["tipo_oferta"]
          titulo: string
        }
        SetofOptions: {
          from: "*"
          to: "ofertas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      editar_oferta_admin: {
        Args: {
          p_contenido: string
          p_foto_url: string
          p_oferta_id: string
          p_precio_final: number
          p_precio_habitual: number
          p_titulo: string
        }
        Returns: {
          categoria: Database["public"]["Enums"]["categoria"]
          contenido: string
          creado_en: string
          cupos_disponibles: number
          cupos_total: number
          elaborado_en: string | null
          es_prueba: boolean
          estado: Database["public"]["Enums"]["estado_oferta"]
          formato: string
          foto_url: string
          id: string
          lleva: number | null
          negocio_id: string
          oferta_origen_id: string | null
          paga: number | null
          precio_final: number
          precio_habitual: number
          publicada_por: string | null
          recogida_desde: string
          recogida_hasta: string
          retirada_en: string | null
          tamano: string | null
          tiempo_preparacion_min: number | null
          tipo: Database["public"]["Enums"]["tipo_oferta"]
          titulo: string
        }
        SetofOptions: {
          from: "*"
          to: "ofertas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      eliminar_negocio: { Args: { p_negocio_id: string }; Returns: string[] }
      es_miembro_negocio: { Args: { negocio: string }; Returns: boolean }
      estado_planes: {
        Args: { p_negocio?: string }
        Returns: {
          bloquea_en: string
          estado: Database["public"]["Enums"]["estado_suscripcion"]
          max_ofertas_activas: number
          negocio_es_prueba: boolean
          negocio_id: string
          negocio_nombre: string
          negocio_slug: string
          ofertas_activas: number
          plan_id: string
          plan_nombre: string
          precio_mensual: number
          vence_en: string
        }[]
      }
      has_role: {
        Args: { rol: Database["public"]["Enums"]["app_role"]; uid: string }
        Returns: boolean
      }
      incumplimientos_recientes: {
        Args: Record<PropertyKey, never>
        Returns: {
          negocio_id: string
          total: number
        }[]
      }
      intento_entrada: {
        Args: {
          p_bloqueo_seg?: number
          p_clave: string
          p_max: number
          p_registrar?: boolean
          p_tipo: string
          p_ventana_seg: number
        }
        Returns: {
          espera_seg: number
          intentos: number
          permitido: boolean
        }[]
      }
      limpiar_intentos_entrada: {
        Args: { p_clave: string; p_tipo: string }
        Returns: undefined
      }
      marcar_suscripciones_vencidas: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      metricas_negocios: {
        Args: { p_desde?: string; p_hasta?: string }
        Returns: {
          activo: boolean
          ahorro_compradores: number
          calificacion_promedio: number
          calificaciones: number
          canceladas: number
          confirmadas: number
          entregadas: number
          es_prueba: boolean
          ingresos: number
          negocio_id: string
          no_recogidas: number
          nombre: string
          rechazadas: number
          reservas: number
          reservas_kit: number
          slug: string
          unidades_entregadas: number
          visitas_ficha: number
          visitas_kit: number
          vistas_ofertas: number
        }[]
      }
      mis_reservas: {
        Args: Record<PropertyKey, never>
        Returns: {
          calificada: boolean
          cantidad: number
          codigo: string
          confirmada_en: string
          entregada_en: string
          estado: Database["public"]["Enums"]["estado_reserva"]
          formato: string
          foto_url: string
          id: string
          incumplida_por: string
          lista_en: string
          lleva: number
          metodo_pago: Database["public"]["Enums"]["metodo_pago"]
          motivo_incumplimiento: string
          motivo_rechazo: string
          negocio_direccion: string
          negocio_id: string
          negocio_logo_url: string
          negocio_nombre: string
          negocio_slug: string
          observaciones: string
          oferta_id: string
          paga: number
          precio_habitual_unitario: number
          precio_unitario: number
          recogida_desde: string
          recogida_hasta: string
          solicitada_en: string
          tamano: string
          titulo: string
        }[]
      }
      no_pude_cumplir: {
        Args: { motivo: string; reserva_id: string }
        Returns: undefined
      }
      oferta_tiene_reservas: { Args: { oferta: string }; Returns: boolean }
      publicar_programadas: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      puede_escribir_foto: { Args: { nombre: string }; Returns: boolean }
      puntaje_comprador: {
        Args: { uid: string }
        Returns: {
          cerradas: number
          puntaje: number
        }[]
      }
      reactivar_oferta: {
        Args: {
          p_cupos: number
          p_desde: string
          p_hasta: string
          p_oferta_id: string
        }
        Returns: string
      }
      registrar_pago_mensualidad: {
        Args: {
          p_meses?: number
          p_metodo: string
          p_negocio: string
          p_nota?: string
          p_plan: string
          p_valor: number
        }
        Returns: {
          creado_en: string
          id: string
          metodo: string
          negocio_id: string
          nota: string
          periodo_desde: string
          periodo_hasta: string
          plan_id: string
          registrado_por: string | null
          valor: number
        }
        SetofOptions: {
          from: "*"
          to: "pagos_mensualidad"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      registrar_visita_negocio: {
        Args: { p_canal?: string; p_slug: string }
        Returns: undefined
      }
      registrar_vista: {
        Args: { oferta_id: string; origen?: string }
        Returns: undefined
      }
      reservas_negocio: {
        Args: { negocio_id: string }
        Returns: {
          cantidad: number
          cerradas_comprador: number
          codigo: string
          confirmada_en: string
          entregada_en: string
          estado: Database["public"]["Enums"]["estado_reserva"]
          id: string
          incumplida_por: string
          lista_en: string
          metodo_pago: Database["public"]["Enums"]["metodo_pago"]
          motivo_incumplimiento: string
          motivo_rechazo: string
          nombre_comprador: string
          observaciones: string
          oferta_id: string
          precio_unitario: number
          puntaje_comprador: number
          recogida_desde: string
          recogida_hasta: string
          solicitada_en: string
          titulo: string
        }[]
      }
      resumen_calificaciones: {
        Args: { negocio_ids: string[] }
        Returns: {
          negocio_id: string
          promedio: number
          total: number
        }[]
      }
      resumen_disponibilidad: {
        Args: { p_desde?: string }
        Returns: {
          chequeos: number
          exitosos: number
          ms_promedio: number
          porcentaje: number
          ultima_falla: string
          ultimo_chequeo: string
        }[]
      }
      solicitar_reserva: {
        Args: {
          cantidad: number
          observaciones?: string
          oferta_id: string
          origen?: string
        }
        Returns: {
          cancelada_en: string | null
          cantidad: number
          codigo: string | null
          comprador_id: string | null
          confirmada_en: string | null
          entregada_en: string | null
          estado: Database["public"]["Enums"]["estado_reserva"]
          id: string
          incumplida_por: string | null
          lista_en: string | null
          metodo_pago: Database["public"]["Enums"]["metodo_pago"] | null
          motivo_incumplimiento: string | null
          motivo_rechazo: string | null
          no_recogida_en: string | null
          observaciones: string
          oferta_id: string
          origen: string
          precio_habitual_unitario: number
          precio_unitario: number
          rechazada_en: string | null
          recogida_desde: string
          recogida_hasta: string
          solicitada_en: string
        }
        SetofOptions: {
          from: "*"
          to: "reservas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      verificar_baja_cuenta: { Args: { p_uid: string }; Returns: string }
    }
    Enums: {
      app_role: "comprador" | "negocio" | "admin"
      categoria:
        | "desayuno"
        | "almuerzo"
        | "panaderia_pasteleria"
        | "cafe"
        | "comida_rapida"
        | "saludable"
        | "postres"
        | "bebidas"
        | "otro"
      estado_oferta: "borrador" | "activa" | "agotada" | "cerrada"
      estado_reserva:
        | "solicitada"
        | "confirmada"
        | "rechazada"
        | "cancelada"
        | "lista"
        | "entregada"
        | "no_recogida"
      estado_suscripcion: "prueba" | "activa" | "vencida" | "suspendida"
      metodo_pago: "efectivo" | "nequi" | "transferencia" | "tarjeta"
      tipo_evento:
        | "view_item"
        | "reserva_solicitada"
        | "reserva_confirmada"
        | "reserva_entregada"
        | "no_recogida"
        | "reserva_cancelada"
        | "reserva_rechazada"
        | "reserva_lista"
      tipo_oferta: "comercial" | "lote"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["comprador", "negocio", "admin"],
      categoria: [
        "desayuno",
        "almuerzo",
        "panaderia_pasteleria",
        "cafe",
        "comida_rapida",
        "saludable",
        "postres",
        "bebidas",
        "otro",
      ],
      estado_oferta: ["borrador", "activa", "agotada", "cerrada"],
      estado_reserva: [
        "solicitada",
        "confirmada",
        "rechazada",
        "cancelada",
        "lista",
        "entregada",
        "no_recogida",
      ],
      estado_suscripcion: ["prueba", "activa", "vencida", "suspendida"],
      metodo_pago: ["efectivo", "nequi", "transferencia", "tarjeta"],
      tipo_evento: [
        "view_item",
        "reserva_solicitada",
        "reserva_confirmada",
        "reserva_entregada",
        "no_recogida",
        "reserva_cancelada",
        "reserva_rechazada",
        "reserva_lista",
      ],
      tipo_oferta: ["comercial", "lote"],
    },
  },
} as const
