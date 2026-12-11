<?php

namespace App\Tests\Api;

use ApiPlatform\Test\Client;
use App\Entity\Event;
use App\Entity\Registration;
use App\Entity\Ticket;
use App\Entity\User;
use Symfony\Component\Uid\Uuid;

final class TicketCheckInTest extends ApiTestCase
{
    private function createEvent(): Event
    {
        $event = (new Event())
            ->setTitle('Concert de contrôle')
            ->setLocation('Entrée principale')
            ->setCapacity(10)
            ->setPriceCents(0)
            ->setStartsAt(new \DateTimeImmutable('+1 week'));

        $this->em->persist($event);
        $this->em->flush();

        return $event;
    }

    private function issueTicket(int $eventId): Ticket
    {
        $client = $this->createAuthenticatedClient('alice@eventflow.test');
        $response = $client->request('POST', "/api/events/{$eventId}/registrations");
        $this->assertResponseStatusCodeSame(201);

        $registrationId = $response->toArray()['id'];
        $this->em->clear();

        $registration = $this->em->find(Registration::class, $registrationId);
        $ticket = $this->em->getRepository(Ticket::class)->findOneBy(['registration' => $registration]);
        self::assertInstanceOf(Ticket::class, $ticket);

        return $ticket;
    }

    private function scan(User $scanner, string $ticketUuid, string $scanId, ?string $scannedAt = null): Client
    {
        $client = $this->createAuthenticatedClient($scanner->getEmail());
        $body = ['scanId' => $scanId];

        if (null !== $scannedAt) {
            $body['scannedAt'] = $scannedAt;
        }

        $client->request('POST', "/api/tickets/{$ticketUuid}/check-in", ['json' => $body]);

        return $client;
    }

    private function now(): string
    {
        return (new \DateTimeImmutable('now', new \DateTimeZone('UTC')))->format(\DateTimeInterface::ATOM);
    }

    public function testScannerValidatesTicket(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $ticket = $this->issueTicket((int) $event->getId());
        $ticketId = $ticket->getId();
        $ticketUuid = $ticket->getUuid();
        $scanId = Uuid::v4()->toRfc4122();

        $scanner = $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER']);
        $client = $this->scan($scanner, $ticketUuid, $scanId, $this->now());

        $this->assertResponseStatusCodeSame(200);
        $data = $client->getResponse()->toArray();
        self::assertSame('valid', $data['status']);
        self::assertSame($ticketUuid, $data['ticket']);
        self::assertFalse($data['idempotent']);
        self::assertNotNull($data['checkedInAt']);
        self::assertNotNull($data['recordedAt']);
        self::assertSame('Concert de contrôle', $data['event']['title']);
        self::assertArrayNotHasKey('registration', $data);

        $this->em->clear();
        $fresh = $this->em->find(Ticket::class, $ticketId);
        self::assertTrue($fresh->isCheckedIn());
        self::assertSame($scanId, $fresh->getCheckInScanId());
        self::assertSame($scanner->getId(), $fresh->getCheckedInBy()?->getId());
    }

    public function testSecondScanWithAnotherIdIsAlreadyUsed(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $ticket = $this->issueTicket((int) $event->getId());
        $ticketId = $ticket->getId();
        $ticketUuid = $ticket->getUuid();
        $scanner = $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER']);

        $firstClient = $this->scan($scanner, $ticketUuid, Uuid::v4()->toRfc4122(), $this->now());
        $this->assertResponseStatusCodeSame(200);
        $first = $firstClient->getResponse()->toArray();

        $secondClient = $this->scan($scanner, $ticketUuid, Uuid::v4()->toRfc4122(), $this->now());
        $this->assertResponseStatusCodeSame(409);
        $second = $secondClient->getResponse()->toArray(false);

        self::assertSame('already_used', $second['status']);
        self::assertSame($first['checkedInAt'], $second['firstCheckedInAt']);
        self::assertSame('Concert de contrôle', $second['event']['title']);

        $this->em->clear();
        $fresh = $this->em->find(Ticket::class, $ticketId);
        self::assertSame($first['checkedInAt'], $fresh->getCheckedInAt()?->format(\DateTimeInterface::ATOM));
    }

    public function testReplayedScanIdIsIdempotent(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $ticket = $this->issueTicket((int) $event->getId());
        $ticketId = $ticket->getId();
        $ticketUuid = $ticket->getUuid();
        $scanId = Uuid::v4()->toRfc4122();
        $scanner = $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER']);

        $scannedAt = (new \DateTimeImmutable('now', new \DateTimeZone('UTC')))
            ->format('Y-m-d\TH:i:s.v\Z');

        $firstClient = $this->scan($scanner, $ticketUuid, $scanId, $scannedAt);
        $this->assertResponseStatusCodeSame(200);
        $first = $firstClient->getResponse()->toArray();

        $replayClient = $this->scan($scanner, $ticketUuid, $scanId, $this->now());
        $this->assertResponseStatusCodeSame(200);
        $replay = $replayClient->getResponse()->toArray();

        self::assertSame('valid', $replay['status']);
        self::assertTrue($replay['idempotent']);
        self::assertSame($first['checkedInAt'], $replay['checkedInAt']);
        self::assertSame($first['recordedAt'], $replay['recordedAt']);

        $this->em->clear();
        $fresh = $this->em->find(Ticket::class, $ticketId);
        self::assertSame($scanId, $fresh->getCheckInScanId());
    }

