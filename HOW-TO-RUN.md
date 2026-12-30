# Inmoraiz — Ejecución local en Windows y activación futura de pagos

> `.env`, `apps/api/.env` y `apps/pocketbase/pb_data/` contienen secretos y datos reales.
> Nunca los subas a un repositorio público. Si alguna credencial real se compartió fuera de confianza, rótala.

## 1. Requisitos

- **Node.js 22+** (`node -v`) — https://nodejs.org/
- **PocketBase 0.39.8 para Windows**: descarga `pocketbase_0.39.8_windows_amd64.zip` de
  https://github.com/pocketbase/pocketbase/releases/tag/v0.39.8, extrae `pocketbase.exe` y
  colócalo en `apps/pocketbase/pocketbase.exe` (al lado del binario Linux `apps/pocketbase/pocketbase`).
  El lanzador `apps/pocketbase/run.js` elige automáticamente `pocketbase.exe` en Windows y
  `./pocketbase` en Linux/macOS, y carga `.env` antes de arrancar.
  `apps/pocketbase/.pocketbase-version` = `0.39.8` y `.version` raíz = `39`.

## 2. Instalación

En PowerShell, desde la raíz del proyecto:

```powershell
npm install
```

Verifica que existan `.env`, `apps/api/.env` y `apps/web/.env` (puedes copiar los `.env.example`).
Para desarrollo local, `apps/api/.env` debe tener `CORS_ORIGIN=http://localhost:3000` y
`PB_URL=http://localhost:8090` y `PAYMENTS_ENABLED=false`.

**No hace falta reemplazar `/hcgi/api` ni `/hcgi/platform`:** el proxy de `apps/web/vite.config.js`
redirige automáticamente en desarrollo a `http://localhost:3001` (API) y `http://localhost:8090` (PocketBase),
y en Hostinger apunta al mismo dominio.

## 3. Arrancar

Opción A — todo junto (3 procesos):

```powershell
npm run dev
```

Opción B — terminales separadas (más fácil de diagnosticar):

```powershell
# Terminal 1: PocketBase (primero, aplica migraciones automáticamente)
npm run dev --prefix apps/pocketbase

# Terminal 2: API Express
npm run dev --prefix apps/api

# Terminal 3: Web Vite
npm run dev --prefix apps/web
```

Abre **http://localhost:3000**.

Si PocketBase bloquea la creación/edición de superusuarios en local, activa
`PB_ALLOW_LOCAL_ADMIN=true` en `.env` (solo desarrollo; en producción debe estar `false`/ausente).
El panel admin de PocketBase está en http://localhost:8090/_/.

## 4. Verificación rápida

```powershell
npm run verify
npm run lint
npm run build
curl http://localhost:3001/health
curl http://localhost:3001/stripe/config
```

`npm run verify` comprueba escape de filtros, precios/coordenadas de respaldo, `/health`,
`/stripe/config`, rechazo de sesiones desconocidas y la firma del webhook.
Con pagos ocultos, `/stripe/config` devuelve `enabled: false` y la UI no muestra precios,
botones de cobro ni banners de promo. La publicación de propiedades es directa y gratuita.

## 5. Despliegue a producción (Hostinger)

1. `npm run build` genera `apps/web/dist/`; publícalo como sitio estático con el `.htaccess`
   incluido (SPA fallback).
2. La API Express se sirve bajo `https://TU_DOMINIO/hcgi/api` y PocketBase bajo
   `https://TU_DOMINIO/hcgi/platform` (en Horizons ambos prefijos ya enrutan a los servicios).
3. Variables de entorno de producción:
   - API: `NODE_ENV=production`, `CORS_ORIGIN=https://TU_DOMINIO`, `FRONTEND_URL=https://TU_DOMINIO`,
     `PB_URL=http://127.0.0.1:8090` (o la URL interna de PocketBase), `PAYMENTS_ENABLED=false`,
     secrets de Stripe ausentes mientras los pagos estén desactivados.
   - PocketBase: `PB_ALLOW_LOCAL_ADMIN=false`/ausente, `PB_ENCRYPTION_KEY` estable y secreta,
     `PAYMENTS_ENABLED=false`, superuser con contraseña fuerte rotada.
   - Web (build): `VITE_PAYMENTS_ENABLED=false`, `VITE_WHATSAPP_NUMBER=573160494262`.
4. Antes de exponer: verifica `GET /health`, `GET /stripe/config` → `enabled: false`,
   que las migraciones y hooks de `apps/pocketbase/pb_migrations` y `pb_hooks` estén aplicados,
   y que `_superusers` solo contenga cuentas de confianza.
5. Los datos reales viven en `apps/pocketbase/pb_data/`; inclúyelos en tus backups y **nunca**
   los publiques en un repositorio.

