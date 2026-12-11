<?php

namespace App\Repository;

use App\Entity\Registration;
use App\Entity\Ticket;
use Doctrine\Bundle\DoctrineBundle\Repository\ServiceEntityRepository;
use Doctrine\Persistence\ManagerRegistry;

/**
 * @extends ServiceEntityRepository<Ticket>
 */
class TicketRepository extends ServiceEntityRepository
{
    public function __construct(ManagerRegistry $registry)
    {
        parent::__construct($registry, Ticket::class);
    }

    public function findOneByRegistration(Registration $registration): ?Ticket
    {
        return $this->findOneBy(['registration' => $registration]);
    }

    public function findOneByUuidWithEvent(string $uuid): ?Ticket
    {
        return $this->createQueryBuilder('ticket')
            ->addSelect('registration', 'event')
            ->join('ticket.registration', 'registration')
            ->join('registration.event', 'event')
            ->where('ticket.uuid = :uuid')
            ->setParameter('uuid', $uuid)
            ->getQuery()
            ->getOneOrNullResult();
    }
}
