<?php

namespace App\Repository;

use App\Entity\Event;
use App\Entity\Registration;
use App\Entity\User;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Registration>
 */
class RegistrationRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Registration::class);
    }

    public function findOneForUserAndEvent(User $user, Event $event): ?Registration
    {
        return $this->findOneBy(['user' => $user, 'event' => $event]);
    }

    /**
     * @return list<Registration>
     */
    public function findExpiredPending(\DateTimeImmutable $now): array
    {
        return $this->createQueryBuilder('registration')
            ->andWhere('registration.status = :status')
            ->andWhere('registration.expiresAt IS NOT NULL')
            ->andWhere('registration.expiresAt < :now')
            ->setParameter('status', Registration::STATUS_PENDING_PAYMENT)
            ->setParameter('now', $now)
            ->getQuery()
            ->getResult();
    }
}