## 6. Checklist para activar Stripe en el futuro

Solo cuando decidas habilitar cobros por publicación:

1. Obtén claves reales de Stripe (`sk_live_...` o `sk_test_...`) y configura un webhook apuntando a
   `https://TU_DOMINIO/hcgi/api/stripe/webhook` con el evento `checkout.session.completed`
   (recomendado también `checkout.session.expired` y `payment_intent.payment_failed`).
2. En `apps/api/.env`:
   - `PAYMENTS_ENABLED=true`
   - `PUBLICATION_PRICE_USD=3` (precio **obligatoriamente calculado en el servidor**)
   - `STRIPE_SECRET_KEY=<clave real>`
   - `STRIPE_WEBHOOK_SECRET=<whsec_... real del webhook>`
   - `CORS_ORIGIN=https://TU_DOMINIO` y `FRONTEND_URL=https://TU_DOMINIO` (sin barra final)
3. En `apps/web/.env`:
   - `VITE_PAYMENTS_ENABLED=true`
   - `VITE_PUBLICATION_PRICE_USD=3` (solo informativo; el cargo lo fija la API)
4. En `.env` (raíz, para PocketBase): `PAYMENTS_ENABLED=true` para que los hooks bloqueen
   `published = true` a usuarios no-admin hasta que el webhook confirme el pago.
5. Reinicia API, Web y PocketBase. Verifica:
   - `GET /stripe/config` → `{ "enabled": true, ... }`
   - Publicar propiedad crea una sesión de Stripe y redirige en la misma pestaña.
   - Tras pagar, el webhook marca `payments.status = completed` y `properties.published = true`
     (idempotente: reenviar el mismo evento no duplica el cambio).
   - La pestaña «Pagos» reaparece en `/admin` y `/success` muestra el importe verificado.
6. En producción, asegura `PB_ALLOW_LOCAL_ADMIN` ausente o `false`, `CORS_ORIGIN` exacto y
   credenciales rotadas si alguna vez se compartieron.

## 7. Roles, siembra de catálogo, Google OAuth 2.0 y VPS Hostinger

### Sembrar las 75 propiedades en PocketBase (para poder editarlas desde `/admin`)
Con PocketBase corriendo y el archivo `.env` configurado con `PB_SUPERUSER_EMAIL` y `PB_SUPERUSER_PASSWORD`:

```powershell
npm run seed:properties
```

Es idempotente (si ya existen, las omite). Al migrar, además se asegura la cuenta `superadmin` en la colección `users` usando `PB_OWNER_EMAIL`/`PB_OWNER_PASSWORD` (o `PB_SUPERUSER_EMAIL`/`PB_SUPERUSER_PASSWORD`).

### Habilitar "Continuar con Google" (Google Cloud Console + PocketBase)
1. Entra a **Google Cloud Console** (`APIs & Services -> Credentials -> Create Credentials -> OAuth client ID -> Web application`).
2. En **Authorized JavaScript origins**, agrega:
   - `http://localhost:3000` (local)
   - `https://TU_DOMINIO_VERCEL.vercel.app` (y tu dominio final)
3. En **Authorized redirect URIs**, agrega:
   - `http://localhost:8090/api/oauth2-redirect` (local)
   - `https://TU_SUBDOMINIO_PB/api/oauth2-redirect` (en tu VPS Hostinger)
4. Copia el `Client ID` y `Client Secret` en `.env`:
   - `GOOGLE_OAUTH_CLIENT_ID=...`
   - `GOOGLE_OAUTH_CLIENT_SECRET=...`
5. Al reiniciar PocketBase, el hook `security-rules.pb.js` activa automáticamente Google OAuth2 en la colección `users`. Todo usuario registrado con Google entra con rol `user` (usuario final).

### Conectar PocketBase en tu VPS Hostinger con Vercel
1. Sube `apps/pocketbase/` (con el binario Linux `./pocketbase`, `pb_migrations/`, `pb_hooks/` y `pb_data/`) al VPS de Hostinger.
2. Ejecuta PocketBase detrás de Nginx/Caddy con HTTPS en un subdominio (ej. `https://pb.tudominio.com`) como servicio `systemd`.
3. En **Vercel -> Project Settings -> Environment Variables**, agrega:
   - `VITE_PB_URL=https://pb.tudominio.com`
   - `VITE_WHATSAPP_NUMBER=573160494262`
   - `VITE_PAYMENTS_ENABLED=false`
4. Redespliega en Vercel para que los inicios de sesión, Google OAuth, panel de Super Admin (`/admin`), vendedores (`/seller`) y edición de propiedades funcionen en vivo.

