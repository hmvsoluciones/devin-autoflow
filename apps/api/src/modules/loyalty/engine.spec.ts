import { accrue, rewardDiscount } from './engine';

describe('accrue', () => {
  it('cuenta visitas y emite recompensa al llegar al umbral', () => {
    expect(accrue('VISITAS', 5, 3, 200)).toEqual({ accumulated: 4, earned: 0 });
    expect(accrue('VISITAS', 5, 4, 200)).toEqual({ accumulated: 0, earned: 1 });
  });

  it('acumula consumo y conserva el excedente', () => {
    expect(accrue('CONSUMO', 1500, 1400, 250)).toEqual({ accumulated: 150, earned: 1 });
  });

  it('puede emitir varias recompensas en un solo ticket grande', () => {
    expect(accrue('CONSUMO', 1000, 0, 2300)).toEqual({ accumulated: 300, earned: 2 });
  });

  it('ignora umbrales inválidos', () => {
    expect(accrue('VISITAS', 0, 2, 100)).toEqual({ accumulated: 2, earned: 0 });
  });
});

describe('rewardDiscount', () => {
  const items = [
    { serviceId: 'completo', price: 170 },
    { serviceId: 'motor', price: 200 },
  ];

  it('porcentaje sobre el subtotal', () => {
    expect(rewardDiscount({ rewardType: 'PORCENTAJE', rewardValue: 15 }, items)).toBe(55.5);
  });

  it('monto fijo nunca excede el subtotal', () => {
    expect(rewardDiscount({ rewardType: 'MONTO', rewardValue: 1000 }, items)).toBe(370);
  });

  it('servicio gratis específico', () => {
    expect(rewardDiscount({ rewardType: 'SERVICIO_GRATIS', rewardValue: 0, serviceId: 'completo' }, items)).toBe(170);
  });

  it('servicio gratis que no está en el ticket no descuenta', () => {
    expect(rewardDiscount({ rewardType: 'SERVICIO_GRATIS', rewardValue: 0, serviceId: 'otro' }, items)).toBe(0);
  });

  it('servicio gratis genérico toma el más caro', () => {
    expect(rewardDiscount({ rewardType: 'SERVICIO_GRATIS', rewardValue: 0 }, items)).toBe(200);
  });
});
