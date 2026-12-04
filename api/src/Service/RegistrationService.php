<?php

namespace App\Service;

use App\Entity\Event;
use App\Entity\Registration;
use App\Entity\User;
use App\Repository\RegistrationRepository;
use Doctrine\DBAL\Exception\UniqueConstraintViolationException;
use Doctrine\DBAL\LockMode;
use Doctrine\DBAL\Platforms\SQLitePlatform;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\BadRequestHttpException;
use Symfony\Component\HttpKernel\Exception\ConflictHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class RegistrationService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly RegistrationRepository $registrations,
    ) {
    }

    public function register(int $eventId, User $user): Registration
    {
        try {
            return $this->em->wrapInTransaction(function () use ($eventId, $user): Registration {
                $event = $this->findEvent($eventId);
                $startsAt = $event->getStartsAt();

                if (null !== $startsAt && $startsAt <= new \DateTimeImmutable()) {
                    throw new BadRequestHttpException('Cet événement est passé.');
                }
                if (null !== $this->registrations->findOneForUserAndEvent($user, $event)) {
                    throw new ConflictHttpException('Vous êtes déjà inscrit à cet événement.');
                }
                if ($event->getRemainingPlaces() <= 0) {
                    throw new ConflictHttpException('Événement complet.');
                }

                $registration = (new Registration())->setUser($user)->setEvent($event);
                $event->decrementRemainingPlaces();
                $this->em->persist($registration);
                $this->em->flush();

                return $registration;
            });
        } catch (UniqueConstraintViolationException) {
            throw new ConflictHttpException('Vous êtes déjà inscrit à cet événement.');
        }
    }

    public function cancel(int $eventId, User $user): void
    {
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

    private function findEvent(int $eventId): Event
    {
        $event = $this->em->find(Event::class, $eventId, $this->lockMode());

        if (null === $event) {
            throw new NotFoundHttpException('Événement introuvable.');
        }

        return $event;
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
