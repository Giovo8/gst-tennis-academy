/**
 * @jest-environment node
 *
 * Test per gli helper dei campi data digitabili e delle voci della timeline campi.
 */
import { displayToIso, isoToDisplay } from '@/lib/utils/dateInput';
import { formatEntryTimeRange, getEntryStatusLabel } from '@/lib/bookings/bookingStatus';

describe('isoToDisplay / displayToIso', () => {
  it('converte tra aaaa-mm-gg e gg/mm/aaaa', () => {
    expect(isoToDisplay('2026-03-07')).toBe('07/03/2026');
    expect(displayToIso('07/03/2026')).toBe('2026-03-07');
  });

  it('restituisce stringa vuota per valori incompleti o non validi', () => {
    expect(isoToDisplay('')).toBe('');
    expect(isoToDisplay('2026-03')).toBe('');
    expect(displayToIso('7/3/2026')).toBe('');
    expect(displayToIso('07/03/26')).toBe('');
  });
});

describe('getEntryStatusLabel', () => {
  it('dà priorità a blocco e corso sullo stato', () => {
    expect(getEntryStatusLabel({ isBlock: true, status: 'confirmed' })).toBe('Campo bloccato');
    expect(getEntryStatusLabel({ isCourse: true, status: 'confirmed' })).toBe('Corso');
  });

  it('traduce gli stati noti e lascia invariati gli altri', () => {
    expect(getEntryStatusLabel({ status: 'confirmed' })).toBe('Confermata');
    expect(getEntryStatusLabel({ status: 'pending' })).toBe('In attesa');
    expect(getEntryStatusLabel({ status: 'cancelled' })).toBe('Annullata');
    expect(getEntryStatusLabel({ status: 'altro' })).toBe('altro');
  });
});

describe('formatEntryTimeRange', () => {
  it('formatta la fascia oraria hh:mm - hh:mm', () => {
    const start = new Date(2026, 2, 7, 9, 0);
    const end = new Date(2026, 2, 7, 10, 30);
    expect(
      formatEntryTimeRange({ start_time: start.toISOString(), end_time: end.toISOString() }),
    ).toBe('09:00 - 10:30');
  });
});
