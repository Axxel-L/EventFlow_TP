<?php

namespace App\Tests\Api;

use ApiPlatform\Test\Client;
use App\Entity\Event;
use App\Entity\Registration;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;

final class RegistrationTest extends ApiTestCase
{
    private function loginAs(Client $client, string $email): void
    {
        $response = $client->request('POST', '/api/login', [
            'json' => ['email' => $email, 'password' => 'password'],
        ]);

        $client->setDefaultOptions(['auth_bearer' => $response->toArray()['token']]);
    }

    private function createEvent(int $capacity = 3, string $when = '+1 week'): Event
    {
        $event = (new Event())
            ->setTitle('Atelier réparation vélo')
            ->setLocation('Parking IUT')
            ->setCapacity($capacity)
            ->setStartsAt(new \DateTimeImmutable($when));

        $this->em->persist($event);
        $this->em->flush();

        return $event;
    }

    public function testRegistrationRequiresAuthentication(): void
    {
        $event = $this->createEvent();

        static::createClient()->request('POST', "/api/events/{$event->getId()}/registrations");

        $this->assertResponseStatusCodeSame(401);
    }

    public function testUserCanRegisterAndRemainingPlacesAreExposed(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent(3);
        $client = $this->createAuthenticatedClient('alice@eventflow.test');

        $client->request('POST', "/api/events/{$event->getId()}/registrations");

        $this->assertResponseStatusCodeSame(201);
        $this->assertJsonContains([
            'status' => Registration::STATUS_CONFIRMED,
            'eventId' => $event->getId(),
        ]);

        $client->request('GET', "/api/events/{$event->getId()}");
        $this->assertJsonContains(['remainingPlaces' => 2]);

        $client->request('GET', '/api/me/registrations');
        $this->assertJsonContains([
            'totalItems' => 1,
            'member' => [['eventId' => $event->getId()]],
        ]);
    }

    public function testRegistrationIsRejectedWhenCapacityIsReached(): void
    {
        $this->createUser('alice@eventflow.test');
        $this->createUser('bob@eventflow.test');
        $event = $this->createEvent(1);
        $client = static::createClient();

        $this->loginAs($client, 'alice@eventflow.test');
        $client->request('POST', "/api/events/{$event->getId()}/registrations");
        $this->assertResponseStatusCodeSame(201);

        $this->loginAs($client, 'bob@eventflow.test');
        $client->request('POST', "/api/events/{$event->getId()}/registrations");

        $this->assertResponseStatusCodeSame(409);
        $this->assertJsonContains(['detail' => 'Événement complet.']);
    }

    public function testDuplicateRegistrationIsRejected(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent(3);
        $client = $this->createAuthenticatedClient('alice@eventflow.test');

        $client->request('POST', "/api/events/{$event->getId()}/registrations");
        $this->assertResponseStatusCodeSame(201);

        $client->request('POST', "/api/events/{$event->getId()}/registrations");

        $this->assertResponseStatusCodeSame(409);
        $this->assertJsonContains(['detail' => 'Vous êtes déjà inscrit à cet événement.']);
        $this->assertCount(1, $this->em->getRepository(Registration::class)->findAll());
    }

    public function testUserOnlySeesOwnRegistrations(): void
    {
        $this->createUser('alice@eventflow.test');
        $this->createUser('bob@eventflow.test');
        $aliceEvent = $this->createEvent();
        $bobEvent = $this->createEvent();
        $client = static::createClient();

        $this->loginAs($client, 'alice@eventflow.test');
        $client->request('POST', "/api/events/{$aliceEvent->getId()}/registrations");
        $this->assertResponseStatusCodeSame(201);

        $this->loginAs($client, 'bob@eventflow.test');
        $client->request('POST', "/api/events/{$bobEvent->getId()}/registrations");
        $this->assertResponseStatusCodeSame(201);

        $this->loginAs($client, 'alice@eventflow.test');
        $client->request('GET', '/api/me/registrations');

        $this->assertResponseIsSuccessful();
        $this->assertJsonContains([
            'totalItems' => 1,
            'member' => [['eventId' => $aliceEvent->getId()]],
        ]);
    }

    public function testUserCannotReadAnotherUsersRegistration(): void
    {
        $alice = $this->createUser('alice@eventflow.test');
        $this->createUser('bob@eventflow.test');
        $event = $this->createEvent();
        $registration = (new Registration())->setUser($alice)->setEvent($event);
        $this->em->persist($registration);
        $this->em->flush();
        $client = static::createClient();

        $this->loginAs($client, 'alice@eventflow.test');
        $client->request('GET', "/api/registrations/{$registration->getId()}");
        $this->assertResponseIsSuccessful();

        $this->loginAs($client, 'bob@eventflow.test');
        $client->request('GET', "/api/registrations/{$registration->getId()}");
        $this->assertResponseStatusCodeSame(403);
    }

    public function testUserCanCancelAndPlaceIsReleased(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent(1);
        $client = $this->createAuthenticatedClient('alice@eventflow.test');

        $client->request('POST', "/api/events/{$event->getId()}/registrations");
        $this->assertResponseStatusCodeSame(201);

        $client->request('DELETE', "/api/events/{$event->getId()}/registrations");
        $this->assertResponseStatusCodeSame(204);

        $client->request('GET', "/api/events/{$event->getId()}");
        $this->assertJsonContains(['remainingPlaces' => 1]);

        $client->request('GET', '/api/me/registrations');
        $this->assertJsonContains(['totalItems' => 0]);
    }

    public function testPastEventRejectsRegistration(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent(3, '-1 day');

        $this->createAuthenticatedClient('alice@eventflow.test')
            ->request('POST', "/api/events/{$event->getId()}/registrations");

        $this->assertResponseStatusCodeSame(400);
        $this->assertJsonContains(['detail' => 'Cet événement est passé.']);
    }

    public function testDatabaseRejectsDuplicateRegistration(): void
    {
        $user = $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();

        $this->em->persist((new Registration())->setUser($user)->setEvent($event));
        $this->em->flush();
        $this->em->persist((new Registration())->setUser($user)->setEvent($event));

        $this->expectException(UniqueConstraintViolationException::class);
        $this->em->flush();
    }
}
