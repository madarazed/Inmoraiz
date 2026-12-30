# Contexto Integral del Proyecto: Inmoraiz (`vargas`)

> **Última auditoría:** 2026-12-29  
> **Nombre comercial:** Inmoraiz (*"Vende | Alquila | Encuentra tu raíz"*)  
> **Propósito:** Plataforma inmobiliaria web enfocada en Colombia (con foco inicial en Ibagué, Tolima) y Estados Unidos, que combina un explorador geográfico interactivo (globo 3D → mapa callejero/satelital 2D), catálogo filtrable, publicación de inmuebles (venta y arriendo), agendamiento de visitas/reservas y contacto directo por WhatsApp.

---

## 1. Arquitectura General y Stack Tecnológico

El repositorio es un **monorepo con npm workspaces** (`apps/*`) compuesto por tres aplicaciones y una suite de verificación básica:

```text
c:\proyectos\vargas\
├── apps/
│   ├── web/         # Frontend SPA (React 18 + Vite 7 + Tailwind + shadcn/ui + Canvas Map Engine)
│   ├── api/         # Backend auxiliar Express 5 (Stripe Checkout, Webhooks, Healthcheck)
│   └── pocketbase/  # BaaS principal (PocketBase v0.39.8: SQLite, Auth, Storage, Hooks, Migraciones)
├── tests/
│   └── verify.mjs   # Suite smoke/estática (escape filtros, geoUtils, API Stripe con mock PB)
├── vault/temp/      # Logs de sesión en desarrollo (SESSION_JOURNAL.md)
├── index.html       # [LEGACY] Prototipo HTML/JS/CSS original monolítico en la raíz
├── knip.json        # [LEGACY] Configuración heredada de plantilla (desalineada con el proyecto)
└── HOW-TO-RUN.md    # Guía de ejecución local y activación futura de pagos
```

### Comunicación entre Servicios

- **Desarrollo local (`npm run dev`):**
  - `apps/web` corre en `http://localhost:3000` (Vite).
  - `apps/api` corre en `http://localhost:3001` (Express 5).
  - `apps/pocketbase` corre en `http://localhost:8090` (PocketBase).
  - El servidor de Vite (`apps/web/vite.config.js`) hace proxy transparente:
    - `/hcgi/api/*` → `http://localhost:3001/*`
    - `/hcgi/platform/*` → `http://localhost:8090/*`
- **Producción (Hostinger / Horizons):**
  - `apps/web` se compila como SPA estática (con `apps/web/public/.htaccess` para fallback de rutas SPA) y consume las rutas relativas `/hcgi/api` y `/hcgi/platform` bajo el mismo dominio.
  - `apps/api` autentica contra PocketBase usando credenciales de superusuario (`PB_SUPERUSER_EMAIL` / `PB_SUPERUSER_PASSWORD`) para crear/actualizar registros en `payments` y activar `published = true` en `properties` tras webhooks de Stripe.

### Stack Tecnológico Principal

| Capa | Tecnología / Paquete | Versión / Detalle |
| :--- | :--- | :--- |
| **Runtime** | Node.js | `22+` (`.nvmrc` / `HOW-TO-RUN.md`) |
| **Frontend** | React + React Router DOM | `^18.3.1` / `^7.13.0` |
| **Bundler & CSS** | Vite + Tailwind CSS + Radix/shadcn | `^7.3.1` / `^3.4.17` |
| **Iconos & Animación** | `lucide-react`, `framer-motion`, `sonner` | `^0.469.0`, `^11.15.0`, `^2.0.7` |
| **Mapas & Globo** | Motor propio en HTML5 Canvas 2D + Tiles | Natural Earth vectorial + OpenStreetMap + Esri World Imagery |
| **i18n** | Contexto propio (`LanguageContext`) | `es` (default), `en`, `it` |
| **Backend API** | Express 5 + Stripe SDK + Helmet + CORS | `express ^5.0.1`, `stripe ^14.0.0` |
| **Base de Datos / BaaS** | PocketBase (SQLite embebido) | `0.39.8` (`pocketbase ^0.26.8` JS SDK en web y api) |

---

## 2. Mapa Completo de Módulos

### 2.1 Frontend (`apps/web`)

