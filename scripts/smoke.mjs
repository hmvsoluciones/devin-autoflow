// Prueba de humo de punta a punta contra una API en ejecución (usa el seed demo).
// Uso: API=http://localhost:4000/api node scripts/smoke.mjs
const API = process.env.API ?? 'http://localhost:4000/api';
let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? '✔' : '✘'} ${msg}`); if (!cond) failures++; };

async function call(method, path, body, token) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  return { status: res.status, data };
}
const login = async (email) => (await call('POST', '/auth/login', { email, password: 'autoflow123' })).data.token;

const admin = await login('admin@laola.mx');
const recepcion = await login('recepcion@laola.mx');
const caja = await login('caja@laola.mx');
const lavador = await login('lavador@laola.mx');
ok(admin && recepcion && caja && lavador, 'login de los 4 roles');

const cat = (await call('GET', '/catalog', null, recepcion)).data;
const sedan = cat.vehicleTypes.find((v) => v.name === 'Sedán');
const completo = cat.services.find((s) => s.name === 'Lavado completo');
const rines = cat.services.find((s) => s.name === 'Rines y llantas');
ok(sedan && completo && rines, 'catálogo con tipos de unidad y servicios');

ok((await call('GET', '/reports/dashboard', null, caja)).status === 403, 'caja no puede ver reportes del dueño');
ok((await call('POST', '/orders', {}, lavador)).status === 403, 'lavador no puede registrar entradas');

const plate = `SMK${Math.floor(Math.random() * 900 + 100)}A`;
const created = await call('POST', '/orders', {
  customer: { phone: '55 1111 2222', name: 'Cliente Prueba' },
  vehicle: { plate, vehicleTypeId: sedan.id, brand: 'Nissan', model: 'Versa', color: 'Blanco' },
  serviceIds: [completo.id, rines.id],
}, recepcion);
const order = created.data;
ok(created.status === 201 && order.status === 'RECIBIDO' && order.total === 260, `recepción registra orden folio ${order?.folio} por $${order?.total}`);

ok((await call('POST', `/orders/${order.id}/assign`, { washerId: 'x' }, recepcion)).status === 400, 'no se asigna lavador antes de cobrar (cobro anticipado)');

let cash = (await call('GET', '/cash/current', null, caja)).data;
if (!cash) cash = (await call('POST', '/cash/open', { openingAmount: 500 }, caja)).data;
ok(cash?.id, 'caja abierta');

const bad = await call('POST', `/orders/${order.id}/pay`, { payments: [{ method: 'EFECTIVO', amount: 100, tendered: 100 }] }, caja);
ok(bad.status === 400, 'rechaza pago que no cuadra con el total');

const paid = await call('POST', `/orders/${order.id}/pay`, {
  payments: [{ method: 'EFECTIVO', amount: 160, tendered: 200 }, { method: 'TARJETA', amount: 100, reference: '4242' }],
}, caja);
ok(paid.status === 201 && paid.data.order.paymentStatus === 'PAGADO' && paid.data.order.status === 'EN_ESPERA', 'caja cobra con pago mixto');
ok(paid.data.order.payments.find((p) => p.method === 'EFECTIVO')?.change === 40, 'calcula cambio $40');

const washers = (await call('GET', '/users/washers', null, recepcion)).data;
const luis = washers.find((w) => w.name.startsWith('Luis'));
const other = washers.find((w) => !w.name.startsWith('Luis'));
const assigned = await call('POST', `/orders/${order.id}/assign`, { washerId: luis.id, bay: 2 }, recepcion);
ok(assigned.data.status === 'EN_PROCESO' && assigned.data.washer.id === luis.id, 'asigna lavador y bahía');

const lavadorOther = await login(other.name.startsWith('Pedro') ? 'pedro@laola.mx' : 'brenda@laola.mx');
ok((await call('POST', `/orders/${order.id}/finish`, null, lavadorOther)).status === 403, 'otro lavador no puede terminar la orden ajena');

const finished = await call('POST', `/orders/${order.id}/finish`, null, lavador);
ok(finished.data.status === 'TERMINADO', 'lavador marca terminado');
const notif = finished.data.notifications[0];
ok(notif && notif.to === '525511112222' && notif.link.startsWith('https://wa.me/525511112222'), 'genera aviso de WhatsApp al cliente');

const track = await call('GET', `/public/track/${order.publicToken}`);
ok(track.status === 200 && track.data.status === 'TERMINADO' && track.data.vehicle.plate === plate && !track.data.customer.includes('Prueba'), 'página pública de seguimiento sin datos sensibles');
ok(track.data.loyalty.length >= 2, 'cliente ve su progreso de lealtad');

const delivered = await call('POST', `/orders/${order.id}/deliver`, null, caja);
ok(delivered.data.status === 'ENTREGADO', 'entrega del vehículo');
ok((await call('POST', `/public/track/${order.publicToken}/rating`, { rating: 5, feedback: 'Excelente' })).status === 201, 'cliente califica el servicio');

// Lealtad: la 6ª va por la casa — 5 visitas pagadas generan cupón
const loyaltyPlate = `LEA${Math.floor(Math.random() * 900 + 100)}B`;
const phone = `55${Math.floor(Math.random() * 9e7 + 1e7)}`;
let lastEarned = [];
for (let i = 0; i < 5; i++) {
  const o = (await call('POST', '/orders', { customer: { phone, name: 'Fiel Cliente' }, vehicle: { plate: loyaltyPlate, vehicleTypeId: sedan.id }, serviceIds: [completo.id] }, recepcion)).data;
  lastEarned = (await call('POST', `/orders/${o.id}/pay`, { payments: [{ method: 'TARJETA', amount: o.total }] }, caja)).data.earned;
}
ok(lastEarned.some((e) => e.name.includes('6ª')), `5ª visita emite cupón ${lastEarned[0]?.code}`);
const code = lastEarned.find((e) => e.name.includes('6ª')).code;
const sixth = (await call('POST', '/orders', { customer: { phone, name: 'Fiel Cliente' }, vehicle: { plate: loyaltyPlate, vehicleTypeId: sedan.id }, serviceIds: [completo.id, rines.id] }, recepcion)).data;
const quote = (await call('POST', `/orders/${sixth.id}/quote`, { rewardCode: code }, caja)).data;
ok(quote.discount === 170 && quote.total === 90, 'cupón descuenta el lavado completo');
const redeemed = await call('POST', `/orders/${sixth.id}/pay`, { rewardCode: code, payments: [{ method: 'TRANSFERENCIA', amount: 90 }] }, caja);
ok(redeemed.data.order.total === 90, 'cobro con cupón aplicado');
ok((await call('POST', `/orders/${sixth.id}/quote`, { rewardCode: code }, caja)).status === 400, 'cupón no se puede reutilizar');

// Aislamiento multi-tenant
const signup = await call('POST', '/auth/signup', { businessName: `Lavado Rival ${Date.now()}`, name: 'Otro Dueño', email: `rival${Date.now()}@test.mx`, password: 'secreta123' });
ok(signup.status === 201, 'alta de nuevo negocio (SaaS self-service)');
const rival = signup.data.token;
ok((await call('GET', `/orders/${order.id}`, null, rival)).status === 404, 'otro negocio no puede ver órdenes ajenas');
const rivalCat = (await call('GET', '/catalog', null, rival)).data;
ok(rivalCat.services.length === 7 && rivalCat.prices.length > 30, 'nuevo negocio arranca con catálogo y precios');
ok((await call('GET', '/customers?q=Fiel', null, rival)).data.total === 0, 'clientes aislados por negocio');

const dash = (await call('GET', '/reports/dashboard', null, admin)).data;
ok(dash.kpis.revenue > 0 && dash.series.length === 14 && dash.washers.length === 3, `tablero del dueño: ${dash.kpis.cars} autos, $${dash.kpis.revenue}`);

const closeable = (await call('GET', '/cash/current', null, caja)).data;
ok(closeable.byMethod.EFECTIVO >= 160, 'corte de caja suma efectivo cobrado');

console.log(failures ? `\n${failures} verificación(es) fallaron` : '\nTodo en orden');
process.exit(failures ? 1 : 0);
