<?php

namespace App\Tests\Api;

use App\Entity\Event;
use App\Entity\Registration;
use App\Entity\Ticket;
use App\Entity\User;
use Symfony\Component\Uid\Uuid;

final class AccessControlTest extends ApiTestCase
{
    private function createEvent(): Event
    {
        $event = (new Event())
            ->setTitle('Concert organisation')
            ->setLocation('Salle 101')
            ->setCapacity(10)
            ->setStartsAt(new \DateTimeImmutable('+1 week'));

        $this->em->persist($event);
        $this->em->flush();

        return $event;
    }

    private function createRegistration(User $user, Event $event, string $status = Registration::STATUS_CONFIRMED): Registration
    {
        $registration = (new Registration())
            ->setUser($user)
            ->setEvent($event)
            ->setStatus($status);

        $this->em->persist($registration);
        $this->em->flush();

        return $registration;
    }

    public function testScannerCannotUseParticipantEndpoints(): void
    {
        $event = $this->createEvent();
        $participant = $this->createUser('alice@eventflow.test');
        $registration = $this->createRegistration($participant, $event);
        $scanner = $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER']);
        $client = $this->createAuthenticatedClient($scanner->getEmail());

        $client->request('GET', '/api/events');
        $this->assertResponseStatusCodeSame(403);

        $client->request('GET', "/api/events/{$event->getId()}");
        $this->assertResponseStatusCodeSame(403);

        $client->request('GET', '/api/me/registrations');
        $this->assertResponseStatusCodeSame(403);

        $client->request('GET', "/api/registrations/{$registration->getId()}");
        $this->assertResponseStatusCodeSame(403);

        $client->request('POST', "/api/events/{$event->getId()}/registrations");
        $this->assertResponseStatusCodeSame(403);

        $client->request('DELETE', "/api/events/{$event->getId()}/registrations");
        $this->assertResponseStatusCodeSame(403);

        $client->request('GET', "/api/me/registrations/{$registration->getId()}/ticket");
        $this->assertResponseStatusCodeSame(403);
    }

    public function testScannerCanReadStatsAndCheckIn(): void
    {
        $event = $this->createEvent();
        $participant = $this->createUser('alice@eventflow.test');
        $registration = $this->createRegistration($participant, $event);
        $ticket = new Ticket($registration);
        $this->em->persist($ticket);
        $this->em->flush();

        $scanner = $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER']);
        $client = $this->createAuthenticatedClient($scanner->getEmail());

        $client->request('GET', '/api/organizer/stats');
        $this->assertResponseIsSuccessful();
        $this->assertJsonContains([
            'totals' => ['events' => 1, 'tickets' => 1, 'checkedIn' => 0],
        ]);

        $client->request('POST', "/api/tickets/{$ticket->getUuid()}/check-in", [
            'json' => ['scanId' => Uuid::v4()->toRfc4122(), 'scannedAt' => (new \DateTimeImmutable('now', new \DateTimeZone('UTC')))->format(\DateTimeInterface::ATOM)],
        ]);
        $this->assertResponseStatusCodeSame(200);

        $client->request('POST', "/api/tickets/{$ticket->getUuid()}/check-in", [
            'json' => ['scanId' => Uuid::v4()->toRfc4122(), 'scannedAt' => (new \DateTimeImmutable('now', new \DateTimeZone('UTC')))->format(\DateTimeInterface::ATOM)],
        ]);
        $this->assertResponseStatusCodeSame(409);
    }

    public function testParticipantCannotReadOrganizerStats(): void
    {
        $this->createUser('alice@eventflow.test');

        $this->createAuthenticatedClient('alice@eventflow.test')->request('GET', '/api/organizer/stats');

        $this->assertResponseStatusCodeSame(403);
    }

    public function testAnonymousCannotReadOrganizerStats(): void
    {
        $client = static::createClient();
        $client->request('GET', '/api/organizer/stats');

        self::assertContains($client->getResponse()->getStatusCode(), [401, 403]);
    }

    public function testAdminCanReadStatsAndEvents(): void
    {
        $this->createEvent();
        $this->createUser('admin@eventflow.test', 'password', ['ROLE_ADMIN', 'ROLE_USER']);
        $client = $this->createAuthenticatedClient('admin@eventflow.test');

        $client->request('GET', '/api/organizer/stats');
        $this->assertResponseIsSuccessful();

        $client->request('GET', '/api/events');
        $this->assertResponseIsSuccessful();
    }
}
