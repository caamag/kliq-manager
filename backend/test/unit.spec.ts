import { isValidDate, nowLocal, overlaps, toHHMM, toMin, weekdayOf } from '../src/common/time';
import { slugify } from '../src/auth/auth.service';
import { serializeHour } from '../src/establishment/establishment.service';
import { jwtSecret } from '../src/common/jwt-secret';

describe('jwtSecret', () => {
  it('usa o segredo configurado', () => {
    expect(jwtSecret({ JWT_SECRET: ' abc ', NODE_ENV: 'production' })).toBe('abc');
  });
  it('tem padrão fora de produção e exige o segredo em produção', () => {
    expect(jwtSecret({ NODE_ENV: 'test' })).toBe('dev-secret-local');
    expect(() => jwtSecret({ NODE_ENV: 'production', JWT_SECRET: ' ' })).toThrow(/JWT_SECRET/);
  });
});

describe('common/time', () => {
  it('converte HH:MM <-> minutos', () => {
    expect(toMin('09:30')).toBe(570);
    expect(toMin('00:00')).toBe(0);
    expect(toHHMM(570)).toBe('09:30');
    expect(toHHMM(5)).toBe('00:05');
  });

  it('calcula o dia da semana de uma data', () => {
    expect(weekdayOf('2026-12-06')).toBe(0); // domingo
    expect(weekdayOf('2026-12-08')).toBe(2); // terça
  });

  it('valida datas de verdade', () => {
    expect(isValidDate('2026-12-08')).toBe(true);
    expect(isValidDate('2026-02-30')).toBe(false);
    expect(isValidDate('08/12/2026')).toBe(false);
  });

  it('detecta sobreposição de intervalos', () => {
    expect(overlaps(600, 660, 630, 690)).toBe(true);
    expect(overlaps(600, 660, 660, 720)).toBe(false);
    expect(overlaps(600, 660, 540, 600)).toBe(false);
  });

  it('devolve data e minuto locais', () => {
    const now = nowLocal();
    expect(now.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(now.min).toBeGreaterThanOrEqual(0);
    expect(now.min).toBeLessThan(24 * 60);
  });
});

describe('slugify', () => {
  it('gera links limpos a partir do nome', () => {
    expect(slugify('Barbearia São João!')).toBe('barbearia-sao-joao');
    expect(slugify('  --Studio   Bella--  ')).toBe('studio-bella');
    expect(slugify('!!!')).toBe('estabelecimento');
  });
});

describe('serializeHour', () => {
  it('converte minutos para HH:MM', () => {
    expect(serializeHour({ id: 'x', establishmentId: 'y', weekday: 1, isOpen: true, openMin: 540, closeMin: 1140 })).toEqual({
      weekday: 1,
      isOpen: true,
      open: '09:00',
      close: '19:00',
    });
  });
});