#### Núcleo y Contextos
- `src/App.jsx`: Enrutamiento principal con `BrowserRouter`, proveedores `LanguageProvider` y `AuthProvider`, `Header`, `Footer`, `ScrollToTop` y `Toaster`.
- `src/contexts/AuthContext.jsx`: Manejo de sesión con `pb.authStore`, refresco inicial (`authRefresh`), `login`, `signup` (asigna `role: 'user'`), `logout`, bandera `isAdmin` (`currentUser?.role === 'admin'`).
- `src/contexts/LanguageContext.jsx`: Gestión de idioma (`es`, `en`, `it`) persistida en `localStorage` bajo `inmoraiz-language`, interpolación de variables `{key}` y `locale` (`es-CO`, `en-US`, `it-IT`).
- `src/components/ProtectedRoute.jsx`: Guardia de rutas privadas (`!isAuthenticated` → `/login`; `adminOnly && !isAdmin` → `/dashboard`).

#### Librerías y Datos (`src/lib/` y `src/data/`)
- `src/lib/pocketbaseClient.js`: Instancia del SDK de PocketBase apuntando a `VITE_PB_URL` (`/hcgi/platform`), helper `escapeFilterValue()` contra inyección en filtros, y `getPbFileUrl()`.
- `src/lib/apiServerClient.js`: Wrapper sobre `window.fetch` hacia `VITE_API_URL` (`/hcgi/api`) adjuntando `Authorization: Bearer <pb_token>`.
- `src/lib/paymentsConfig.js`: Feature flag central `PAYMENTS_ENABLED` (`VITE_PAYMENTS_ENABLED === 'true'`), `PUBLICATION_PRICE_USD`, `WHATSAPP_NUMBER` (`573160494262`), `INSTAGRAM_URL` y `buildWhatsAppLink()`.
- `src/lib/publicationPromo.js`: **Código legado sin uso** (mantenido por compatibilidad; `isPublicationFree()` retorna `!PAYMENTS_ENABLED`).
- `src/lib/geoUtils.js`: Utilidades matemáticas de proyección (Mercator / Ortográfica), interpolación de vuelo (`flightPath` de van Wijk & Nuij), formateo de precios (`formatShortPrice`, `formatFullPrice`), resolución determinística de coordenadas (`resolvePropertyCoords`: usa `latitude`/`longitude` exactos o fallback por barrio de Ibagué → estado US → ciudad CO → centro de Ibagué con offset por hash), y `DEMO_PROPERTIES` (solo si `VITE_SHOW_DEMO_FALLBACK=true`).
- `src/lib/locations.js`: Catálogo de 31 ciudades/áreas metropolitanas de Colombia con sus municipios y los 50 estados + DC de EE. UU. con sus ciudades principales.
- `src/data/geoData.js`: Capas vectoriales comprimidas de Natural Earth (`land`, `borders`, `colombia`, `deps`, `tolima`) y diccionarios `IBAGUE_CENTER`, `BARRIOS_IBAGUE` (10 barrios), `COLOMBIA_CITY_COORDS` y `US_STATE_COORDS`.

#### Componentes (`src/components/`)
- `GlobeMapExplorer.jsx` + `GlobeMapExplorer.css`: Motor `GlobeEngine` en Canvas + DOM markers.
  - Zoom < `4.8`: Globo 3D ortográfico con campo de estrellas animado, textura satelital proyectada (tiles `z=2` de Esri), siluetas vectoriales de Colombia/Tolima y rotación idle.
  - Zoom ≥ `4.8`: Transición a mapa plano 2D con tiles de **OpenStreetMap** (Calles) o **Esri World Imagery** (Satélite), clustering automático, marcadores de precio (verde venta, azul arriendo), breadcrumbs de nivel (`Tierra › Colombia › Tolima › Ibagué › Barrio`), píldoras de barrios de Ibagué, tira inferior de mini-tarjetas y tarjeta flotante de propiedad seleccionada con enlaces a detalle y WhatsApp.
