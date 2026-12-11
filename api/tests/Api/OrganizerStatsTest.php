<?php

namespace App\Tests\Api;

use App\Entity\Event;
use App\Entity\Registration;
use App\Entity\Ticket;
use App\Entity\User;

final class OrganizerStatsTest extends ApiTestCase
{
    private function createEvent(string $title, string $startsAt, int $capacity, int $remainingPlaces): Event
    {
        $event = (new Event())
            ->setTitle($title)
            ->setLocation('Salle 101')
            ->setCapacity($capacity)
            ->setStartsAt(new \DateTimeImmutable($startsAt));
        $event->setRemainingPlaces($remainingPlaces);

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

    private function createTicket(Registration $registration, ?\DateTimeImmutable $checkedInAt = null): Ticket
    {
        $ticket = new Ticket($registration);
        $ticket->setCheckedInAt($checkedInAt);

        if (null !== $checkedInAt) {
            $ticket->setCheckInRecordedAt($checkedInAt);
        }

        $this->em->persist($ticket);
        $this->em->flush();

        return $ticket;
    }

    public function testStatsAreExactAndContainNoPii(): void
    {
        $eventA = $this->createEvent('Concert A', '+1 week', 100, 60);
        $eventB = $this->createEvent('Concert B', '+2 weeks', 50, 49);
        $eventC = $this->createEvent('Concert passé récent', '-1 week', 20, 20);
        $eventD = $this->createEvent('Concert passé ancien', '-2 weeks', 20, 18);

        $alice = $this->createUser('alice@eventflow.test');
        $bob = $this->createUser('bob@eventflow.test');
        $carol = $this->createUser('carol@eventflow.test');

        $confirmedA1 = $this->createRegistration($alice, $eventA);
        $confirmedA2 = $this->createRegistration($bob, $eventA);
        $this->createRegistration($carol, $eventA, Registration::STATUS_PENDING_PAYMENT);
        $confirmedB = $this->createRegistration($alice, $eventB);

        $checkedInAt = new \DateTimeImmutable('-10 minutes', new \DateTimeZone('UTC'));
        $ticket = $this->createTicket($confirmedA1, $checkedInAt);
        $this->createTicket($confirmedA2);
        $this->createTicket($confirmedB);

        $this->createUser('scanner@eventflow.test', 'password', ['ROLE_SCANNER']);
        $client = $this->createAuthenticatedClient('scanner@eventflow.test');
        $client->request('GET', '/api/organizer/stats');

        $this->assertResponseIsSuccessful();
        $data = $client->getResponse()->toArray();

        self::assertSame(4, $data['totals']['events']);
        self::assertSame(4, $data['totals']['registrations']);
        self::assertSame(3, $data['totals']['confirmed']);
        self::assertSame(1, $data['totals']['pendingPayment']);
        self::assertSame(3, $data['totals']['tickets']);
        self::assertSame(1, $data['totals']['checkedIn']);
        self::assertSame(0.3333, $data['totals']['checkInRate']);

        self::assertSame(
            [$eventA->getId(), $eventB->getId(), $eventC->getId(), $eventD->getId()],
            array_column($data['events'], 'id'),
        );

        $statsA = $data['events'][0];
        self::assertSame('Concert A', $statsA['title']);
        self::assertSame(100, $statsA['capacity']);
        self::assertSame(60, $statsA['remainingPlaces']);
        self::assertSame(3, $statsA['registrations']);
        self::assertSame(2, $statsA['confirmed']);
        self::assertSame(1, $statsA['pendingPayment']);
        self::assertSame(2, $statsA['tickets']);
        self::assertSame(1, $statsA['checkedIn']);
        self::assertSame(0.5, $statsA['checkInRate']);
        self::assertSame($checkedInAt->format(\DateTimeInterface::ATOM), $statsA['lastCheckedInAt']);

        $statsB = $data['events'][1];
        self::assertSame(1, $statsB['registrations']);
        self::assertSame(1, $statsB['confirmed']);
        self::assertSame(0, $statsB['pendingPayment']);
        self::assertSame(1, $statsB['tickets']);
        self::assertSame(0, $statsB['checkedIn']);
        self::assertSame(0.0, (float) $statsB['checkInRate']);
        self::assertNull($statsB['lastCheckedInAt']);

        $content = (string) $client->getResponse()->getContent();
        self::assertStringNotContainsString('alice@eventflow.test', $content);
        self::assertStringNotContainsString($ticket->getUuid(), $content);
    }
}
