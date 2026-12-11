# Membrix · SaaS Multi-Tenant de Membresías y Servicios

Solución móvil segura integrada con la nube: cualquier persona registra su negocio (gimnasio, spa, barbería…), lo personaliza con su marca y ofrece a sus clientes una app para **agendar citas, consultar su membresía y recibir notificaciones en tiempo real**.

| Capa | Tecnología |
|---|---|
| App móvil | **Ionic 8 + Angular 18** (standalone) + Capacitor 6 (Android/iOS/Web) |
| API en la nube | **Node.js + Express** · JWT · bcrypt · Helmet · Rate-limit · Socket.IO · node-cron |
| Base de datos | **MySQL / MariaDB de XAMPP** |
| Notificaciones | Tiempo real (Socket.IO) + Push nativa FCM (opcional) + bandeja en BD |

```
membrix/
├── database/membrix.sql      ← Script de BD + datos demo (importar en phpMyAdmin)
├── backend/                  ← API REST (Node + Express)
│   ├── src/
│   │   ├── config/db.js            Pool MySQL
│   │   ├── middleware/             JWT, roles, errores
│   │   ├── routes/                 auth · public · admin/* · client
│   │   ├── services/               reglas de negocio, notificaciones, socket, push
│   │   └── jobs/scheduler.js       recordatorios y vencimientos automáticos
│   ├── api.http               ← Pruebas del API desde VS Code
│   └── .env                   ← Configuración (ya lista para XAMPP)
└── mobile/                   ← App Ionic + Angular
    └── src/app/
        ├── core/                   servicios, guards, interceptor, modelos
        ├── shared/                 pipes
        └── pages/
            ├── welcome, auth/      bienvenida, login/registro, catálogo de negocios
            ├── admin/              Módulo A (dueño)
            └── client/             Módulo B (cliente final)
```

---

## 1. Requisitos

- **XAMPP** (Apache no es necesario, solo **MySQL**)
- **Node.js 18 o superior** → https://nodejs.org
- **Visual Studio Code**
- Ionic CLI (opcional): `npm i -g @ionic/cli`

## 2. Base de datos (XAMPP)

1. Abre el panel de XAMPP y pulsa **Start** en **MySQL**.
2. Entra a http://localhost/phpmyadmin (o arranca Apache para usarlo).
3. Pestaña **Importar** → selecciona `database/membrix.sql` → **Continuar**.
4. Se crea la base `membrix_db` con 2 negocios demo, clientes, planes, citas y notificaciones.

> Si tu usuario `root` de MySQL tiene contraseña, escríbela en `backend/.env` → `DB_PASSWORD=`.

## 3. API (backend)

Abre VS Code en la carpeta `membrix` (o abre `membrix.code-workspace`) y en una terminal:

```bash
cd backend
npm install
npm run dev        # o: npm start
```

Debes ver:

```
🚀 Membrix API escuchando en http://localhost:3000/api
🗄️  Conectado a MySQL (membrix_db)
⏱️  Tareas programadas activas (recordatorios y vigencias)
```

Comprueba en el navegador: http://localhost:3000/api/health

## 4. App Ionic (frontend)

En otra terminal:

```bash
cd mobile
npm install
npm start          # o: ionic serve
```

Abre http://localhost:4200 . Para verla como celular: F12 → icono de dispositivo móvil.

### Cuentas demo

| Rol | Negocio | Correo | Contraseña |
|---|---|---|---|
| Dueño | Titan Gym | `admin@titangym.com` | `Admin123*` |
| Cliente | Titan Gym | `cliente@demo.com` | `Cliente123*` |
| Dueño | Zen Spa | `admin@zenspa.com` | `Admin123*` |
| Cliente | Zen Spa | `cliente@demo.com` | `Cliente123*` |

> El mismo correo puede ser cliente de varios negocios con datos totalmente aislados (multi-tenant).

**Prueba el tiempo real:** abre el panel del dueño en una ventana y la app del cliente en otra (ventana de incógnito). Cuando el cliente agenda, al dueño le llega la cita al instante; cuando el dueño confirma o envía una promoción, el cliente recibe la notificación sin recargar.

## 5. Generar la app Android (APK)

```bash
cd mobile
npx cap add android
npm run android      # compila, sincroniza y abre Android Studio
```

En un celular físico cambia `localhost` por la IP de tu PC en `mobile/src/environments/environment.ts` y `environment.prod.ts` (ej. `http://192.168.1.70:3000/api`). PC y celular deben estar en la misma red Wi-Fi.

### Push nativas con Firebase (opcional)

1. Crea un proyecto en https://console.firebase.google.com y agrega una app Android con id `com.membrix.app`.
2. Descarga `google-services.json` → cópialo a `mobile/android/app/`.
3. En Configuración → Cuentas de servicio → **Generar nueva clave privada** → guarda el archivo como `backend/firebase-service-account.json`.
4. Reinicia el API: verás `🔔 Firebase Cloud Messaging activo`.