- `PropertyCard.jsx`: Tarjeta reutilizable de propiedad (badge venta/arriendo, tipo, destacado, specs y precio en COP o USD).
- `Header.jsx`: Navegación responsive, selector de idioma (`ES`/`EN`/`IT`), botones de acción por rol y **dos botones flotantes fijos** (Instagram y WhatsApp).
- `Footer.jsx`: Enlaces rápidos, contacto (`+57 316 049 4262`, `info@inmoraiz.com`), redes, atribución de mapas, `/privacy` y `/terms`.
- `BrandLogo.jsx`: Logo con imagen alojada en CDN de Hostinger (`horizons-cdn.hostinger.com`) + wordmark `Inmoraiz`.
- `src/components/ui/`: 55 componentes de shadcn/ui (solo **8 están en uso**: `button`, `input`, `label`, `select`, `sheet`, `sonner`, `tabs`, `textarea`; **47 no se utilizan**).

#### Páginas y Rutas (`src/pages/`)
| Ruta | Componente | Acceso | Funcionalidad |
| :--- | :--- | :--- | :--- |
| `/` | `HomePage.jsx` | Público | Globo/Mapa interactivo sincronizado en tiempo real con buscador y filtros (carga hasta 100 propiedades publicadas), destacadas, "Cómo funciona", ventajas, contadores reales, CTA de publicación. |
| `/catalog` | `PropertyCatalogPage.jsx` | Público | Catálogo paginado (12 por página) con filtros server-side en PocketBase (búsqueda, operación, país, tipo, ciudad, municipio, barrio, estado US, código postal, rango de precio, habitaciones mínimas). |
| `/property/:id` | `PropertyDetailPage.jsx` | Público | Galería + lightbox, características, amenidades, botón WhatsApp, formulario de solicitud de visita/reserva (`reservations`), propiedades relacionadas de la misma ciudad. |
| `/publish` y `/edit/:id` | `PublishPropertyPage.jsx` | Autenticado | Wizard de 3 pasos (Info básica → Ubicación/Specs/Coordenadas → Imágenes y envío). Permite editar propiedades propias (o cualquiera si es admin), eliminar/agregar imágenes. |
| `/dashboard` | `UserDashboardPage.jsx` | Autenticado | 3 pestañas (`properties`, `reservations`, `profile`): lista propiedades creadas (ver/editar/eliminar), reservas donde el usuario es `userId`, perfil de solo lectura. |
| `/admin` | `AdminDashboardPage.jsx` | Solo `admin` | 4 tarjetas KPI (3 si `PAYMENTS_ENABLED=false`) y pestañas: Propiedades (buscar, paginación 50/pág, publicar/ocultar, destacar, eliminar), Reservas (cambiar estado `pending`/`confirmed`/`cancelled`), Usuarios (tabla solo lectura), Pagos (solo visible si `PAYMENTS_ENABLED=true`). |
| `/login` | `LoginPage.jsx` | Público | Inicio de sesión con email y contraseña. |
| `/signup` | `SignupPage.jsx` | Público | Registro de usuario (`role: 'user'`) con confirmación de contraseña (mín. 8 caracteres) e inicio de sesión inmediato. |
| `/success` | `PaymentSuccessPage.jsx` | Público | Verifica `session_id` contra `/stripe/session/:sessionId` si `PAYMENTS_ENABLED=true`; si está deshabilitado muestra aviso informativo. |
| `/cancel` | `PaymentCancelPage.jsx` | Público | Pantalla de pago cancelado con reintento hacia `/publish`. |
| `/privacy` y `/terms` | `PrivacyPage.jsx`, `TermsPage.jsx` | Público | Textos legales trilingües (`es`, `en`, `it`). |
| `*` | `NotFoundPage.jsx` | Público | Página 404. |

---

### 2.2 Backend API (`apps/api`)

Servidor Express 5 (`src/main.js`) con `helmet`, `cors` (lista separada por comas en `CORS_ORIGIN`), `morgan('combined')` y `globalRateLimit` (100 req / 5 min).

#### Endpoints
- `GET /health` (`routes/health-check.js`): Retorna `{ status: 'ok' }`.
- `GET /stripe/config` (`routes/stripe.js`): Público. Retorna `{ enabled, priceUsd }`. `enabled` solo es `true` si `PAYMENTS_ENABLED=true` **y** `STRIPE_SECRET_KEY` no es vacío ni placeholder.
- `POST /stripe/create-checkout` (`routes/stripe.js`): Requiere `requireAuth` (valida Bearer token llamando a PocketBase `/api/collections/users/auth-refresh`).
  - Verifica `PAYMENTS_ENABLED === 'true'` (si no, `403 PAYMENTS_DISABLED`) y clave real de Stripe (si no, `503 INTEGRATION_NOT_CONFIGURED`).
  - Valida `propertyId`, verifica propiedad existente (`404`), que `property.userId === req.user.id || isAdmin` (`403`) y que no esté ya publicada (`409`).
  - Calcula el precio **exclusivamente en el servidor** (`PUBLICATION_PRICE_USD`, default `3` USD), crea la sesión de Stripe Checkout y crea el registro `pending` en la colección `payments` usando token de superusuario.
