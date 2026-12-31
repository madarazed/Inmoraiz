# Contexto Integral y Guía de Despliegue: Inmoraiz (`vargas`)

> **Última actualización:** 2026-12-31  
> **Repositorio GitHub:** `https://github.com/madarazed/Inmoraiz.git` (rama `main`)  
> **Vista previa actual (Staging):** Vercel (`inmoraiz-preview.vercel.app`)  
> **Nombre comercial:** Inmoraiz (*"Vende | Alquila | Encuentra tu raíz"*)  
> **Contacto oficial:** WhatsApp `+57 316 049 4262` (`573160494262`) · Instagram `https://www.instagram.com/inmoraiz_` · Email `info@inmoraiz.com`  
> **Estado de la pasarela de pagos:** **Desactivada / oculta por diseño** (`PAYMENTS_ENABLED=false` / `VITE_PAYMENTS_ENABLED=false`), lista para activarse cuando el negocio lo decida.

---

## 1. Arquitectura General y Stack Tecnológico

Monorepo con **npm workspaces** (`apps/*`) compuesto por 3 servicios y suite de verificación:

```text
c:\proyectos\vargas\
├── apps/
│   ├── web/              # Frontend SPA (React 18 + Vite 7 + Tailwind + Framer Motion + Canvas 3D Globe/Map)
│   │   ├── public/
│   │   │   ├── inmoraiz-emblem.png   # Emblema oficial local (logo, favicon y Open Graph)
│   │   │   └── propiedades/          # 1,379 fotos reales de las 75 propiedades migradas (~230 MB)
│   │   └── src/
│   ├── api/              # Backend auxiliar Express 5 (Stripe Checkout, Webhooks, Healthcheck)
│   └── pocketbase/       # BaaS principal (PocketBase v0.39.8: SQLite, Auth, OAuth2, Storage, Hooks, Migraciones)
│       ├── pb_migrations/            # Esquema completo (4 roles, vendedores, logs, workflows)
│       ├── pb_hooks/                 # Reglas de seguridad RBAC (`security-rules.pb.js` + `rbac-helpers.js`)
│       ├── seed_users.mjs            # Script idempotente para crear 1 usuario base por cada rol (4 roles)
│       └── seed_properties.mjs       # Script idempotente para sembrar las 75 propiedades en PocketBase
├── tests/
│   └── verify.mjs        # Suite de verificación (filtros, geoUtils, API, Stripe oculto/activo, webhooks)
├── vercel.json           # Rewrites SPA para despliegue en Vercel
├── HOW-TO-RUN.md         # Referencia de ejecución local, OAuth y activación futura de pagos
└── context.md            # Este documento (arquitectura + cuentas base + guía de despliegue a producción)
```

### Stack Tecnológico

| Capa | Tecnología | Detalle |
| :--- | :--- | :--- |
| **Runtime** | Node.js 22+ | npm workspaces (`apps/web`, `apps/api`, `apps/pocketbase`) |
| **Frontend** | React 18 + Vite 7 + React Router 7 | Tailwind CSS, Radix/shadcn, Framer Motion, Lenis smooth scroll |
| **Idiomas (i18n)** | `LanguageContext` propio | Trilingüe completo: **Español (`es`)**, **Inglés (`en`)**, **Italiano (`it`)** |
| **Temas** | `ThemeContext` | Modo Claro y Modo Oscuro sincronizados con barra flotante y espacio continuo |
| **Globo 3D y Mapa** | Motor propio HTML5 Canvas 2D | Globo 3D satelital progresivo 2K, nubes dinámicas, auroras procedurales multicolor, campo magnético dipolar cada 60s, alternancia Luna 3D ↔ Satélite Inmoraiz, mapa 2D Calles (OSM) y Satélite (Esri) |
| **Fondo Espacial** | `SpaceBackdrop.jsx` | Estrellas 3 capas, estrellas fugaces, 2 galaxias lejanas, constelaciones efímeras y micro-destellos fuera de la zona del texto de bienvenida |
| **Backend API** | Express 5 + Helmet + CORS + Stripe SDK | Listo para pagos cuando `PAYMENTS_ENABLED=true` |
| **Base de Datos** | PocketBase v0.39.8 (SQLite embebido) | Auth correo/contraseña + Google OAuth 2.0, Storage, Hooks JS y Migraciones |

---

## 2. Estado de Pantallas, Roles y Usuarios Base

Las **4 interfaces de usuario** están implementadas, protegidas con RBAC (frontend + reglas de PocketBase + `pb_hooks/security-rules.pb.js`) y listas para operar:

| Rol | Identificador (`users.role`) | Panel principal | Capacidades principales |
| :--- | :--- | :--- | :--- |
| **1. Dueño / Super Admin** | `superadmin` | `/admin` (`AdminDashboardPage.jsx`) | Control total: KPIs en vivo, aprobar/rechazar/publicar/destacar/editar/eliminar las 75+ propiedades, asignar vendedores, gestionar reservas/visitas, crear/editar/suspender cuentas de `admin`, `seller` y `user`, ver auditoría (`activity_logs`). |
| **2. Administrador** | `admin` | `/admin` (`AdminDashboardPage.jsx`) | Gestión operativa de propiedades, aprobación de anuncios, asignación de vendedores, control de reservas/visitas y soporte a cuentas (sin alterar cuentas `superadmin`). |
| **3. Vendedor / Asesor** | `seller` | `/seller` (`SellerDashboardPage.jsx`) | Ver propiedades asignadas y propias, publicar/editar inmuebles, actualizar estado comercial (`available` / `reserved` / `sold` / `rented`), gestionar sus reservas/visitas con botón directo a WhatsApp y editar su perfil/bio. |
| **4. Cliente Final** | `user` | `/dashboard` (`UserDashboardPage.jsx`) | Registro e inicio de sesión con correo o **Google OAuth 2.0** (`/login`, `/signup`), publicar su propiedad (queda en revisión para aprobación del equipo), ver el estado de sus publicaciones y visitas agendadas, y editar su perfil. |

### Usuarios base (generados automáticamente con `npm run seed:users`)

Al ejecutar `npm run seed:users` (o `npm run seed:all` junto con las 75 propiedades) contra el PocketBase del servidor, se crean de forma idempotente estas 4 cuentas base (personalizables por variables de entorno `SEED_*`):

| Rol | Correo por defecto | Contraseña inicial por defecto | Ruta al iniciar sesión |
| :--- | :--- | :--- | :--- |
| **Super Admin (Dueño)** | `dueno@inmoraiz.com` | `Inmoraiz.Super2026!` | `/admin` |
| **Administrador** | `admin@inmoraiz.com` | `Inmoraiz.Admin2026!` | `/admin` |
| **Vendedor / Asesor** | `vendedor@inmoraiz.com` | `Inmoraiz.Seller2026!` | `/seller` |
| **Cliente** | `cliente@inmoraiz.com` | `Inmoraiz.Cliente2026!` | `/dashboard` |

> **Seguridad obligatoria:** Cambia todas estas contraseñas inmediatamente tras el primer inicio de sesión en producción (o define tus contraseñas reales en `.env` con `SEED_SUPERADMIN_PASSWORD`, `SEED_ADMIN_PASSWORD`, `SEED_SELLER_PASSWORD`, `SEED_CLIENT_PASSWORD` antes de ejecutar el seed).

---

## 3. Verificación y Estado Actual

- `npm run build`: compila limpio (`dist/apps/web`).
- `npm run lint`: 0 errores en `apps/web` y `apps/api`.
- `npm run verify`: 5/5 bloques verificados (filtros seguros, coordenadas/precios, `/health`, `/stripe/config`, checkout y firma webhook).
- **Pasarela de pago:** oculta (`PAYMENTS_ENABLED=false`). Las publicaciones no cobran ni muestran precios de publicación; las de clientes quedan en revisión y las de staff se publican directo.
- **Activos locales:** logo, favicon y vista previa Open Graph apuntan a `/inmoraiz-emblem.png` (sin dependencias externas de `horizons-cdn.hostinger.com`). Las 75 propiedades y 1,379 fotos están en `apps/web/public/propiedades/` y listas para sembrarse en PocketBase.

---

## 4. Guía Paso a Paso de Despliegue a Producción Real (Hostinger VPS + Dominio)

Arquitectura recomendada para costo mínimo y máximo rendimiento:
- **Backend (PocketBase + API Express):** en tu **VPS de Hostinger** (Ubuntu 22.04/24.04) bajo `https://api.tudominio.com` (o subrutas `/hcgi/platform` y `/hcgi/api` en el mismo dominio).
- **Frontend (React SPA):** en **Vercel** conectado a `https://github.com/madarazed/Inmoraiz.git` con tu dominio propio (`https://tudominio.com`), o servido como estático desde Nginx en el mismo VPS.

---

### Paso 1: Preparar DNS del dominio (Hostinger / Cloudflare)

En el panel DNS de tu dominio (`tudominio.com`), crea:
- Si usas **Vercel** para el frontend:
  - Registro `A` `@` → `76.76.21.21` (o los registros que indique Vercel al agregar el dominio).
  - Registro `CNAME` `www` → `cname.vercel-dns.com`.