Sin Firebase todo sigue funcionando: las notificaciones llegan en tiempo real por Socket.IO, se muestran como notificación local del sistema y quedan en la bandeja de avisos.

---

## Cumplimiento de requerimientos

### A. Módulo Administrador / Dueño
| Requerimiento | Implementación |
|---|---|
| A.1 Registro Multi-Tenant | `Crear mi negocio` → `POST /auth/register-business` crea tenant + dueño + horario por defecto. Cada consulta filtra por `tenant_id` tomado del JWT. |
| A.2 Branding | **Mi marca**: nombre, giro, logotipo (subida de imagen), paleta de 3 colores con presets y vista previa en vivo. **Servicios** (catálogo y precios) y **Horarios** de atención por día. |
| A.3 Membresías y planes | **Planes**: precio, vigencia, visitas, % de descuento, multiplicador de puntos y beneficios. **Clientes → detalle**: asignar, renovar (sin perder días), cancelar, check-in y canje de puntos. **Membresías**: control de vigencias, por vencer y renovación. Vencimiento automático por cron. |
| A.4 Agenda y personal | **Agenda** por día con filtros, asignación de personal, cambio de estatus (pendiente, confirmada, en atención, completada, no asistió, cancelada). **Personal** con servicios que atiende y color. |

### B. Módulo Cliente Final
| Requerimiento | Implementación |
|---|---|
| B.1 Catálogo y selección de negocio | Buscador de negocios → pantalla con la marca del negocio → login/registro remoto. La app entera adopta los colores y logo del negocio. |
| B.2 Agendamiento en tiempo real | Asistente de 4 pasos: servicio → profesional (o cualquiera) → día y horario libre calculado en el servidor → confirmación. Valida contra doble reservación. |
| B.3 Consulta de membresía | Credencial digital, vigencia, visitas usadas, beneficios, nivel y puntos acumulados, historial de visitas y de membresías, planes disponibles. |
| B.4 Notificaciones push | Confirmación de citas, recordatorio 24 h antes, aviso de membresía por vencer y promociones desde el panel. Entrega por Socket.IO + FCM + notificación local + bandeja. |

### Seguridad
- Contraseñas con **bcrypt**, sesiones con **JWT** (expiración configurable).
- **Aislamiento multi-tenant**: el `tenant_id` siempre se toma del token, nunca del cliente.
- Control de acceso por **rol** (owner / client) en API y en la app (guards).
- **Consultas parametrizadas** (anti SQL-Injection), **Helmet**, **CORS** configurable y **rate-limit** en login.
- Validación de archivos subidos (tipo y tamaño).

## Endpoints principales

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/auth/register-business` | Registro de negocio + dueño |
| POST | `/api/auth/login-owner` · `/login-client` | Inicio de sesión |
| POST | `/api/auth/register-client` | Registro de cliente en un negocio |
| GET | `/api/public/tenants` · `/tenants/:slug` | Catálogo de negocios |
| GET | `/api/admin/dashboard` | KPIs del negocio |
| GET/PUT | `/api/admin/business` · POST `/business/logo` | Branding |
| GET/PUT | `/api/admin/hours` | Horarios |
| CRUD | `/api/admin/services` · `/staff` · `/plans` | Catálogo |
| GET/POST | `/api/admin/clients` · `/clients/:id` · `/checkin` · `/redeem` | Clientes |
| GET/POST | `/api/admin/memberships` · `/:id/renew` · `/:id/cancel` | Membresías |
| GET/PUT | `/api/admin/appointments` | Agenda y estatus |
| GET/POST | `/api/admin/promotions` | Promociones push |
| GET | `/api/client/home` · `/services` · `/staff` · `/availability` | App cliente |
| GET/POST/PUT | `/api/client/appointments` · `/:id/cancel` | Citas del cliente |
| GET | `/api/client/membership` | Membresía, visitas y puntos |
| GET/PUT | `/api/client/notifications` | Bandeja de notificaciones |

Puedes probarlos todos desde `backend/api.http` con la extensión **REST Client** de VS Code.

## Solución de problemas

| Problema | Solución |
|---|---|
| `No se pudo conectar a MySQL` | Enciende MySQL en XAMPP e importa `membrix.sql`. Revisa `DB_PASSWORD` en `.env`. |
| La app dice "No hay conexión con el servidor" | Verifica que el API esté corriendo en el puerto 3000. |
| Puerto 3306 ocupado | Cambia el puerto en XAMPP y en `DB_PORT` del `.env`. |
| En el celular no conecta | Usa la IP de tu PC en `environment.ts` y permite el puerto 3000 en el firewall de Windows. |