- `GET /stripe/session/:sessionId` (`routes/stripe.js`): Requiere `requireAuth`. Recupera la sesión en Stripe y valida que `session.metadata.userId === req.user.id || isAdmin`.
- `POST /stripe/webhook` (`routes/stripe.js`): Montado **antes** de `express.json()` con `express.raw({ type: 'application/json' })`.
  - Verifica firma `stripe-signature` con `STRIPE_WEBHOOK_SECRET`.
  - En `checkout.session.completed`: busca el registro en `payments` por `stripe_session_id` (escapado con `escapeFilterValue`), verifica `payment_status === 'paid'`, garantiza **idempotencia** (`status !== 'completed'`), actualiza `payments.status = 'completed'` y publica `properties.published = true` usando el `propertyId` del registro de pago.
  - En `checkout.session.expired`: marca el pago `pending` como `failed`. *(Ver deuda técnica sobre `payment_intent.payment_failed`).*

---

### 2.3 Base de Datos y Hooks (`apps/pocketbase`)

PocketBase `v0.39.8` lanzado vía `apps/pocketbase/run.js` (selecciona `pocketbase.exe` en Windows y `./pocketbase` en Linux/macOS).

#### Esquema de Colecciones (`pb_migrations/`)
1. **`users`** (Auth collection + migración `1777246118`):
   - Campos estándar de PocketBase Auth + `name` + `role` (`select`: `["user", "admin"]`).
2. **`properties`** (`1777246112`, `1788945169`, `1788947102`, `1789000001`):
   - `title` (text, req), `description` (text), `price` (number, req), `property_type` (select: `Casa | Apartamento | Lote | Finca`, req), `listing_type` (select: `venta | arriendo`).
   - Ubicación: `location_country` (select: `CO | US`), `location_city` (text, req), `location_municipality` (text), `location_neighborhood` (text), `location_state` (text max 10), `location_postal_code` (text max 20), `latitude` (number -90..90), `longitude` (number -180..180).
   - Detalles: `bedrooms`, `bathrooms`, `area`, `parking` (int 0..50), `amenities` (json max 64KB), `images` (file, max 20 archivos, max 20MB c/u, thumbs `300x300` y `800x800`).
   - Estado y relación: `availability` (bool, **sin usar en UI**), `featured` (bool), `published` (bool), `userId` (text, req).
3. **`reservations`** (`1777246114`, `1788945169`):
   - `userId` (text, opcional desde migración `1788945169`), `propertyId` (text, req), `visitor_name` (text, req), `visitor_email` (email, req), `visitor_phone` (text, req), `preferred_date` (date, req), `preferred_time` (text), `reservation_type` (select: `property_visit | weekend_rental`, req), `status` (select: `pending | confirmed | cancelled`), `notes` (text).
4. **`payments`** (`1777246116`):
   - `userId` (text, req), `propertyId` (text, req), `amount` (number, req), `currency` (text), `stripe_session_id` (text), `stripe_payment_intent_id` (text), `status` (select: `pending | completed | failed`), `payment_type` (select: `property_publication`).

#### Reglas de Acceso (`1789000002_harden_collection_rules.js`) y Hooks (`pb_hooks/security-rules.pb.js`)
- **`users`**: Hook fuerza `role = "user"` en creación para no-superusers, e impide que no-admins cambien su propio `role` en actualización.
- **`properties`**:
  - `listRule` / `viewRule`: `""` (público).
  - `createRule`: `@request.auth.id != ""` + Hook fuerza `userId = e.auth.id`, `featured = false`, y `published = !PAYMENTS_ENABLED` para no-admins.
  - `updateRule` / `deleteRule`: dueño (`userId = @request.auth.id`) o `admin`. Hook impide a no-admins alterar `userId`, `featured` y (si `PAYMENTS_ENABLED=true`) `published`.
