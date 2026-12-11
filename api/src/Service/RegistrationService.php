<?php

namespace App\Service;

use App\Entity\Event;
use App\Entity\Registration;
use App\Entity\User;
use App\Repository\RegistrationRepository;
use App\Ticket\TicketIssuer;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\DBAL\LockMode;
use Doctrine\DBAL\Platforms\SQLitePlatform;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class RegistrationService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly RegistrationRepository $registrations,
        private readonly TicketIssuer $tickets,
    ) {
    }

    public function register(int $eventId, User $user): Registration
    {
        $this->assertParticipant($user);

        try {
            return $this->em->wrapInTransaction(function () use ($eventId, $user): Registration {
                $event = $this->findEvent($eventId);
                $startsAt = $event->getStartsAt();

                if (null !== $startsAt && $startsAt <= new \DateTimeImmutable()) {
                    throw new BadRequestHttpException('Cet événement est passé.');
                }

                $existing = $this->registrations->findOneForUserAndEvent($user, $event);
                if (null !== $existing) {
                    if ($existing->isPendingPayment() && $event->getPriceCents() > 0) {
                        return $existing;
                    }

                    throw new ConflictHttpException('Vous êtes déjà inscrit à cet événement.');
                }
                if ($event->getRemainingPlaces() <= 0) {
                    throw new ConflictHttpException('Événement complet.');
                }

                $registration = (new Registration())->setUser($user)->setEvent($event);
                if ($event->getPriceCents() > 0) {
                    $registration
                        ->setStatus(Registration::STATUS_PENDING_PAYMENT)
                        ->setExpiresAt(new \DateTimeImmutable('+30 minutes'));
                }
                $event->decrementRemainingPlaces();
                $this->em->persist($registration);
                $this->em->flush();

                if (!$registration->isPendingPayment()) {
                    $this->tickets->issue($registration);
                }

                return $registration;
            });
        } catch (UniqueConstraintViolationException) {
            throw new ConflictHttpException('Vous êtes déjà inscrit à cet événement.');
        }
    }

    public function cancel(int $eventId, User $user): void
    {
        $this->assertParticipant($user);

        $this->em->wrapInTransaction(function () use ($eventId, $user): void {
            $event = $this->findEvent($eventId);
            $registration = $this->registrations->findOneForUserAndEvent($user, $event);

            if (null === $registration) {
                throw new NotFoundHttpException('Inscription introuvable.');
            }

            $this->em->remove($registration);
            $event->incrementRemainingPlaces();
            $this->em->flush();
        });
    }

    public function expirePending(): int
    {
        $expired = $this->registrations->findExpiredPending(new \DateTimeImmutable());
        $count = 0;

        foreach ($expired as $candidate) {
            $released = $this->em->wrapInTransaction(function () use ($candidate): bool {
                $registration = $this->em->find(Registration::class, $candidate->getId(), $this->lockMode());

                if (null === $registration || !$registration->isPendingPayment()) {
                    return false;
                }

                $expiresAt = $registration->getExpiresAt();
                if (null === $expiresAt || $expiresAt >= new \DateTimeImmutable()) {
                    return false;
                }

                $event = $this->em->find(Event::class, (int) $registration->getEvent()?->getId(), $this->lockMode());
                $this->em->remove($registration);
                $event?->incrementRemainingPlaces();
                $this->em->flush();

                return true;
            });

            if ($released) {
                ++$count;
            }
        }

        return $count;
    }

    private function findEvent(int $eventId): Event
    {
        $event = $this->em->find(Event::class, $eventId, $this->lockMode());

        if (null === $event) {
            throw new NotFoundHttpException('Événement introuvable.');
        }

        return $event;
    }

    private function assertParticipant(User $user): void
    {
        if (!$user->hasRole('ROLE_USER')) {
            throw new AccessDeniedHttpException('Seul un participant peut gérer une inscription.');
        }
    }

    /**
     * SQLite ne supporte pas SELECT ... FOR UPDATE : ses écritures sont déjà
     * sérialisées, la transaction suffit à protéger la jauge.
     */
    private function lockMode(): LockMode
    {
        return $this->em->getConnection()->getDatabasePlatform() instanceof SQLitePlatform
            ? LockMode::NONE
            : LockMode::PESSIMISTIC_WRITE;
    }
}