- Para el **VPS de Hostinger** (PocketBase + API):
  - Registro `A` `api` → `IP_PUBLICA_DE_TU_VPS` (ej. `api.tudominio.com`).

---

### Paso 2: Instalar dependencias y clonar el proyecto en el VPS (Ubuntu)

Conéctate por SSH al VPS (`ssh root@IP_DE_TU_VPS`) y ejecuta:

```bash
# 1. Actualizar sistema e instalar Node.js 22, Caddy (HTTPS automático) y utilidades
apt update && apt upgrade -y
apt install -y git curl unzip caddy
curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
apt install -y nodejs
node -v   # Debe mostrar v22.x

# 2. Clonar repositorio e instalar dependencias
mkdir -p /var/www && cd /var/www
git clone https://github.com/madarazed/Inmoraiz.git inmoraiz
cd /var/www/inmoraiz
npm install
chmod +x apps/pocketbase/pocketbase
```

---

### Paso 3: Configurar variables de entorno de producción en el VPS

Crea los archivos `.env` (nunca los subas a Git):

1. **`/var/www/inmoraiz/.env`** (raíz / PocketBase):
```env
PB_URL=http://127.0.0.1:8090
PB_SUPERUSER_EMAIL=superadmin@tudominio.com
PB_SUPERUSER_PASSWORD=PON_UNA_CLAVE_FUERTE_AQUI
PB_ENCRYPTION_KEY=GENERA_32_CARACTERES_ALEATORIOS_SEGUROS
PB_ALLOW_LOCAL_ADMIN=false
PAYMENTS_ENABLED=false
```

2. **`/var/www/inmoraiz/apps/api/.env`**:
```env
NODE_ENV=production
PORT=3001
PB_URL=http://127.0.0.1:8090
PB_SUPERUSER_EMAIL=superadmin@tudominio.com
PB_SUPERUSER_PASSWORD=LA_MISMA_CLAVE_DE_ARRIBA
CORS_ORIGIN=https://tudominio.com,https://www.tudominio.com
FRONTEND_URL=https://tudominio.com
PAYMENTS_ENABLED=false
PUBLICATION_PRICE_USD=3
```

---

### Paso 4: Inicializar PocketBase, crear superusuario y sembrar usuarios + 75 propiedades

```bash
cd /var/www/inmoraiz

# 1. Crear el superusuario técnico de PocketBase (debe coincidir con PB_SUPERUSER_*)
./apps/pocketbase/pocketbase superuser upsert superadmin@tudominio.com "PON_UNA_CLAVE_FUERTE_AQUI" --dir=apps/pocketbase/pb_data

# 2. Levantar PocketBase temporalmente para aplicar migraciones y sembrar datos
node apps/pocketbase/run.js &
PB_PID=$!
sleep 4

# 3. Sembrar los 4 usuarios base (superadmin, admin, seller, user) y las 75 propiedades
npm run seed:all

# 4. Detener el proceso temporal (luego lo administrará systemd)
kill $PB_PID
```

---

### Paso 5: Dejar PocketBase y API corriendo 24/7 con `systemd`

Crea `/etc/systemd/system/inmoraiz-pb.service`:
```ini
[Unit]
Description=Inmoraiz PocketBase
After=network.target

[Service]
Type=simple
WorkingDirectory=/var/www/inmoraiz
ExecStart=/usr/bin/node /var/www/inmoraiz/apps/pocketbase/run.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Crea `/etc/systemd/system/inmoraiz-api.service`:
```ini
[Unit]
Description=Inmoraiz Express API
After=network.target inmoraiz-pb.service