- **`reservations`**:
  - `createRule`: `""` (permite visitantes anónimos). Hook fuerza `status = "pending"` y asigna `userId = e.auth.id` (o `""` si anónimo).
  - `listRule` / `viewRule`: `@request.auth.id != "" && (userId = @request.auth.id || @request.auth.role = 'admin')`.
  - `updateRule`: solo `admin` (tanto en regla como en hook).
  - `deleteRule`: dueño (`userId`) o `admin`.
- **`payments`**:
  - `createRule` / `updateRule`: `null` (bloqueado desde cliente; solo superuser / `apps/api`). Hook refuerza `ForbiddenError`.
  - `listRule` / `viewRule`: dueño (`userId`) o `admin`. `deleteRule`: solo `admin`.
- **Otros hooks (`pb_hooks/`)**:
  - `superusers.pb.js` + `superusers-allow-list.js`: Bloquea acceso a `_superusers` y modificación de colecciones salvo IPs de Horizons o `127.0.0.1`/`::1`/`localhost` si `PB_ALLOW_LOCAL_ADMIN=true`.
  - `builder-mailer.pb.js`: Envía correos vía API de Hostinger Builder Mailer si SMTP nativo no está habilitado.
  - `logs-forwarder.pb.js`: En dev escribe logs `_logs` en `vault/temp/SESSION_JOURNAL.md`; en prod los imprime a stdout/stderr sin persistirlos en BD.
  - `external-dashboard.pb.js`: Sirve la UI admin de PocketBase desde CDN de Hostinger.
  - `custom-migrations-cmd.pb.js`: Subcomandos CLI `horizons migrations:up` y `horizons migrations:revert`.
- **Rate Limits de PocketBase (`1769164585_set_rate_limits.js`)**: `/api` (200/5min), `*:auth` guest (20/5min), reset password (5/h), verification (5/h), email change (3/h), OTP (10/h).

---

## 3. Tipos de Usuarios, Roles y Capacidades

| Tipo de Usuario | Identificación | Qué puede hacer hoy | Limitaciones / Brechas actuales |
| :--- | :--- | :--- | :--- |
| **1. Visitante Anónimo** (`@guest`) | Sin sesión en `pb.authStore` | Explorar globo/mapa, buscar y filtrar propiedades, ver detalles y fotos, abrir chat WhatsApp/Instagram, **enviar solicitud de visita/reserva** (`reservations`), cambiar idioma (`ES`/`EN`/`IT`). | No tiene seguimiento de las visitas que agendó (`userId = ""`), no recibe confirmación por correo. |
| **2. Usuario Registrado** (`role: "user"`) | Autenticado en colección `users` | Todo lo del visitante + publicar propiedades (`/publish`), editar (`/edit/:id`) y eliminar sus propias propiedades desde `/dashboard`, ver reservas donde él fue el solicitante (`reservations.userId`). Si `PAYMENTS_ENABLED=true`, iniciar checkout de Stripe para sus propiedades. | **No puede ver las reservas/visitas que otros usuarios o anónimos solicitan sobre SUS propiedades en venta/arriendo.** No puede editar su perfil, cambiar contraseña, recuperarla si la olvida, ni reintentar pago de un borrador pendiente. |
| **3. Administrador** (`role: "admin"`) | `users.role === 'admin'` | Todo lo de `user` + acceso a `/admin`: ver todas las propiedades (publicadas y borradores), publicar/ocultar, destacar/quitar destaque, editar o eliminar cualquier propiedad; ver todas las reservas y cambiar su estado (`pending`/`confirmed`/`cancelled`); ver lista de usuarios y (si `PAYMENTS_ENABLED=true`) lista de pagos. | No puede cambiar el rol de otros usuarios (`user` ↔ `admin`) ni eliminar usuarios desde la UI; tabla de usuarios/reservas sin paginación ni búsqueda; solo muestra `userId` en lugar de nombre/email o título de propiedad. |
| **4. Superusuario PB / Servicio API** (`_superusers`) | Credenciales `PB_SUPERUSER_*` en `.env` | Acceso total a PocketBase `/_/` (si IP permitida o `PB_ALLOW_LOCAL_ADMIN=true`). Usado internamente por `apps/api` para registrar/actualizar `payments` y publicar propiedades tras webhook de Stripe. | Debe existir el usuario en `_superusers` y coincidir con `apps/api/.env` para que Stripe funcione. |

