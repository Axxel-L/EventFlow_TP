import { extractTicketUuid } from './checkin';

const UUID = '550e8400-e29b-41d4-a716-446655440000';

describe('extractTicketUuid', () => {
  it('accepte un UUID brut', () => {
    expect(extractTicketUuid(UUID)).toBe(UUID);
    expect(extractTicketUuid(`  ${UUID.toUpperCase()}  `)).toBe(UUID);
  });

  it('extrait le dernier segment d’une URL', () => {
    expect(extractTicketUuid(`https://eventflow.test/controle/${UUID}`)).toBe(UUID);
    expect(extractTicketUuid(`https://eventflow.test/tickets/${UUID}?source=qr`)).toBe(UUID);
  });

  it('refuse tout autre contenu', () => {
    expect(extractTicketUuid('https://eventflow.test/controle')).toBeNull();
    expect(extractTicketUuid('pas un billet')).toBeNull();
    expect(extractTicketUuid('')).toBeNull();
  });
});