[Service]
Type=simple
WorkingDirectory=/var/www/inmoraiz/apps/api
ExecStart=/usr/bin/node /var/www/inmoraiz/apps/api/src/main.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
```

Activa y arranca ambos servicios:
```bash
systemctl daemon-reload
systemctl enable --now inmoraiz-pb inmoraiz-api
systemctl status inmoraiz-pb inmoraiz-api --no-pager
curl -s http://127.0.0.1:3001/health
```

---

### Paso 6: Configurar HTTPS automático con Caddy en el VPS

Edita `/etc/caddy/Caddyfile`:
```caddy
api.tudominio.com {
    encode gzip zstd

    # API Express (health + futuros pagos)
    handle_path /hcgi/api/* {
        reverse_proxy 127.0.0.1:3001
    }

    # PocketBase (Auth, OAuth2, Colecciones, Storage)
    handle_path /hcgi/platform/* {
        reverse_proxy 127.0.0.1:8090
    }

    # Acceso directo al panel técnico de PocketBase (opcional)
    reverse_proxy 127.0.0.1:8090
}
```

Recarga Caddy:
```bash
systemctl reload caddy
curl -s https://api.tudominio.com/hcgi/api/health
```
Caddy emitirá y renovará automáticamente tu certificado SSL Let's Encrypt.

---

### Paso 7: Conectar el Frontend en Vercel a tu VPS y Dominio

En **Vercel → Tu Proyecto → Settings → Environment Variables**, agrega:

| Variable | Valor |
| :--- | :--- |
| `VITE_PB_URL` | `https://api.tudominio.com/hcgi/platform` |
| `VITE_API_URL` | `https://api.tudominio.com/hcgi/api` |
| `VITE_PAYMENTS_ENABLED` | `false` |
| `VITE_WHATSAPP_NUMBER` | `573160494262` |

Luego haz **Redeploy** en Vercel y conecta tu dominio (`tudominio.com`) en **Settings → Domains**.

---

### Paso 8: Activar "Continuar con Google" (OAuth 2.0) y Correo SMTP

1. **Google OAuth 2.0 (Clientes):**
   - Ve a [Google Cloud Console](https://console.cloud.google.com/) → **APIs y servicios → Credenciales → Crear ID de cliente OAuth (Aplicación web)**.
   - En **URI de redirección autorizados**, agrega:
     `https://api.tudominio.com/hcgi/platform/api/oauth2-redirect`
   - Copia **Client ID** y **Client Secret**.
   - Entra al panel de PocketBase (`https://api.tudominio.com/_/`), ve a **Collections → `users` → Edit → Options → OAuth2 → Add provider → Google**, pega el Client ID y Client Secret y guarda.
2. **SMTP (Correo corporativo de Hostinger):**
   - En PocketBase (`https://api.tudominio.com/_/`), ve a **Settings → Mail settings**, activa **Use SMTP mail server** y coloca los datos SMTP de tu correo de Hostinger (`smtp.hostinger.com`, puerto `465` SSL) para recuperación de contraseñas y notificaciones.

---

### Paso 9: Backups automáticos diarios de la base de datos

En el VPS, ejecuta `crontab -e` y agrega un respaldo diario a las 3:00 AM (conservando los últimos 14 días):

```cron
0 3 * * * mkdir -p /var/backups/inmoraiz && tar -czf /var/backups/inmoraiz/pb_data_$(date +\%F).tar.gz -C /var/www/inmoraiz/apps/pocketbase pb_data && find /var/backups/inmoraiz -name "pb_data_*.tar.gz" -mtime +14 -delete
```

---

### Checklist final de verificación en producción

- [ ] `https://tudominio.com` carga con globo 3D, auroras, campo magnético, Luna/Satélite Inmoraiz, 75 propiedades y fotos.
- [ ] `https://api.tudominio.com/hcgi/api/health` responde `{"status":"ok"}`.
- [ ] `https://api.tudominio.com/hcgi/api/stripe/config` responde `{"enabled":false,...}` (pasarela oculta).
- [ ] Inicio de sesión probado con los 4 roles (`dueno@inmoraiz.com` → `/admin`, `admin@inmoraiz.com` → `/admin`, `vendedor@inmoraiz.com` → `/seller`, `cliente@inmoraiz.com` → `/dashboard`) y contraseñas rotadas.
- [ ] Botón **Continuar con Google** probado en `/login` y `/signup`.
- [ ] Publicación de prueba + aprobación desde `/admin` + solicitud de visita + WhatsApp verificados en celular real.

---

## 5. Credenciales Base de los 4 Tipos de Usuario (`npm run seed:users`)

Estas cuentas se crean automáticamente al ejecutar `npm run seed:users` (o `npm run seed:all`) en el VPS de producción:

| Tipo de Usuario | Rol (`users.role`) | Correo electrónico | Contraseña inicial | Panel al entrar |
| :--- | :--- | :--- | :--- | :--- |
| **Super Admin (Dueño)** | `superadmin` | `dueno@inmoraiz.com` | `Inmoraiz.Super2026!` | `/admin` |
| **Administrador** | `admin` | `admin@inmoraiz.com` | `Inmoraiz.Admin2026!` | `/admin` |
| **Vendedor / Asesor** | `seller` | `vendedor@inmoraiz.com` | `Inmoraiz.Seller2026!` | `/seller` |
| **Cliente Final** | `user` | `cliente@inmoraiz.com` | `Inmoraiz.Cliente2026!` | `/dashboard` |

> **Nota de seguridad:** Los clientes finales también pueden ingresar o registrarse con **Google OAuth 2.0** una vez configurado el Paso 8. Cambia estas 4 contraseñas iniciales inmediatamente después del primer inicio de sesión en producción.