    public function testUnknownTicketReturnsUnknown(): void
    {
        $scanner = $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER']);

        $client = $this->scan($scanner, Uuid::v4()->toRfc4122(), Uuid::v4()->toRfc4122(), $this->now());

        $this->assertResponseStatusCodeSame(404);
        self::assertSame(['status' => 'unknown'], $client->getResponse()->toArray(false));
    }

    public function testRegularUserIsForbidden(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $ticket = $this->issueTicket((int) $event->getId());
        $user = $this->createUser('bob@eventflow.test');

        $this->scan($user, $ticket->getUuid(), Uuid::v4()->toRfc4122(), $this->now());

        $this->assertResponseStatusCodeSame(403);
    }

    public function testAdminCanValidateTicket(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $ticket = $this->issueTicket((int) $event->getId());
        $admin = $this->createUser('admin@eventflow.test', 'password', ['ROLE_ADMIN', 'ROLE_USER']);

        $client = $this->scan($admin, $ticket->getUuid(), Uuid::v4()->toRfc4122(), $this->now());

        $this->assertResponseStatusCodeSame(200);
        self::assertSame('valid', $client->getResponse()->toArray()['status']);
    }

    public function testAnonymousIsRejected(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $ticket = $this->issueTicket((int) $event->getId());

        $client = static::createClient();
        $client->request('POST', "/api/tickets/{$ticket->getUuid()}/check-in", [
            'json' => ['scanId' => Uuid::v4()->toRfc4122(), 'scannedAt' => $this->now()],
        ]);

        self::assertContains($client->getResponse()->getStatusCode(), [401, 403]);
    }

    public function testInvalidScanIdIsUnprocessable(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $ticket = $this->issueTicket((int) $event->getId());
        $scanner = $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER']);

        $this->scan($scanner, $ticket->getUuid(), 'pas-un-uuid', $this->now());

        $this->assertResponseStatusCodeSame(422);
    }

    public function testInvalidScannedAtIsUnprocessable(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $ticket = $this->issueTicket((int) $event->getId());
        $scanner = $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER']);

        $this->scan($scanner, $ticket->getUuid(), Uuid::v4()->toRfc4122(), 'hier soir');

        $this->assertResponseStatusCodeSame(422);
    }

    public function testFutureScannedAtIsUnprocessable(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $ticket = $this->issueTicket((int) $event->getId());
        $scanner = $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER']);

        $this->scan(
            $scanner,
            $ticket->getUuid(),
            Uuid::v4()->toRfc4122(),
            (new \DateTimeImmutable('+1 hour'))->format(\DateTimeInterface::ATOM),
        );

        $this->assertResponseStatusCodeSame(422);
    }

    public function testMalformedJsonIsUnprocessable(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $ticket = $this->issueTicket((int) $event->getId());
        $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER']);
        $client = $this->createAuthenticatedClient('scanner@eventflow.test');

        $client->request('POST', "/api/tickets/{$ticket->getUuid()}/check-in", [
            'headers' => ['content-type' => 'application/json'],
            'body' => '{"scanId":',
        ]);

        $this->assertResponseStatusCodeSame(422);
    }

    public function testMissingScanIdIsUnprocessable(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $ticket = $this->issueTicket((int) $event->getId());
        $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER']);
        $client = $this->createAuthenticatedClient('scanner@eventflow.test');

        $client->request('POST', "/api/tickets/{$ticket->getUuid()}/check-in", ['json' => []]);

        $this->assertResponseStatusCodeSame(422);
    }

    public function testUnconfirmedRegistrationIsUnknownAndNotValidated(): void
    {
        $user = $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $registration = (new Registration())
            ->setUser($user)
            ->setEvent($event)
            ->setStatus(Registration::STATUS_PENDING_PAYMENT);
        $this->em->persist($registration);
        $this->em->flush();

        $ticket = new Ticket($registration);
        $this->em->persist($ticket);
        $this->em->flush();
        $ticketId = $ticket->getId();
        $ticketUuid = $ticket->getUuid();

        $scanner = $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER']);
        $client = $this->scan($scanner, $ticketUuid, Uuid::v4()->toRfc4122(), $this->now());

        $this->assertResponseStatusCodeSame(404);
        self::assertSame(['status' => 'unknown'], $client->getResponse()->toArray(false));

        $this->em->clear();
        self::assertFalse($this->em->find(Ticket::class, $ticketId)->isCheckedIn());
    }
}