---

## 4. Deuda Técnica Detectada

### Crítica / Seguridad y Lógica de Acceso
1. **Exposición de propiedades no publicadas por URL directa:** En `properties`, `viewRule` y `listRule` son `""` (público). Aunque `HomePage` y `PropertyCatalogPage` filtran `published = true`, cualquiera puede consultar `GET /api/collections/properties/records/<id>` o visitar `/property/<id>` y ver borradores o inmuebles pendientes de pago.
2. **Webhook `payment_intent.payment_failed` roto (`apps/api/src/routes/stripe.js:239-250`):** El `else if` captura `checkout.session.expired || payment_intent.payment_failed`, pero asigna `const sessionId = event.type === 'checkout.session.expired' ? obj.id : null;`, por lo que `payment_intent.payment_failed` nunca actualiza el registro de pago a `failed`.
3. **Acoplamiento de `vite.config.js` en producción:** El plugin `addTransformIndexHtml` inyecta incondicionalmente en `<head>` monkey-patches de `window.fetch`, `console.error`, `console.warn` y `window.parent.postMessage(...)` (herramientas del iframe de Hostinger Horizons) incluso al ejecutar `npm run build`.
4. **Dependencias de origen externo de Horizons:**
   - `BrandLogo.jsx` carga el logo desde `https://horizons-cdn.hostinger.com/...`.
   - `pb_hooks/external-dashboard.pb.js` descarga la UI de PocketBase desde `horizons-static-cdn.hostinger.com`.
   - `1759383931_initial_app_settings.js` tiene `appName` y `appURL` de un dominio temporal `*.app-preview.com`.

### Alta / Funcionalidad y Datos
5. **Relaciones modeladas como texto plano (`text`) en PocketBase:** `properties.userId`, `reservations.propertyId`, `reservations.userId`, `payments.userId` y `payments.propertyId` son campos `text`, no `relation`. Esto impide usar `expand` en las consultas de PocketBase y complica reglas de seguridad como permitir al propietario ver las reservas de su inmueble (`propertyId.userId = @request.auth.id`).
6. **Invisibilidad de leads para el propietario:** Un usuario que publica una propiedad **no tiene forma** de ver en `/dashboard` las visitas solicitadas por compradores/arrendatarios para sus inmuebles; solo el `admin` las ve en `/admin`.
7. **Campo `availability` muerto en `properties`:** Existe en la BD desde la migración inicial, pero ninguna vista lo lee, filtra o actualiza.
8. **Paginación y escalabilidad limitada en Home y Admin:**
   - `HomePage.jsx` descarga máximo 100 propiedades (`getList(1, 100)`) y filtra en cliente; al superar 100 registros publicados, quedarán fuera del mapa y del buscador del Home.
   - `AdminDashboardPage.jsx` carga máximo 100 reservas, 100 usuarios y 100 pagos sin paginación ni filtros.
9. **Explorador de mapa acoplado a Ibagué:** En `GlobeMapExplorer.jsx`, las migas (`Tierra › Colombia › Tolima › Ibagué`), el botón "Ir a la ciudad" y la barra de barrios (`BARRIOS_IBAGUE`) están fijos para Ibagué, aunque el formulario permite publicar en 31 ciudades de Colombia y 51 estados de EE. UU.
10. **Flujo incompleto al reactivar Stripe (`PAYMENTS_ENABLED=true`):** Si un usuario abandona el checkout o falla el pago, queda una propiedad en borrador en `/dashboard` con el badge *"Pago Pendiente"*, pero **no hay botón "Pagar y publicar"** para reintentar el checkout. Tampoco hay manejo de polling/sincronización en `/success` si el usuario llega antes que el webhook de Stripe.

