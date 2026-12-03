# AutoFlow

SaaS multi-negocio para autolavados en México: recepción por placa, caja con pago mixto y corte, asignación de lavador y bahía, aviso por WhatsApp, seguimiento del auto en vivo para el cliente (enlace/QR, sin app), lealtad por visitas o consumo acumulado y tablero del dueño.

## Roles

| Rol | Ve y hace |
| --- | --- |
| Dueño / Admin | Todo: tablero de ventas, precios por tipo de unidad, promociones, equipo, sucursales, ajustes |
| Recepción | Registra entradas, carril en vivo, asigna lavador, entrega, clientes |
| Caja | Lo de recepción + cobro (efectivo, tarjeta, transferencia o mixto), apertura y corte de caja |
| Lavador | Sólo sus autos asignados y el botón "Terminado" (vista para celular) |

Flujo de una orden: `RECIBIDO → EN_ESPERA (pagado) → EN_PROCESO (lavador/bahía) → TERMINADO (aviso WhatsApp) → ENTREGADO`. Con "Cobrar antes de lavar" desactivado en Ajustes, el cobro puede hacerse al entregar.

## Arquitectura

```
apps/api   NestJS 10 + Prisma 5 + MySQL 8   (REST /api + Socket.IO)
apps/web   React 18 + Vite                  (SPA: landing, operación, admin, seguimiento público /t/:token)
```

- **Multi-tenant en una sola base** (`tenantId` en cada tabla de negocio). El aislamiento se aplica en un solo lugar: una extensión de Prisma (`apps/api/src/common/prisma.service.ts`) inyecta y filtra `tenantId` en cada consulta usando el contexto de la petición (`AsyncLocalStorage`). Un modelo de negocio consultado sin contexto lanza error en lugar de devolver datos de otros.
- **Monolito modular**: módulos `auth`, `catalog`, `customers`, `orders`, `cash`, `loyalty`, `reports`, `staff`, `public`, `realtime`, `notifications`. Cada módulo puede extraerse a un servicio cuando el volumen lo pida.
- **Tiempo real**: salas Socket.IO por negocio (`t:{tenantId}`) y por orden pública (`o:{token}`).
- **WhatsApp**: `WHATSAPP_PROVIDER=link` (por defecto, enlace `wa.me` sin costo), `twilio` o `meta` (Cloud API) con sus credenciales en `.env`.
- **Lealtad**: motor puro y probado (`apps/api/src/modules/loyalty/engine.ts`); cupones de servicio gratis, % o monto, con vigencia.

Ruta de escalamiento: API sin estado → réplicas detrás de balanceador + `@socket.io/redis-adapter`; MySQL con réplicas de lectura para reportes; colas (BullMQ) para notificaciones; si un cliente grande lo requiere, su propia base cambiando sólo `DATABASE_URL` por tenant.

## Arranque rápido (Docker)

```bash
export JWT_SECRET=$(openssl rand -hex 32)
docker compose up --build
# Web: http://localhost:8080
```

La primera vez migra la base y carga el negocio demo. MySQL no se publica fuera de la red de Docker. En producción pon TLS (HTTPS) en tu balanceador o proxy frente al servicio `web`.

## Desarrollo local

Requisitos: Node 20, MySQL 8.

```bash
npm install
cp apps/api/.env.example apps/api/.env      # ajusta DATABASE_URL
echo "JWT_SECRET=$(openssl rand -hex 32)" >> apps/api/.env
npm run db:migrate                          # crea tablas
npm run db:seed                             # negocio demo con ~300 órdenes de historial
npm run dev:api                             # http://localhost:4000/api
npm run dev:web                             # http://localhost:5173
```

## Usuarios de prueba

Negocio demo **Autolavado La Ola** (código `la-ola`), contraseña de todos: `autoflow123`.

| Rol | Correo |
| --- | --- |
| Dueño / Admin | admin@laola.mx |
| Recepción | recepcion@laola.mx |
| Caja | caja@laola.mx |
| Lavador | lavador@laola.mx, pedro@laola.mx, brenda@laola.mx |

En `/entrar` hay botones para entrar con cada rol en un clic. Para probar el alta de un negocio nuevo usa `/registro`.

## Pruebas

```bash
npm test                    # pruebas unitarias del motor de lealtad
node scripts/smoke.mjs      # recorrido completo contra la API levantada (roles, cobro, lealtad, aislamiento)
```
