<?php

namespace App\Tests\Api;

use App\Entity\Event;
use App\Entity\Registration;
use App\Entity\Ticket;
use App\Message\GenerateTicket;
use App\Ticket\GenerateTicketHandler;
use Symfony\Bundle\FrameworkBundle\Test\MailerAssertionsTrait;
use Symfony\Component\Mime\Email;

final class TicketTest extends ApiTestCase
{
    use MailerAssertionsTrait;

    private function createEvent(int $capacity = 3, int $priceCents = 0): Event
    {
        $event = (new Event())
            ->setTitle('Atelier réparation vélo')
            ->setLocation('Parking IUT')
            ->setCapacity($capacity)
            ->setPriceCents($priceCents)
            ->setStartsAt(new \DateTimeImmutable('+1 week'));

        $this->em->persist($event);
        $this->em->flush();

        return $event;
    }

    public function testConfirmedRegistrationDispatchesGenerateTicket(): void
    {
        $user = $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $client = $this->createAuthenticatedClient('alice@eventflow.test');

        $client->request('POST', "/api/events/{$event->getId()}/registrations");
        $this->assertResponseStatusCodeSame(201);

        $transport = self::getContainer()->get('messenger.transport.async');
        $sent = $transport->getSent();
        $this->assertCount(1, $sent);

        $message = $sent[0]->getMessage();
        $this->assertInstanceOf(GenerateTicket::class, $message);

        $registration = $this->em->getRepository(Registration::class)
            ->findOneBy(['user' => $user, 'event' => $event]);
        $ticket = $this->em->getRepository(Ticket::class)
            ->findOneBy(['registration' => $registration]);

        $this->assertNotNull($registration);
        $this->assertSame($registration->getId(), $message->registrationId);
        $this->assertNotNull($ticket);
        $this->assertSame(36, strlen($ticket->getUuid()));
    }

    public function testHandlerGeneratesPdfAndSendsEmailWithAttachment(): void
    {
        $this->createUser('alice@eventflow.test');
        $event = $this->createEvent();
        $client = $this->createAuthenticatedClient('alice@eventflow.test');

        $client->request('POST', "/api/events/{$event->getId()}/registrations");
        $this->assertResponseStatusCodeSame(201);

        $message = self::getContainer()->get('messenger.transport.async')
            ->getSent()[0]->getMessage();

        self::getContainer()->get(GenerateTicketHandler::class)($message);

        $this->assertEmailCount(1);
        $email = $this->getMailerMessage();
        $this->assertInstanceOf(Email::class, $email);
        $this->assertEmailAttachmentCount($email, 1);
        $this->assertStringStartsWith('%PDF', $email->getAttachments()[0]->getBody());
    }

    public function testOwnerCanDownloadTicketAndAnotherUserGetsForbidden(): void
    {
        $this->createUser('alice@eventflow.test');
        $this->createUser('bob@eventflow.test');
        $event = $this->createEvent();
        $alice = $this->createAuthenticatedClient('alice@eventflow.test');

        $response = $alice->request('POST', "/api/events/{$event->getId()}/registrations");
        $this->assertResponseStatusCodeSame(201);
        $registrationId = $response->toArray()['id'];

        $alice->request('GET', "/api/me/registrations/{$registrationId}/ticket");
        $this->assertResponseIsSuccessful();
        $this->assertResponseHeaderSame('content-type', 'application/pdf');
        $this->assertStringStartsWith('%PDF', (string) $alice->getResponse()->getContent());

        $bob = $this->createAuthenticatedClient('bob@eventflow.test');
        $bob->request('GET', "/api/me/registrations/{$registrationId}/ticket");
        $this->assertResponseStatusCodeSame(403);
    }
}