### Media / UX, Mantenibilidad y Documentación
11. **Discrepancia entre `build` y `HOW-TO-RUN.md`:** `apps/web/package.json` compila hacia `../../dist/apps/web` (`dist/apps/web` en la raíz), pero `HOW-TO-RUN.md` indica que genera `apps/web/dist/`.
12. **Bundle JS sin code-splitting:** `vite build` genera un único chunk de **842.09 kB** (`index-*.js`) porque `App.jsx` importa todas las páginas síncronamente y `vite.config.js` incluye todas las dependencias en `optimizeDeps.include`.
13. **Validación y UX de formularios:**
    - `PropertyDetailPage.jsx` no valida fecha mínima (`min` hoy) en `preferred_date` y muestra la opción *"Alquiler de fin de semana"* incluso para lotes o inmuebles en venta.
    - `PropertyCatalogPage.jsx` dispara peticiones a PocketBase en cada pulsación de teclado (sin debounce en inputs de texto/precio) y no sincroniza filtros en la URL.
    - `PublishPropertyPage.jsx` no muestra previsualización de nuevas imágenes seleccionadas, sobrescribe `formData.images` en cada selección y no permite reordenar ni elegir foto de portada.
14. **Traducción e i18n con residuos:** `translations.js` conserva ~13 claves antiguas no usadas en `es`/`en` (ausentes en `it`) y algunas claves nuevas (`detail.approxLocation`, `detail.openInMaps`, `publish.submitFree`) sin uso en JSX.
15. **Testing limitado:** `npm run verify` solo valida utilidades y endpoints de `apps/api` contra un PocketBase simulado. No hay pruebas unitarias/integración de componentes React, hooks de PocketBase ni pruebas E2E de flujos completos.

### Baja / Higiene del Repositorio
16. **Archivos heredados y código muerto:**
    - `index.html` en la raíz del repo (2,211 líneas del prototipo HTML estático original).
    - `apps/web/src/lib/publicationPromo.js` (no importado).
    - **47 de 55** componentes en `apps/web/src/components/ui/` no se utilizan.
    - `knip.json` contiene referencias a archivos inexistentes (`SupabaseAuthContext`, `EcommerceApi`, `integrated-ai`, etc.).
    - `apps/web/public/llms.txt` tiene salidas rotas generadas por `tools/generate-llms.js` (títulos con backticks y rutas como `/admindashboard`).
    - `apps/web/index.html` mantiene `<link rel="preconnect" href="https://a.basemaps.cartocdn.com">` aunque el mapa ahora usa `tile.openstreetmap.org` y `server.arcgisonline.com`.

---

## 5. ¿Qué Nos Falta para que Quede Totalmente Funcional?

Dependiendo de si el lanzamiento es **gratuito/asistido** (estado actual con `PAYMENTS_ENABLED=false`) o **monetizado con autogestión**, este es el mapa de lo que falta por completar:

### Fase A — Esenciales para Operación Real (MVP Completo)
1. **Gestión de Leads/Visitas para el Propietario (Crítico):**
   - Convertir `reservations.propertyId` y `properties.userId` (o añadir `ownerId` vía hook en PocketBase) en relaciones reales, y actualizar `listRule`/`viewRule` para que el dueño de la propiedad vea en `/dashboard` las visitas solicitadas a sus inmuebles y pueda confirmarlas/cancelarlas.
   - **Notificaciones automáticas:** Conectar un hook `onRecordAfterCreateSuccess` en PocketBase para enviar email (vía SMTP o `builder-mailer.pb.js`) al propietario y al administrador cuando alguien agenda una visita o se registra.
2. **Ciclo completo de Cuenta de Usuario:**
   - Añadir **"¿Olvidaste tu contraseña?"** en `LoginPage.jsx` (`pb.collection('users').requestPasswordReset`).
   - Permitir editar nombre, teléfono de contacto del propietario y cambiar contraseña en la pestaña Perfil de `/dashboard`.
   - Opcional: Verificación de correo electrónico en el registro (`requestVerification`) para evitar cuentas spam.
3. **Endurecer privacidad de borradores:**
   - Actualizar `listRule` y `viewRule` de `properties` en PocketBase a: `published = true || (@request.auth.id != "" && (userId = @request.auth.id || @request.auth.role = 'admin'))`.
4. **Selector visual de ubicación en el mapa al publicar (`/publish` y `/edit/:id`):**
   - Permitir que el usuario haga clic/arrastre un pin sobre un mini-mapa para fijar `latitude` y `longitude` exactos en lugar de ingresar números manualmente, además de mostrar el mini-mapa prometido en `PropertyDetailPage.jsx`.
