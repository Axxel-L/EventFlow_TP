<?php

namespace App\Ticket;

use App\Entity\Registration;
use App\Entity\Ticket;
use App\Message\GenerateTicket;
use App\Repository\TicketRepository;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\HttpKernel\Exception\ServiceUnavailableHttpException;
use Symfony\Component\Messenger\MessageBusInterface;

final class TicketIssuer
{
    public function __construct(
        private readonly EntityManagerInterface $em,
        private readonly TicketRepository $tickets,
        private readonly MessageBusInterface $bus,
    ) {
    }

    public function create(Registration $registration): Ticket
    {
        $ticket = $this->tickets->findOneByRegistration($registration);

        if (null !== $ticket) {
            return $ticket;
        }

        $ticket = new Ticket($registration);
        $this->em->persist($ticket);
        $this->em->flush();

        return $ticket;
    }

    public function issue(Registration $registration): Ticket
    {
        $ticket = $this->create($registration);

        try {
            $this->bus->dispatch(new GenerateTicket((int) $registration->getId()));
        } catch (\Throwable $exception) {
            throw new ServiceUnavailableHttpException(null, 'La file de traitement est indisponible. Réessayez dans quelques instants.', $exception);
        }

        return $ticket;
    }
}
