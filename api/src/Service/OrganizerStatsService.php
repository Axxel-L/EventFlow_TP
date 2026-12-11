<?php

namespace App\Service;

use App\Entity\Event;
use App\Entity\Registration;
use App\Entity\Ticket;
use Doctrine\ORM\EntityManagerInterface;

final class OrganizerStatsService
{
    public function __construct(
        private readonly EntityManagerInterface $em,
    ) {
    }

    /**
     * @return array{
     *     totals: array{events: int, registrations: int, confirmed: int, pendingPayment: int, tickets: int, checkedIn: int, checkInRate: float},
     *     events: list<array{id: int, title: string, startsAt: ?string, capacity: int, remainingPlaces: int, registrations: int, confirmed: int, pendingPayment: int, tickets: int, checkedIn: int, checkInRate: float, lastCheckedInAt: ?string}>
     * }
     */
    public function getStats(): array
    {
        $registrations = $this->registrationStats();
        $tickets = $this->ticketStats();
        $now = new \DateTimeImmutable();
        $entries = [];

        foreach ($this->em->getRepository(Event::class)->findAll() as $event) {
            $eventId = (int) $event->getId();
            $startsAt = $event->getStartsAt();
            $registration = $registrations[$eventId] ?? ['registrations' => 0, 'confirmed' => 0, 'pendingPayment' => 0];
            $ticket = $tickets[$eventId] ?? ['tickets' => 0, 'checkedIn' => 0, 'lastCheckedInAt' => null];

            $entries[] = [
                'start' => $startsAt,
                'upcoming' => null !== $startsAt && $startsAt >= $now,
                'payload' => [
                    'id' => $eventId,
                    'title' => $event->getTitle(),
                    'startsAt' => $startsAt?->format(\DateTimeInterface::ATOM),
                    'capacity' => $event->getCapacity(),
                    'remainingPlaces' => $event->getRemainingPlaces(),
                    'registrations' => $registration['registrations'],
                    'confirmed' => $registration['confirmed'],
                    'pendingPayment' => $registration['pendingPayment'],
                    'tickets' => $ticket['tickets'],
                    'checkedIn' => $ticket['checkedIn'],
                    'checkInRate' => $this->rate($ticket['checkedIn'], $ticket['tickets']),
                    'lastCheckedInAt' => $ticket['lastCheckedInAt'],
                ],
            ];
        }

        usort($entries, static function (array $left, array $right): int {
            if ($left['upcoming'] !== $right['upcoming']) {
                return $left['upcoming'] ? -1 : 1;
            }

            if (null === $left['start']) {
                return null === $right['start'] ? 0 : 1;
            }

            if (null === $right['start']) {
                return -1;
            }

            return $left['upcoming'] ? $left['start'] <=> $right['start'] : $right['start'] <=> $left['start'];
        });

        $events = array_column($entries, 'payload');
        $totals = [
            'events' => count($events),
            'registrations' => 0,
            'confirmed' => 0,
            'pendingPayment' => 0,
            'tickets' => 0,
            'checkedIn' => 0,
            'checkInRate' => 0.0,
        ];

        foreach ($events as $event) {
            $totals['registrations'] += $event['registrations'];
            $totals['confirmed'] += $event['confirmed'];
            $totals['pendingPayment'] += $event['pendingPayment'];
            $totals['tickets'] += $event['tickets'];
            $totals['checkedIn'] += $event['checkedIn'];
        }

        $totals['checkInRate'] = $this->rate($totals['checkedIn'], $totals['tickets']);

        return ['totals' => $totals, 'events' => $events];
    }

    /** @return array<int, array{registrations: int, confirmed: int, pendingPayment: int}> */
    private function registrationStats(): array
    {
        $rows = $this->em->createQueryBuilder()
            ->select('IDENTITY(registration.event) AS eventId', 'registration.status AS status', 'COUNT(registration.id) AS total')
            ->from(Registration::class, 'registration')
            ->groupBy('registration.event')
            ->addGroupBy('registration.status')
            ->getQuery()
            ->getArrayResult();

        $stats = [];

        foreach ($rows as $row) {
            $eventId = (int) $row['eventId'];
            $total = (int) $row['total'];
            $stats[$eventId] ??= ['registrations' => 0, 'confirmed' => 0, 'pendingPayment' => 0];
            $stats[$eventId]['registrations'] += $total;

            if (Registration::STATUS_CONFIRMED === $row['status']) {
                $stats[$eventId]['confirmed'] += $total;
            } elseif (Registration::STATUS_PENDING_PAYMENT === $row['status']) {
                $stats[$eventId]['pendingPayment'] += $total;
            }
        }

        return $stats;
    }

    /** @return array<int, array{tickets: int, checkedIn: int, lastCheckedInAt: ?string}> */
    private function ticketStats(): array
    {
        $rows = $this->em->createQueryBuilder()
            ->select(
                'IDENTITY(registration.event) AS eventId',
                'COUNT(ticket.id) AS tickets',
                'COUNT(ticket.checkedInAt) AS checkedIn',
                'MAX(ticket.checkedInAt) AS lastCheckedInAt',
            )
            ->from(Ticket::class, 'ticket')
            ->join('ticket.registration', 'registration')
            ->groupBy('registration.event')
            ->getQuery()
            ->getArrayResult();

        $stats = [];

        foreach ($rows as $row) {
            $stats[(int) $row['eventId']] = [
                'tickets' => (int) $row['tickets'],
                'checkedIn' => (int) $row['checkedIn'],
                'lastCheckedInAt' => $this->date($row['lastCheckedInAt']),
            ];
        }

        return $stats;
    }

    private function rate(int $checkedIn, int $tickets): float
    {
        return 0 === $tickets ? 0.0 : round($checkedIn / $tickets, 4);
    }

    private function date(mixed $value): ?string
    {
        if ($value instanceof \DateTimeInterface) {
            return $value->format(\DateTimeInterface::ATOM);
        }

        if (!is_string($value) || '' === $value) {
            return null;
        }

        return (new \DateTimeImmutable($value, new \DateTimeZone('UTC')))->format(\DateTimeInterface::ATOM);
    }
}