5. **Previsualización y gestión de imágenes al publicar:**
   - Acumular imágenes seleccionadas en lugar de reemplazarlas, validar tamaño/cantidad (máx. 20 / 20MB) antes de subir, mostrar miniaturas de vista previa y permitir marcar imagen principal.
6. **Disponibilidad real del inmueble (`availability`):**
   - Conectar el campo `availability` (Disponible / Vendido / Arrendado) para que el propietario o admin pueda marcar un inmueble como no disponible sin borrarlo.

### Fase B — Escalabilidad, Mapa Multi-Ciudad y Panel Admin
7. **Panel Admin completo (`/admin`):**
   - Paginación y búsqueda en Reservas, Usuarios y Pagos.
   - Permitir promover/degradar usuarios (`user` ↔ `admin`) o deshabilitar cuentas, y mostrar nombre del inmueble (vía `expand`) en la tabla de reservas.
8. **Soporte geográfico multi-ciudad en `GlobeMapExplorer`:**
   - Hacer dinámicos los breadcrumbs y accesos rápidos del mapa según los datos reales (no solo Ibagué), permitiendo saltar directamente a Bogotá, Medellín, Cali o EE. UU. cuando existan propiedades allí.
9. **Mejoras de Catálogo y SEO:**
   - Añadir *debounce* en el buscador de `/catalog`, sincronizar filtros con la URL (`useSearchParams`), y unificar filtros de ubicación con `locations.js`.
   - Si se requiere compartir enlaces de propiedades en WhatsApp/redes con foto y título en vista previa, agregar prerenderizado o endpoint/edge middleware de OpenGraph para `/property/:id`.

### Fase C — Activación de Pagos (si `PAYMENTS_ENABLED=true`)
10. **Completar flujo de recuperación de pago:**
    - Botón **"Completar pago / Publicar"** en `/dashboard` para propiedades con `published === false` (llamando a `/stripe/create-checkout`).
    - Corregir el manejo de `payment_intent.payment_failed` en `apps/api/src/routes/stripe.js`.
    - En `/success`, manejar el caso en que Stripe redirige antes de que llegue el webhook (verificando estado o haciendo polling breve).
    - Definir vigencia/expiración si la publicación de pago es por 90 días (actualmente no existe fecha de expiración ni cron de despublicación en PocketBase).
    - Configurar claves reales `sk_live_...` / `whsec_...`, `PAYMENTS_ENABLED=true` en los 3 `.env` y webhook en el dashboard de Stripe.

### Fase D — Limpieza de Producción y Calidad
11. **Desacoplar build de Horizons:** Condicionar `addTransformIndexHtml` en `apps/web/vite.config.js` a `if (isDev)` para no inyectar scripts de monitoreo/iframe en producción, alojar el logo localmente en `apps/web/public/` (en lugar del CDN de Hostinger) y configurar un `appName`/`appURL` real en PocketBase.
12. **Optimización y limpieza:** Implementar `React.lazy()` por rutas para reducir el chunk de `842 kB`, corregir la ruta de salida en `HOW-TO-RUN.md` (`dist/apps/web`), eliminar el `index.html` raíz heredado, limpiar componentes `ui/` no usados, actualizar `knip.json` y regenerar `llms.txt` / `sitemap.xml`.
13. **Configuración de Correo (SMTP / Mailer) y Backups:** Configurar SMTP real en PocketBase (o variables `BUILDER_MAILER_*`) y programar respaldo periódico de `apps/pocketbase/pb_data/`.

---

## 6. Estado de Verificación Actual (Comprobado en Sesión)

- `npm run verify`: **Pasa** (5/5 bloques: `escapeFilterValue`, `geoUtils`, `/health`, `/stripe/config`, `/stripe/create-checkout` y firma de `/stripe/webhook` contra PocketBase mock).
- `npm run lint`: **Pasa** (`eslint . --quiet` en `apps/web` y `apps/api` sin errores).
- `npm run build`: **Pasa** (genera `dist/apps/web` en ~4.85s; chunk JS principal de `842.09 kB`).
- `translations.js`: `es` y `en` tienen 464 claves; `it` tiene 451 claves (faltan 13 claves heredadas que hoy no se usan en la UI).
