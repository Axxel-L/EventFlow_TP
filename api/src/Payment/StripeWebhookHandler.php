<?php

namespace App\Payment;

use App\Entity\Event;
use App\Entity\Registration;
use App\Entity\StripeWebhookEvent;
use App\Repository\StripeWebhookEventRepository;
use App\Ticket\TicketIssuer;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\DBAL\LockMode;
use Doctrine\DBAL\Platforms\SQLitePlatform;
use Doctrine\ORM\EntityManagerInterface;
use Stripe\Event as StripeEvent;
use Stripe\StripeObject;

final class StripeWebhookHandler
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly StripeWebhookEventRepository $processedEvents,
        private readonly TicketIssuer $tickets,
    ) {
    }

    public function handle(StripeEvent $event): void
    {
        if ($this->processedEvents->hasBeenProcessed($event->id)) {
            return;
        }

        try {
            $this->em->wrapInTransaction(function () use ($event): void {
                if ($this->processedEvents->hasBeenProcessed($event->id)) {
                    return;
                }

                match ($event->type) {
                    'checkout.session.completed',
                    'checkout.session.async_payment_succeeded' => $this->confirmPayment($event->data->object),
                    'checkout.session.expired',
                    'checkout.session.async_payment_failed' => $this->releaseRegistration($event->data->object),
                    default => null,
                };

                $this->em->persist(new StripeWebhookEvent($event->id, $event->type));
                $this->em->flush();
            });
        } catch (UniqueConstraintViolationException) {
            return;
        }
    }

    private function confirmPayment(StripeObject $session): void
    {
        if ('paid' !== ($session->payment_status ?? null)) {
            return;
        }

        $registration = $this->registrationFromSession($session);

        if (null === $registration || !$registration->isPendingPayment()) {
            return;
        }

        $registration
            ->setStatus(Registration::STATUS_CONFIRMED)
            ->setPaidAt(new \DateTimeImmutable())
            ->setExpiresAt(null)
            ->setStripeCheckoutSessionId((string) $session->id);

        $this->tickets->issue($registration);
    }

    private function releaseRegistration(StripeObject $session): void
    {
        $registration = $this->registrationFromSession($session);

        if (null === $registration || !$registration->isPendingPayment()) {
            return;
        }

        $event = $this->em->find(Event::class, (int) $registration->getEvent()?->getId(), $this->lockMode());

        $this->em->remove($registration);
        $event?->incrementRemainingPlaces();
    }

    private function registrationFromSession(StripeObject $session): ?Registration
    {
        $registrationId = $session->metadata->registration_id ?? $session->client_reference_id ?? null;

        if (!is_numeric($registrationId)) {
            return null;
        }

        return $this->em->find(Registration::class, (int) $registrationId, $this->lockMode());
    }

    private function lockMode(): LockMode
    {
        return $this->em->getConnection()->getDatabasePlatform() instanceof SQLitePlatform
            ? LockMode::NONE
            : LockMode::PESSIMISTIC_WRITE;
    }
}
