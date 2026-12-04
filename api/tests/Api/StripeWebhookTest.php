<?php

namespace App\Tests\Api;

use App\Entity\Event;
use App\Entity\Registration;
use App\Entity\StripeWebhookEvent;
use App\Entity\Ticket;
use App\Service\RegistrationService;
use Stripe\WebhookSignature;

final class StripeWebhookTest extends ApiTestCase
{
    private const WEBHOOK_SECRET = 'whsec_test_secret';

    private function createEvent(int $capacity = 3, int $priceCents = 1500): Event
    {
        $event = (new Event())
            ->setTitle('Concert payant')
            ->setLocation('Amphi A')
            ->setCapacity($capacity)
            ->setPriceCents($priceCents)
            ->setStartsAt(new \DateTimeImmutable('+1 week'));

        $this->em->persist($event);
        $this->em->flush();

        return $event;
    }

    private function createPendingRegistration(Event $event): Registration
    {
        $user = $this->createUser('alice@eventflow.test');
        $registration = self::getContainer()->get(RegistrationService::class)
            ->register((int) $event->getId(), $user);

        $this->em->refresh($event);

        return $registration;
    }

    private function payload(Registration $registration): string
    {
        return json_encode([
            'id' => 'evt_test_'.$registration->getId(),
            'object' => 'event',
            'type' => 'checkout.session.completed',
            'data' => [
                'object' => [
                    'id' => 'cs_test_'.$registration->getId(),
                    'object' => 'checkout.session',
                    'payment_status' => 'paid',
                    'client_reference_id' => (string) $registration->getId(),
                    'metadata' => [
                        'registration_id' => (string) $registration->getId(),
                        'event_id' => (string) $registration->getEvent()?->getId(),
                    ],
                ],
            ],
        ], \JSON_THROW_ON_ERROR);
    }

    public function testPaidEventCreatesPendingRegistrationThatReservesPlace(): void
    {
        $event = $this->createEvent(3, 1500);
        $registration = $this->createPendingRegistration($event);

        $this->assertSame(Registration::STATUS_PENDING_PAYMENT, $registration->getStatus());
        $this->assertNotNull($registration->getExpiresAt());
        $this->assertSame(2, $event->getRemainingPlaces());
    }

    public function testFreeEventIsConfirmedImmediately(): void
    {
        $event = $this->createEvent(3, 0);
        $registration = $this->createPendingRegistration($event);

        $this->assertSame(Registration::STATUS_CONFIRMED, $registration->getStatus());
        $this->assertNull($registration->getExpiresAt());
    }

    public function testWebhookRejectsInvalidSignature(): void
    {
        $event = $this->createEvent();
        $registration = $this->createPendingRegistration($event);
        $payload = $this->payload($registration);

        static::createClient()->request('POST', '/api/webhooks/stripe', [
            'body' => $payload,
            'headers' => [
                'Content-Type' => 'application/json',
                'Stripe-Signature' => 't=123,v1=deadbeef',
            ],
        ]);

        $this->assertResponseStatusCodeSame(400);
        $this->em->refresh($registration);
        $this->assertSame(Registration::STATUS_PENDING_PAYMENT, $registration->getStatus());
        $this->assertCount(0, $this->em->getRepository(StripeWebhookEvent::class)->findAll());
    }

    public function testWebhookConfirmsPendingRegistrationAndIsIdempotent(): void
    {
        $event = $this->createEvent();
        $registration = $this->createPendingRegistration($event);
        $payload = $this->payload($registration);
        $signature = WebhookSignature::generateSignatureHeader($payload, self::WEBHOOK_SECRET);
        $client = static::createClient();

        $client->request('POST', '/api/webhooks/stripe', [
            'body' => $payload,
            'headers' => [
                'Content-Type' => 'application/json',
                'Stripe-Signature' => $signature,
            ],
        ]);

        $this->assertResponseIsSuccessful();
        $this->em->refresh($registration);
        $this->assertSame(Registration::STATUS_CONFIRMED, $registration->getStatus());
        $this->assertNotNull($registration->getPaidAt());
        $this->assertNotNull($this->em->getRepository(Ticket::class)->findOneBy(['registration' => $registration]));
        $this->assertCount(1, $this->em->getRepository(StripeWebhookEvent::class)->findAll());

        $client->request('POST', '/api/webhooks/stripe', [
            'body' => $payload,
            'headers' => [
                'Content-Type' => 'application/json',
                'Stripe-Signature' => $signature,
            ],
        ]);

        $this->assertResponseIsSuccessful();
        $this->assertCount(1, $this->em->getRepository(StripeWebhookEvent::class)->findAll());
        $this->assertSame(2, $event->getRemainingPlaces());
    }

    public function testExpiredPendingRegistrationReleasesPlace(): void
    {
        $event = $this->createEvent(1, 1500);
        $registration = $this->createPendingRegistration($event);
        $registrationId = $registration->getId();
        $registration->setExpiresAt(new \DateTimeImmutable('-1 minute'));
        $this->em->flush();

        $count = self::getContainer()->get(RegistrationService::class)->expirePending();

        $this->assertSame(1, $count);
        $this->assertNull($this->em->getRepository(Registration::class)->find($registrationId));
        $this->em->refresh($event);
        $this->assertSame(1, $event->getRemainingPlaces());
    }
}
